use crate::media::{quiet_cmd, str_error};
use std::{env, fs, path::PathBuf};
use tauri::{ipc::Response, AppHandle};
use sha2::{Digest, Sha256};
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
    if offline.is_file() { return Err("Downloads are disabled in Local-only mode.".into()); }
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
    download(offline, format!("{RELEASES}{tag}/{file}"), limit, range).await.map(Response::new)
}

const FONT_ROOT: &str = "https://raw.githubusercontent.com/google/fonts/1179807583d55291a13604e30b6affd988d08bb4/ofl/";

#[tauri::command]
pub async fn google_font(app: AppHandle, id: String) -> Result<Response, String> {
    let (file, digest) = match id.as_str() {
        "inter" => ("inter/Inter%5Bopsz%2Cwght%5D.ttf", "29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031"),
        "dm-sans" => ("dmsans/DMSans%5Bopsz%2Cwght%5D.ttf", "8cd08d97e89c24d0aa92edd2f0f4c8ee6195eee9b7c9f154865a58b02f0c1c0d"),
        "dm-serif-text" => ("dmseriftext/DMSerifText-Regular.ttf", "94b5fa7bac0f406cb3149512037f37ea21b55cecd732c3fd3a076260441399cd"),
        "space-grotesk" => ("spacegrotesk/SpaceGrotesk%5Bwght%5D.ttf", "acad6de1fc93436f5c0f1f4137751ef04f1aea3063e7036535970ffcfbd79f72"),
        "noto-sans-devanagari" => ("notosansdevanagari/NotoSansDevanagari%5Bwdth%2Cwght%5D.ttf", "14ec4af41f27482216d1c2229f417ff9b1425e1babb014e57d1d40d03229853e"),
        "noto-sans-arabic" => ("notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf", "63111b5b2e074dd48cc67692e0a2726d86ee94c1c37fe8598257b7b4e87e869e"),
        _ => return Err("Choose a font from the Google Fonts catalog.".into()),
    };
    let offline = crate::editor::offline_flag(&app)?;
    let data = download(offline, format!("{FONT_ROOT}{file}"), 4 * 1024 * 1024, None).await?;
    let actual: String = Sha256::digest(&data).iter().map(|byte| format!("{byte:02x}")).collect();
    if actual != digest {
        return Err("The downloaded font did not match its catalog checksum.".into());
    }
    Ok(Response::new(data))
}

async fn download(offline: PathBuf, url: String, limit: u64, range: Option<(u64, u64)>) -> Result<Vec<u8>, String> {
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
        if offline.is_file() { return Err("Downloads are disabled in Local-only mode.".into()); }
        let mut child = command.arg(url)
            .stdout(Stdio::piped()).stderr(Stdio::piped()).spawn()
            .map_err(|error| format!("Could not start the Windows downloader. {error}"))?;
        while child.try_wait().map_err(str_error)?.is_none() {
            if offline.is_file() {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Local-only mode stopped the download.".into());
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        let result = child.wait_with_output().map_err(str_error)?;
        if offline.is_file() { return Err("Local-only mode stopped the download.".into()); }
        if !result.status.success() {
            return Err(format!("GitHub download failed. {}", String::from_utf8_lossy(&result.stderr).trim()));
        }
        let size = fs::metadata(&output).map_err(str_error)?.len();
        if size == 0 || size > limit {
            return Err("Unexpected download size.".into());
        }
        let data = fs::read(output).map_err(str_error)?;
        match (range, result.stdout.as_slice()) {
            (None, b"200") => Ok(data),
            (Some((start, end)), b"206") if size == end - start => Ok(data),
            (Some((start, end)), b"200") if size >= end => Ok(data[start as usize..end as usize].to_vec()),
            _ => Err("GitHub returned an unexpected download response.".into()),
        }
    }).await.map_err(str_error)?
}
