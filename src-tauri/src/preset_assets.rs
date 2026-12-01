use crate::media::{quiet_cmd, str_error};
use std::{env, fs, path::PathBuf};
use tauri::ipc::Response;

const RELEASE: &str = "https://github.com/motionedits246-max/Cutlane/releases/download/presets-v2/";

fn limit(file: &str) -> Option<u64> {
    if file == "catalog.json" {
        return Some(1_500_000);
    }
    for (prefix, extension, size) in [("recipe-", ".json", 8_192), ("atlas-", ".webp", 4_000_000)] {
        if let Some(hash) = file.strip_prefix(prefix).and_then(|name| name.strip_suffix(extension)) {
            if hash.len() == 64 && hash.bytes().all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase()) {
                return Some(size);
            }
        }
    }
    None
}

#[tauri::command]
pub async fn preset_asset(file: String) -> Result<Response, String> {
    let limit = limit(&file).ok_or("Invalid preset asset name.")?;
    tauri::async_runtime::spawn_blocking(move || {
        let system = env::var_os("SystemRoot").ok_or("Windows system folder is unavailable.")?;
        let curl = PathBuf::from(system).join("System32").join("curl.exe");
        let work = tempfile::tempdir().map_err(str_error)?;
        let output = work.path().join("asset");
        let result = quiet_cmd(&curl)
            .args(["-q", "--fail", "--silent", "--show-error", "--location", "--max-redirs", "4",
                "--proto", "=https", "--proto-redir", "=https", "--connect-timeout", "8",
                "--max-time", "20", "--max-filesize"])
            .arg(limit.to_string())
            .arg("--output")
            .arg(&output)
            .arg(format!("{RELEASE}{file}"))
            .output()
            .map_err(|error| format!("Could not start the Windows downloader. {error}"))?;
        if !result.status.success() {
            return Err(format!("GitHub download failed. {}", String::from_utf8_lossy(&result.stderr).trim()));
        }
        let size = fs::metadata(&output).map_err(str_error)?.len();
        if size == 0 || size > limit {
            return Err("Unexpected preset asset size.".into());
        }
        Ok(Response::new(fs::read(output).map_err(str_error)?))
    }).await.map_err(str_error)?
}
