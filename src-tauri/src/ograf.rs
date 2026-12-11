use crate::media::{check_disk_space, error_tail, quiet_cmd, str_error, Ffmpeg};
use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::{blocking::Client, Url};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    fs::{self, File},
    io::Read,
    net::TcpStream,
    path::{Component, Path, PathBuf},
    process::{Child, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};
use tiny_http::{Header, Method, Response, Server, StatusCode};
use tungstenite::{stream::MaybeTlsStream, Message, WebSocket};

type Result<T> = std::result::Result<T, String>;
const SCHEMA: &str = "https://ograf.ebu.io/v1/specification/json-schemas/graphics/schema.json";
const VIEWER: &str = "<!doctype html><html><head><meta charset=utf-8><title>Cutlane OGraf renderer</title></head><body></body></html>";
const CSP: &str = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Manifest {
    #[serde(rename = "$schema")]
    schema_uri: String,
    id: String,
    name: String,
    main: String,
    supports_non_real_time: bool,
    #[serde(default)]
    schema: Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphicOptions {
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub seconds: f64,
    pub data: Option<Value>,
    pub schedule: Option<Value>,
}

fn read_manifest(path: &Path) -> Result<Manifest> {
    if !path
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| n.ends_with(".ograf.json"))
    {
        return Err("Choose an EBU manifest ending in .ograf.json.".into());
    }
    let file = File::open(path).map_err(str_error)?;
    if file.metadata().map_err(str_error)?.len() > 262_144 {
        return Err("The graphic manifest is too large.".into());
    }
    let manifest: Manifest = serde_json::from_reader(file)
        .map_err(|error| format!("Invalid OGraf manifest. {error}"))?;
    if manifest.schema_uri != SCHEMA
        || manifest.id.is_empty()
        || manifest.id.contains('/')
        || manifest.name.trim().is_empty()
    {
        return Err("Choose a valid version 1 OGraf manifest.".into());
    }
    if !manifest.supports_non_real_time {
        return Err(
            "Choose an OGraf package that supports non-real-time rendering for timeline import."
                .into(),
        );
    }
    Ok(manifest)
}

fn checked_path(root: &Path, path: &Path) -> Option<PathBuf> {
    if path
        .components()
        .any(|part| !matches!(part, Component::Normal(_) | Component::CurDir))
    {
        return None;
    }
    let full = root.join(path).canonicalize().ok()?;
    (full.starts_with(root) && full.is_file()).then_some(full)
}

fn decoded_path(path: &str) -> Option<PathBuf> {
    let bytes = path.as_bytes();
    let mut output = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let pair = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            output.push(u8::from_str_radix(pair, 16).ok()?);
            i += 3;
        } else {
            output.push(bytes[i]);
            i += 1;
        }
    }
    let decoded = String::from_utf8(output).ok()?;
    if decoded.contains(['\\', '\0', ':']) {
        return None;
    }
    Some(PathBuf::from(decoded))
}

fn content_type(path: &Path) -> Option<&'static str> {
    Some(
        match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
            "js" | "mjs" => "text/javascript; charset=utf-8",
            "css" => "text/css; charset=utf-8",
            "json" => "application/json; charset=utf-8",
            "png" => "image/png",
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            "gif" => "image/gif",
            "svg" => "image/svg+xml",
            "woff" => "font/woff",
            "woff2" => "font/woff2",
            "ttf" => "font/ttf",
            "otf" => "font/otf",
            "webm" => "video/webm",
            "mp4" => "video/mp4",
            _ => return None,
        },
    )
}

struct Files {
    root: PathBuf,
    origin: Url,
    stopped: Arc<AtomicBool>,
}

impl Drop for Files {
    fn drop(&mut self) {
        self.stopped.store(true, Ordering::Relaxed);
    }
}

fn reply(code: u16, mime: &str, bytes: Vec<u8>) -> Response<std::io::Cursor<Vec<u8>>> {
    let mut response = Response::from_data(bytes).with_status_code(StatusCode(code));
    for (name, value) in [
        ("Content-Type", mime),
        ("Content-Security-Policy", CSP),
        ("X-Content-Type-Options", "nosniff"),
        ("Referrer-Policy", "no-referrer"),
        ("Cache-Control", "no-store"),
        ("X-Frame-Options", "DENY"),
        ("Cross-Origin-Resource-Policy", "same-origin"),
    ] {
        if let Ok(header) = Header::from_bytes(name.as_bytes(), value.as_bytes()) {
            response.add_header(header);
        }
    }
    response
}

impl Files {
    fn start(root: PathBuf) -> Result<Self> {
        let server = Server::http("127.0.0.1:0").map_err(str_error)?;
        let address = server
            .server_addr()
            .to_ip()
            .ok_or("Could not bind the graphic renderer.")?;
        let nonce = uuid::Uuid::new_v4().simple().to_string();
        let origin = Url::parse(&format!("http://{address}/{nonce}/")).map_err(str_error)?;
        let path_root = root.clone();
        let stopped = Arc::new(AtomicBool::new(false));
        let requested_stop = stopped.clone();
        std::thread::spawn(move || {
            let prefix = format!("/{nonce}/");
            while !requested_stop.load(Ordering::Relaxed) {
                let Ok(Some(request)) = server.recv_timeout(Duration::from_millis(200)) else {
                    continue;
                };
                let path = request
                    .url()
                    .split('?')
                    .next()
                    .unwrap_or_default()
                    .strip_prefix(&prefix);
                let response = match path.filter(|_| request.method() == &Method::Get) {
                    Some("") => reply(200, "text/html; charset=utf-8", VIEWER.as_bytes().to_vec()),
                    Some(path) => {
                        let data = path
                            .strip_prefix("package/")
                            .and_then(decoded_path)
                            .and_then(|local| checked_path(&path_root, &local))
                            .and_then(|file| {
                                let mime = content_type(&file)?;
                                let input = File::open(file).ok()?;
                                let size = input.metadata().ok()?.len();
                                if size > 32 * 1024 * 1024 {
                                    return None;
                                }
                                let mut bytes = Vec::with_capacity(size as usize);
                                input.take(size).read_to_end(&mut bytes).ok()?;
                                Some(reply(200, mime, bytes))
                            });
                        data.unwrap_or_else(|| reply(404, "text/plain", Vec::new()))
                    }
                    None => reply(404, "text/plain", Vec::new()),
                };
                let _ = request.respond(response);
            }
        });
        Ok(Self {
            root,
            origin,
            stopped,
        })
    }

    fn module(&self, name: &str) -> Result<Url> {
        let path = Path::new(name);
        if !matches!(
            path.extension().and_then(|ext| ext.to_str()),
            Some("js" | "mjs")
        ) || checked_path(&self.root, path).is_none()
        {
            return Err("The main JavaScript file must be inside the OGraf package.".into());
        }
        let mut uri = self.origin.clone();
        {
            let mut builder = uri
                .path_segments_mut()
                .map_err(|_| "Invalid graphic origin.")?;
            builder.pop_if_empty().push("package");
            for part in path.components() {
                if let Component::Normal(part) = part {
                    builder.push(
                        part.to_str()
                            .ok_or("Choose a graphic with UTF-8 file names.")?,
                    );
                }
            }
        }
        Ok(uri)
    }
}

struct Browser(Child);
impl Drop for Browser {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

struct Debugger {
    socket: WebSocket<MaybeTlsStream<TcpStream>>,
    id: u64,
}

impl Debugger {
    fn call(&mut self, method: &str, params: Value) -> Result<Value> {
        self.id += 1;
        self.socket
            .send(Message::Text(
                json!({ "id": self.id, "method": method, "params": params })
                    .to_string()
                    .into(),
            ))
            .map_err(str_error)?;
        loop {
            let message = self
                .socket
                .read()
                .map_err(|error| format!("The OGraf renderer stopped responding. {error}"))?;
            if let Message::Text(body) = message {
                let value: Value = serde_json::from_str(&body).map_err(str_error)?;
                if value["id"].as_u64() != Some(self.id) {
                    continue;
                }
                if !value["error"].is_null() {
                    return Err(format!(
                        "OGraf renderer could not {method}. {}",
                        value["error"]["message"]
                    ));
                }
                return Ok(value["result"].clone());
            }
        }
    }

    fn eval(&mut self, expression: &str, await_promise: bool) -> Result<Value> {
        let response = self.call("Runtime.evaluate", json!({
            "expression": expression, "awaitPromise": await_promise, "returnByValue": true, "timeout": 12000,
        }))?;
        if let Some(error) = response["exceptionDetails"].as_object() {
            let message = error
                .get("exception")
                .and_then(|item| item.get("description"))
                .and_then(Value::as_str)
                .or_else(|| error.get("text").and_then(Value::as_str))
                .unwrap_or("The graphic could not render.");
            return Err(message.chars().take(500).collect());
        }
        Ok(response["result"]["value"].clone())
    }
}

fn browser_socket(
    exe: &Path,
    profile: &Path,
    origin: &Url,
    sandbox: bool,
) -> Result<(Browser, Debugger)> {
    let allowed = origin
        .port()
        .ok_or("The graphic does not have a local port.")?;
    let mut cmd = quiet_cmd(exe);
    cmd.args([
        "--headless",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-default-apps",
        "--disable-extensions",
        "--mute-audio",
        "--remote-debugging-address=127.0.0.1",
        "--remote-debugging-port=0",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--disable-dev-shm-usage",
    ])
    .arg(format!("--proxy-server=http://127.0.0.1:{allowed}"))
    .arg(format!(
        "--proxy-bypass-list=<-loopback>;127.0.0.1:{allowed}"
    ))
    .arg(format!("--user-data-dir={}", profile.display()));
    if !sandbox {
        cmd.args(["--no-sandbox", "--no-zygote"]);
    }
    let mut process = Browser(
        cmd.arg("about:blank")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|error| format!("Could not open the graphics renderer. {error}"))?,
    );
    let deadline = Instant::now() + Duration::from_secs(12);
    let port = loop {
        if let Ok(data) = fs::read_to_string(profile.join("DevToolsActivePort")) {
            if let Some(port) = data
                .lines()
                .next()
                .and_then(|line| line.parse::<u16>().ok())
            {
                break port;
            }
        }
        if process.0.try_wait().map_err(str_error)?.is_some() || Instant::now() >= deadline {
            return Err("The graphics renderer did not start. Check that Microsoft Edge or Google Chrome can open.".into());
        }
        std::thread::sleep(Duration::from_millis(75));
    };
    let client = Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(4))
        .build()
        .map_err(str_error)?;
    let pages: Vec<Value> = client
        .get(format!("http://127.0.0.1:{port}/json/list"))
        .send()
        .map_err(str_error)?
        .json()
        .map_err(str_error)?;
    let prefix = format!("ws://127.0.0.1:{port}/devtools/page/");
    let endpoint = pages
        .iter()
        .filter(|page| page["type"] == "page")
        .filter_map(|page| page["webSocketDebuggerUrl"].as_str())
        .find(|uri| uri.starts_with(&prefix))
        .ok_or("Could not connect to the graphic page.")?;
    let (mut socket, _) = tungstenite::connect(endpoint).map_err(str_error)?;
    if let MaybeTlsStream::Plain(stream) = socket.get_mut() {
        stream
            .set_read_timeout(Some(Duration::from_secs(15)))
            .map_err(str_error)?;
        stream
            .set_write_timeout(Some(Duration::from_secs(5)))
            .map_err(str_error)?;
    }
    Ok((process, Debugger { socket, id: 0 }))
}

const RENDERER: &str = include_str!("ograf_renderer.js");

pub fn render(
    tools: &Ffmpeg,
    browser: &Path,
    manifest: &Path,
    output: &Path,
    options: GraphicOptions,
    sandbox: bool,
) -> Result<String> {
    let manifest_path = manifest.canonicalize().map_err(str_error)?;
    let manifest = read_manifest(&manifest_path)?;
    let folder = manifest_path
        .parent()
        .ok_or("Choose an OGraf package folder.")?
        .to_path_buf();
    let GraphicOptions {
        width,
        height,
        fps,
        seconds,
        data,
        schedule,
    } = options;
    if !(16..=1920).contains(&width)
        || !(16..=1920).contains(&height)
        || width % 2 != 0
        || height % 2 != 0
        || u64::from(width) * u64::from(height) > 2_073_600
        || !(12..=60).contains(&fps)
        || !(0.25..=60.0).contains(&seconds)
        || seconds * f64::from(fps) > 1800.0
    {
        return Err("Choose up to 1,800 frames and an even frame size up to 1920×1080 pixels or its portrait equivalent.".into());
    }
    if data
        .as_ref()
        .is_some_and(|data| data.to_string().len() > 32_768)
        || schedule
            .as_ref()
            .is_some_and(|schedule| schedule.to_string().len() > 32_768)
    {
        return Err("Graphic data and actions must each fit within 32 KB.".into());
    }
    let schedule = schedule.unwrap_or_else(
        || json!([{ "timestamp": 0, "action": { "type": "playAction", "params": { "goto": 0 } } }]),
    );
    if !schedule.as_array().is_some_and(|events| {
        events.len() <= 80
            && events.iter().all(|event| {
                event["timestamp"]
                    .as_f64()
                    .is_some_and(|time| (0.0..=seconds * 1000.0).contains(&time))
                    && event["action"]["params"].is_object()
                    && matches!(
                        event["action"]["type"].as_str(),
                        Some("playAction" | "stopAction" | "updateAction" | "customAction")
                    )
            })
    }) {
        return Err(
            "Use up to 80 timed actions with timestamps in milliseconds and object parameters."
                .into(),
        );
    }
    let frames = (seconds * f64::from(fps)).ceil() as u64;
    let cache = output.parent().ok_or("Choose a render output folder.")?;
    check_disk_space(
        cache,
        (frames * u64::from(width) * u64::from(height) * 4).saturating_add(40_000_000),
    )?;
    let work = tempfile::tempdir_in(cache).map_err(str_error)?;
    let files = Files::start(folder)?;
    let module = files.module(&manifest.main)?;
    let (_browser, mut cdp) = browser_socket(
        browser,
        &work.path().join("profile"),
        &files.origin,
        sandbox,
    )?;
    cdp.call(
        "Emulation.setDeviceMetricsOverride",
        json!({ "width": width, "height": height, "deviceScaleFactor": 1, "mobile": false }),
    )?;
    cdp.call(
        "Emulation.setDefaultBackgroundColorOverride",
        json!({ "color": { "r": 0, "g": 0, "b": 0, "a": 0 } }),
    )?;
    cdp.call("Page.navigate", json!({ "url": files.origin.as_str() }))?;
    let ready = format!(
        "location.href === {} && document.readyState === 'complete'",
        json!(files.origin.as_str())
    );
    let deadline = Instant::now() + Duration::from_secs(180);
    while cdp.eval(&ready, false)?.as_bool() != Some(true) {
        if Instant::now() >= deadline {
            return Err("The graphic page did not load.".into());
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    let payload = json!({ "module": module.as_str(), "schema": manifest.schema, "data": data,
        "schedule": schedule, "width": width, "height": height, "fps": fps });
    cdp.eval(&format!("({RENDERER})({payload})"), true)?;
    for index in 0..frames {
        if Instant::now() >= deadline {
            return Err("The graphic took too long to render. Try a shorter duration.".into());
        }
        let at = index as f64 * 1000.0 / f64::from(fps);
        cdp.eval(&format!("window.cutlaneGraphicFrame({at:.6})"), true)?;
        let capture = cdp.call(
            "Page.captureScreenshot",
            json!({ "format": "png", "fromSurface": true, "optimizeForSpeed": true }),
        )?;
        let bytes = STANDARD
            .decode(
                capture["data"]
                    .as_str()
                    .ok_or("The graphic renderer returned an empty frame.")?,
            )
            .map_err(str_error)?;
        fs::write(work.path().join(format!("frame-{index:06}.png")), bytes).map_err(str_error)?;
    }
    let result = quiet_cmd(&tools.ffmpeg)
        .current_dir(work.path())
        .args([
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-framerate",
            &fps.to_string(),
            "-i",
            "frame-%06d.png",
            "-an",
            "-c:v",
            "libvpx-vp9",
            "-deadline",
            "good",
            "-cpu-used",
            "5",
            "-threads",
            "2",
            "-pix_fmt",
            "yuva420p",
            "-auto-alt-ref",
            "0",
            "-metadata:s:v",
            "alpha_mode=1",
        ])
        .arg(output)
        .output()
        .map_err(str_error)?;
    if !result.status.success() {
        return Err(error_tail(&result.stderr));
    }
    Ok(manifest.name.chars().take(120).collect())
}

#[cfg(windows)]
pub fn installed_browser() -> Result<PathBuf> {
    ["ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"]
        .into_iter()
        .filter_map(std::env::var_os)
        .flat_map(|path| {
            let root = PathBuf::from(path);
            [
                root.join("Microsoft/Edge/Application/msedge.exe"),
                root.join("Google/Chrome/Application/chrome.exe"),
            ]
        })
        .find(|path| path.is_file())
        .ok_or_else(|| "Install Microsoft Edge or Google Chrome to render OGraf packages.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn package_paths_stay_inside_the_selected_folder() {
        let work = tempfile::tempdir().unwrap();
        let package = work.path().join("graphic");
        fs::create_dir(&package).unwrap();
        // The renderer starts from the canonical manifest parent. Windows uses a verbatim path here.
        let package = package.canonicalize().unwrap();
        fs::write(work.path().join("other.js"), "").unwrap();
        fs::write(package.join("my graphic.js"), "").unwrap();
        assert!(checked_path(&package, &decoded_path("my%20graphic.js").unwrap()).is_some());
        assert!(checked_path(&package, &decoded_path("%2e%2e/other.js").unwrap()).is_none());
        assert!(decoded_path("nested%5cother.js").is_none());
    }

    #[test]
    fn renders_an_ebu_graphic_to_a_seekable_alpha_clip() {
        let Some(chromium) = std::env::var_os("CUTLANE_TEST_CHROMIUM") else {
            return;
        };
        let work = tempfile::tempdir().unwrap();
        let manifest = work.path().join("fixture.ograf.json");
        fs::write(
            &manifest,
            json!({ "$schema": SCHEMA, "id": "dot", "name": "Dot", "main": "./graphic.mjs",
            "supportsRealTime": false, "supportsNonRealTime": true })
            .to_string(),
        )
        .unwrap();
        fs::write(work.path().join("graphic.mjs"), r#"
            export default class extends HTMLElement {
              async load({ renderType }) {
                if (renderType !== 'non-realtime') throw Error('wrong mode');
                this.dot = document.createElement('div');
                this.dot.style = 'position:absolute;top:12px;background:red;width:26px;height:26px';
                this.append(this.dot);
              }
              async setActionsSchedule({ schedule }) {
                if (schedule[0].action.type !== 'playAction') throw Error('wrong schedule');
              }
              async goToTime({ timestamp }) { this.dot.style.left = (timestamp >= 200 ? 60 : 10) + 'px'; }
            }
        "#).unwrap();
        let output = work.path().join("dot.webm");
        let tools = Ffmpeg::locate(None);
        assert_eq!(
            render(
                &tools,
                Path::new(&chromium),
                &manifest,
                &output,
                GraphicOptions {
                    width: 96,
                    height: 64,
                    fps: 24,
                    seconds: 0.5,
                    data: None,
                    schedule: None,
                },
                cfg!(windows)
            )
            .unwrap(),
            "Dot"
        );
        let asset = tools.probe(&output, "dot".into(), work.path()).unwrap();
        assert!(asset.alpha_video);
        for (at, left, right) in [("0.02", 255, 0), ("0.3", 0, 255)] {
            let frame = quiet_cmd(&tools.ffmpeg)
                .args(["-v", "error", "-c:v", "libvpx-vp9", "-ss", at, "-i"])
                .arg(&output)
                .args([
                    "-frames:v",
                    "1",
                    "-threads",
                    "1",
                    "-f",
                    "rawvideo",
                    "-pix_fmt",
                    "rgba",
                    "pipe:1",
                ])
                .output()
                .unwrap();
            assert!(frame.status.success(), "{}", error_tail(&frame.stderr));
            assert_eq!(frame.stdout.len(), 96 * 64 * 4);
            assert_eq!(frame.stdout[(20 * 96 + 16) * 4 + 3], left);
            assert_eq!(frame.stdout[(20 * 96 + 66) * 4 + 3], right);
            assert_eq!(frame.stdout[3], 0);
        }
    }
}
