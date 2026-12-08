use crate::media::{quiet_cmd, str_error};
use std::{env, fs, path::PathBuf};
use tauri::{ipc::Response, AppHandle};
use std::process::Stdio;

const RELEASES: &str = "https://github.com/motionedits246-max/Cutlane/releases/download/";
const MAX_RECIPE: u64 = 8192;
const MAX_BUNDLE: u64 = MAX_RECIPE * 50;

fn release_tag(shard: &str, file: &str) -> Option<&'static str> {
    match (shard, file == "catalog.json") {
        ("catalog", true) => Some("presets-v5"),
        ("text", false) => Some("presets-v5-text"),
        ("effect", false) => Some("presets-v5-effect"),
        ("transition", false) => Some("presets-v5-transition"),
        ("animation", false) => Some("presets-v5-animation"),
        ("filter", false) => Some("presets-v5-filter"),
        _ => None,
    }
}

fn hashed_name(file: &str, prefix: &str, suffix: &str) -> bool {
    file.strip_prefix(prefix).and_then(|name| name.strip_suffix(suffix)).is_some_and(|hash| {
        hash.len() == 64 && hash.bytes().all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
    })
}

#[tauri::command]
pub async fn preset_asset(app: AppHandle, shard: String, file: String, offset: Option<u64>, length: Option<u64>) -> Result<Response, String> {
    let offline = crate::editor::offline_flag(&app)?;
    if offline.is_file() { return Err("Preset downloads are disabled in Local-only mode.".into()); }
    let tag = release_tag(&shard, &file).ok_or("Invalid preset release.")?;
    let (limit, range) = match (offset, length) {
        (None, None) if file == "catalog.json" => (1_500_000, None),
        (None, None) if hashed_name(&file, "atlas-", ".webp") => (4_000_000, None),
        (Some(start), Some(count)) if hashed_name(&file, "recipes-", ".bin") &&
            (1..=MAX_RECIPE).contains(&count) && start <= MAX_BUNDLE - count =>
        {
            (MAX_BUNDLE, Some((start, start + count)))
        }
        _ => return Err("Invalid preset asset request.".into()),
    };
    tauri::async_runtime::spawn_blocking(move || {
        let system = env::var_os("SystemRoot").ok_or("Windows system folder is unavailable.")?;
        let curl = PathBuf::from(system).join("System32").join("curl.exe");
        let work = tempfile::tempdir().map_err(str_error)?;
        let output = work.path().join("asset");
        let mut command = quiet_cmd(&curl);
        command.args(["-q", "--fail", "--silent", "--show-error", "--location", "--max-redirs", "4",
            "--proto", "=https", "--proto-redir", "=https", "--connect-timeout", "8", "--max-time", "20",
            "--max-filesize"])
            .arg(limit.to_string())
            .args(["--write-out", "%{http_code}", "--output"])
            .arg(&output);
        if let Some((start, end)) = range {
            command.arg("--range").arg(format!("{start}-{}", end - 1));
        }
        if offline.is_file() { return Err("Preset downloads are disabled in Local-only mode.".into()); }
        let mut child = command.arg(format!("{RELEASES}{tag}/{file}"))
            .stdout(Stdio::piped()).stderr(Stdio::piped()).spawn()
            .map_err(|error| format!("Could not start the Windows downloader. {error}"))?;
        while child.try_wait().map_err(str_error)?.is_none() {
            if offline.is_file() {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Local-only mode stopped the preset download.".into());
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        let result = child.wait_with_output().map_err(str_error)?;
        if !result.status.success() {
            return Err(format!("GitHub download failed. {}", String::from_utf8_lossy(&result.stderr).trim()));
        }
        let size = fs::metadata(&output).map_err(str_error)?.len();
        if size == 0 || size > limit {
            return Err("Unexpected preset asset size.".into());
        }
        let data = fs::read(output).map_err(str_error)?;
        match (range, result.stdout.as_slice()) {
            (None, b"200") => Ok(Response::new(data)),
            (Some((start, end)), b"206") if size == end - start => Ok(Response::new(data)),
            (Some((start, end)), b"200") if size >= end => Ok(Response::new(data[start as usize..end as usize].to_vec())),
            _ => Err("GitHub returned an invalid preset range.".into()),
        }
    }).await.map_err(str_error)?
}
