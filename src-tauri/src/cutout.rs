use crate::media::{error_tail, quiet_cmd, str_error, Asset, Ffmpeg};
#[cfg(windows)]
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::Path;
#[cfg(windows)]
use std::path::PathBuf;
use std::process::{Child, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

type Result<T> = std::result::Result<T, String>;

#[cfg(windows)]
pub fn worker_mode() -> Option<i32> {
    use std::os::windows::ffi::OsStrExt;
    extern "C" {
        fn cutlane_remove_background(runtime: *const u16, model: *const u16, width: i32, height: i32) -> i32;
    }
    let mut args = std::env::args_os().skip(1);
    if args.next()?.to_str()? != "--cutout-worker" {
        return None;
    }
    let wide = |arg: std::ffi::OsString| arg.encode_wide().chain([0]).collect::<Vec<_>>();
    let parse = |arg: std::ffi::OsString| arg.to_str()?.parse::<i32>().ok();
    match (args.next(), args.next(), args.next().and_then(parse), args.next().and_then(parse)) {
        (Some(runtime), Some(model), Some(width), Some(height)) => {
            let runtime = wide(runtime);
            let model = wide(model);
            Some(unsafe { cutlane_remove_background(runtime.as_ptr(), model.as_ptr(), width, height) })
        }
        _ => Some(2),
    }
}

#[cfg(windows)]
fn verified(path: &Path, hash: &str) -> bool {
    fs::read(path).is_ok_and(|bytes| {
        let digest = Sha256::digest(bytes);
        let encoded: String = digest.iter().map(|byte| format!("{byte:02x}")).collect();
        encoded == hash
    })
}

#[cfg(windows)]
fn powershell(
    script: &str,
    variables: &[(&str, &std::ffi::OsStr)],
    offline: Option<&Path>,
    stop: &AtomicBool,
) -> Result<()> {
    if offline.is_some_and(Path::is_file) {
        return Err("Install the cutout components before enabling Local-only mode.".into());
    }
    let shell = std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .ok_or("Windows system directory could not be found.")?
        .join("System32/WindowsPowerShell/v1.0/powershell.exe");
    let mut process = Running(
        quiet_cmd(&shell)
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .envs(variables.iter().copied())
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| format!("Could not start the component download. {e}"))?,
    );
    let start = std::time::Instant::now();
    loop {
        canceled(stop)?;
        if offline.is_some_and(Path::is_file) { return Err("Local-only mode stopped the cutout download.".into()); }
        if start.elapsed().as_secs() > 180 {
            return Err("The cutout download timed out. Check your connection and retry.".into());
        }
        if let Some(done) = process.0.try_wait().map_err(str_error)? {
            return if done.success() {
                Ok(())
            } else {
                Err("Could not prepare the cutout component. Check your connection and retry.".into())
            };
        }
        std::thread::sleep(Duration::from_millis(160));
    }
}

#[cfg(windows)]
fn download(output: &Path, url: &str, hash: &str, offline: &Path, stop: &AtomicBool) -> Result<()> {
    let temporary = tempfile::NamedTempFile::new_in(output.parent().unwrap())
        .map_err(str_error)?.into_temp_path();
    powershell(
        "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -TimeoutSec 90 -Uri $env:CUTLANE_PACK_URL -OutFile $env:CUTLANE_PACK_FILE",
        &[("CUTLANE_PACK_URL", url.as_ref()), ("CUTLANE_PACK_FILE", temporary.as_os_str())],
        Some(offline), stop,
    )?;
    if !verified(&temporary, hash) {
        return Err("The cutout download failed verification. Retry the download.".into());
    }
    temporary.persist(output).map_err(str_error)?;
    Ok(())
}

#[cfg(windows)]
pub fn ensure_engine(
    directory: &Path,
    offline: &Path,
    stop: &AtomicBool,
    report: impl Fn(f64, &str),
) -> Result<(PathBuf, PathBuf)> {
    fs::create_dir_all(directory).map_err(str_error)?;
    let runtime = directory.join("onnxruntime.dll");
    let model = directory.join("u2netp.onnx");
    let runtime_sha = "ba2a8a791133d97d6a80da393815565709dd6936f457bc00d8ce4c707873e3a6";
    if !verified(&runtime, runtime_sha) {
        report(0.0, "Downloading the cutout engine");
        download(&runtime,
            "https://unpkg.com/onnxruntime-node@1.22.0/bin/napi-v6/win32/x64/onnxruntime.dll",
            runtime_sha, offline, stop)?;
    }
    let crt_files = [
        ("msvcp140.dll", "0f885b509a685d2bbfa652fed26b5fb31d88fbdab0a978c641d1c7b8aa460aa9"),
        ("msvcp140_1.dll", "bfad5aef4c63a669e3c140655cdfdf395b6c979b400a447bd5dcb65ed8826c3d"),
        ("vcruntime140.dll", "d5e4d9a3e835fa679450145d6a7d94e36573a509317111904d9b3712c30d9066"),
        ("vcruntime140_1.dll", "1f2d41c4aa5db0bc33ebf7b66d72943a817d7ce6cbe880502a9403823633093f"),
    ];
    if crt_files.iter().any(|(name, hash)| !verified(&directory.join(name), hash)) {
        report(0.025, "Downloading the optional Windows runtime");
        let staging = tempfile::tempdir_in(directory).map_err(str_error)?;
        let archive = staging.path().join("runtime.nupkg");
        download(&archive,
            "https://api.nuget.org/v3-flatcontainer/thinkgeo.dependency.microsoftvisualcruntime140/14.5.4/thinkgeo.dependency.microsoftvisualcruntime140.14.5.4.nupkg",
            "45569ca4bef1617cf34d03dcc7b4514808ffb4593e5690912ba2b099d124a12b", offline, stop)?;
        let script = "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip=[IO.Compression.ZipFile]::OpenRead($env:CUTLANE_CRT_ARCHIVE); try { foreach ($name in @('msvcp140.dll','msvcp140_1.dll','vcruntime140.dll','vcruntime140_1.dll')) { $entry=$zip.GetEntry('runtimes/win-x64/native/'+$name); [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $env:CUTLANE_CRT_STAGING $name)) } } finally { $zip.Dispose() }";
        powershell(script, &[("CUTLANE_CRT_ARCHIVE", archive.as_os_str()),
            ("CUTLANE_CRT_STAGING", staging.path().as_os_str())], None, stop)?;
        for (name, hash) in crt_files {
            let binary = staging.path().join(name);
            if !verified(&binary, hash) {
                return Err("The optional Windows runtime failed verification.".into());
            }
            let mut temporary = tempfile::NamedTempFile::new_in(directory).map_err(str_error)?;
            std::io::copy(&mut fs::File::open(binary).map_err(str_error)?, &mut temporary)
                .map_err(str_error)?;
            temporary.persist(directory.join(name)).map_err(str_error)?;
        }
    }
    let model_sha = "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8";
    if !verified(&model, model_sha) {
        report(0.05, "Downloading the subject mask model");
        download(&model, "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx", model_sha, offline, stop)?;
    }
    canceled(stop)?;
    Ok((runtime, model))
}

struct Running(Child);
impl Drop for Running {
    fn drop(&mut self) {
        if self.0.try_wait().is_ok_and(|status| status.is_none()) {
            let _ = self.0.kill();
            let _ = self.0.wait();
        }
    }
}

#[cfg(windows)]
fn canceled(stop: &AtomicBool) -> Result<()> {
    if stop.load(Ordering::Relaxed) {
        Err("Canceled".into())
    } else {
        Ok(())
    }
}

fn media_dimensions(tools: &Ffmpeg, asset: &Asset) -> Result<(u32, u32, f64)> {
    let result = quiet_cmd(&tools.ffprobe)
        .args(["-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json"])
        .arg(&asset.path)
        .output()
        .map_err(str_error)?;
    if !result.status.success() {
        return Err(error_tail(&result.stderr));
    }
    let probe: serde_json::Value = serde_json::from_slice(&result.stdout).map_err(str_error)?;
    let stream = &probe["streams"][0];
    let mut w = stream["width"].as_u64().unwrap_or(0) as f64;
    let mut h = stream["height"].as_u64().unwrap_or(0) as f64;
    if stream["side_data_list"].as_array().is_some_and(|metadata| {
        metadata.iter().any(|entry| entry["rotation"].as_i64().is_some_and(|angle| angle.abs() % 180 == 90))
    }) {
        std::mem::swap(&mut w, &mut h);
    }
    if w < 1.0 || h < 1.0 {
        return Err("Could not read the source image size.".into());
    }
    let fps = stream["avg_frame_rate"].as_str()
        .and_then(|rate| rate.split_once('/'))
        .and_then(|(num, div)| Some(num.parse::<f64>().ok()? / div.parse::<f64>().ok()?))
        .filter(|rate| rate.is_finite() && *rate > 0.0)
        .unwrap_or(30.0)
        .clamp(1.0, 30.0);
    let scale = (1920.0 / w.max(h)).min(1.0);
    let axis = |value: f64| ((value * scale / 2.0).round() as u32 * 2).clamp(2, 1920);
    Ok((axis(w), axis(h), fps))
}

pub fn process(
    tools: &Ffmpeg,
    asset: &Asset,
    target: &Path,
    worker: &Path,
    runtime: &Path,
    model: &Path,
    stop: &AtomicBool,
    report: impl Fn(f64, &str),
) -> Result<()> {
    if !asset.path.is_file() || !matches!(asset.kind.as_str(), "image" | "video") {
        return Err("Choose an online video or image to remove its background.".into());
    }
    let (w, h, fps) = media_dimensions(tools, asset)?;
    let image = asset.kind == "image";
    let size = format!("{w}x{h}");
    let frame_rate = fps.to_string();
    let expected = if image { 1.0 } else { (asset.duration * fps).ceil().max(1.0) };
    let work = tempfile::tempdir().map_err(str_error)?;
    let decode_log = work.path().join("decode.log");
    let output_log = work.path().join("output.log");
    let filter = if image {
        format!("scale={w}:{h}:flags=bicubic,setsar=1")
    } else {
        format!("fps={fps}:round=up:eof_action=pass,scale={w}:{h}:flags=bicubic,setsar=1")
    };
    let mut decode = quiet_cmd(&tools.ffmpeg);
    decode.args(["-nostdin", "-v", "error", "-threads", "2", "-i"]).arg(&asset.path)
        .args(["-map", "0:v:0", "-an", "-sn", "-vf", &filter, "-filter_threads", "2"]);
    if image {
        decode.args(["-frames:v", "1"]);
    }
    let mut decoder = Running(decode.args(["-c:v", "rawvideo", "-threads", "1", "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"])
        .stdout(Stdio::piped())
        .stderr(fs::File::create(&decode_log).map_err(str_error)?)
        .spawn().map_err(str_error)?);
    let mut infer = quiet_cmd(worker);
    #[cfg(windows)]
    infer.arg("--cutout-worker");
    let mut model_job = Running(infer.arg(runtime).arg(model).args([w.to_string(), h.to_string()])
        .stdin(Stdio::from(decoder.0.stdout.take().unwrap()))
        .stdout(Stdio::piped()).stderr(Stdio::piped())
        .spawn().map_err(str_error)?);
    let mut encode = quiet_cmd(&tools.ffmpeg);
    encode.args(["-nostdin", "-y", "-v", "error", "-f", "rawvideo", "-pixel_format", "rgba",
        "-video_size", &size, "-framerate", &frame_rate, "-i", "pipe:0"]);
    if image {
        encode.args(["-frames:v", "1", "-c:v", "png", "-threads", "1"]);
    } else {
        if asset.audio {
            encode.args(["-i"]).arg(&asset.path)
                .args(["-map", "0:v:0", "-map", "1:a:0?", "-c:a", "libopus", "-b:a", "128k"]);
        }
        encode.args(["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
            "-threads", "2", "-deadline", "realtime", "-cpu-used", "6", "-crf", "23", "-b:v", "0"]);
    }
    let mut encoder = Running(encode.arg(target)
        .stdin(Stdio::from(model_job.0.stdout.take().unwrap()))
        .stdout(Stdio::null()).stderr(fs::File::create(&output_log).map_err(str_error)?)
        .spawn().map_err(str_error)?);

    let lines = model_job.0.stderr.take().unwrap();
    let (send, receive) = std::sync::mpsc::channel();
    let reader = std::thread::spawn(move || {
        for line in BufReader::new(lines).lines().map_while(std::result::Result::ok) {
            if send.send(line).is_err() {
                break;
            }
        }
    });
    let mut worker_error = String::new();
    let mut reported = 0u16;
    let result = loop {
        if stop.load(Ordering::Relaxed) {
            break Err("Canceled".into());
        }
        if let Ok(line) = receive.recv_timeout(Duration::from_millis(100)) {
            if let Some(frame) = line.strip_prefix("frame=").and_then(|v| v.parse::<f64>().ok()) {
                let progress = 0.08 + 0.9 * (frame / expected).min(1.0);
                let percent = (progress * 100.0) as u16;
                if percent > reported {
                    report(progress, "Removing background");
                    reported = percent;
                }
            } else {
                worker_error = line;
            }
        }
        if let Some(status) = encoder.0.try_wait().map_err(str_error)? {
            let inference_ok = model_job.0.wait().map_err(str_error)?.success();
            let decode_ok = decoder.0.wait().map_err(str_error)?.success();
            for line in receive.try_iter() {
                if !line.starts_with("frame=") {
                    worker_error = line;
                }
            }
            if !inference_ok && !worker_error.is_empty() {
                break Err(worker_error);
            }
            if !decode_ok {
                break Err(error_tail(&fs::read(&decode_log).unwrap_or_default()));
            }
            if !status.success() || !inference_ok || !target.is_file() {
                break Err(error_tail(&fs::read(&output_log).unwrap_or_default()));
            }
            break Ok(());
        }
    };
    drop(encoder);
    drop(model_job);
    drop(decoder);
    let _ = reader.join();
    result
}
