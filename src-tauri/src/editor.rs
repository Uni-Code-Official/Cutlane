use crate::media::{
    export_with_titles, str_error, title_frame_plan, title_stage::TitleStage, Asset,
    ExportRange, Ffmpeg, Project, TitleFramePlan,
};
use rfd::FileDialog;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};

type Result<T> = std::result::Result<T, String>;

#[derive(Default)]
pub struct EditorJobs(Mutex<HashMap<String, Arc<AtomicBool>>>);

#[derive(Default)]
pub struct TitleExports(Mutex<HashMap<String, Arc<Mutex<TitleStage>>>>);

fn cache(app: &AppHandle) -> Result<PathBuf> {
    let path = app.path().app_cache_dir().map_err(str_error)?.join("media");
    fs::create_dir_all(&path).map_err(str_error)?;
    Ok(path)
}
fn allow(app: &AppHandle, path: &Path) -> Result<()> {
    app.asset_protocol_scope()
        .allow_file(path)
        .map_err(str_error)
}
fn allow_asset(app: &AppHandle, asset: &Asset) {
    for path in std::iter::once(&asset.path)
        .chain(asset.poster.iter())
        .chain(asset.proxy.iter())
    {
        if path.is_file() {
            let _ = allow(app, path);
        }
    }
}
fn ffmpeg(app: &AppHandle) -> Ffmpeg {
    Ffmpeg::locate(app.path().resource_dir().ok().as_deref())
}
async fn worker<T: Send + 'static>(f: impl FnOnce() -> Result<T> + Send + 'static) -> Result<T> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(str_error)?
}

const MEDIA_EXTENSIONS: &[&str] = &[
    "mp4", "mov", "mkv", "webm", "avi", "m4v", "wav", "mp3", "m4a", "flac",
    "ogg", "aac", "jpg", "jpeg", "png", "webp", "bmp", "gif", "tif", "tiff",
];

fn expand_media_paths(mut pending: Vec<PathBuf>) -> Vec<PathBuf> {
    let mut expanded = Vec::new();
    let mut seen = HashSet::new();
    pending.reverse();
    while let Some(path) = pending.pop() {
        let key = fs::canonicalize(&path).unwrap_or_else(|_| path.clone());
        if !seen.insert(key) { continue; }
        if path.is_file() {
            expanded.push(path);
        } else if path.is_dir() {
            let mut children: Vec<PathBuf> = fs::read_dir(&path).into_iter().flatten().flatten().filter_map(|entry| {
                let kind = entry.file_type().ok()?;
                let path = entry.path();
                let media = kind.is_file() && path.extension().and_then(|value| value.to_str())
                    .is_some_and(|ext| MEDIA_EXTENSIONS.contains(&ext.to_ascii_lowercase().as_str()));
                (kind.is_dir() || media).then_some(path)
            }).collect();
            children.sort_unstable();
            pending.extend(children.into_iter().rev());
        }
    }
    expanded
}

fn probe_paths(app: &AppHandle, paths: Vec<PathBuf>) -> Result<Vec<Asset>> {
    let tools = ffmpeg(app);
    let dir = cache(app)?;
    let mut assets = vec![];
    let mut errors = vec![];
    for path in expand_media_paths(paths) {
        match tools.probe(&path, uuid::Uuid::new_v4().to_string(), &dir) {
            Ok(asset) => {
                allow_asset(app, &asset);
                assets.push(asset);
            }
            Err(error) => errors.push(format!("{}: {error}", path.display())),
        }
    }
    if !errors.is_empty() {
        let _ = app.emit("cutlane-import-errors", errors.clone());
    }
    if assets.is_empty() && !errors.is_empty() {
        return Err(errors.join("\n"));
    }
    Ok(assets)
}

#[tauri::command]
pub async fn import_media(app: AppHandle) -> Result<Vec<Asset>> {
    worker(move || {
        probe_paths(
            &app,
            FileDialog::new()
                .add_filter("Media", MEDIA_EXTENSIONS)
                .pick_files()
                .unwrap_or_default(),
        )
    })
    .await
}

#[tauri::command]
pub async fn import_media_folder(app: AppHandle) -> Result<Vec<Asset>> {
    worker(move || {
        let Some(folder) = FileDialog::new().pick_folder() else { return Ok(Vec::new()); };
        let assets = probe_paths(&app, vec![folder])?;
        if assets.is_empty() { return Err("No supported media files were found in this folder.".into()); }
        Ok(assets)
    }).await
}

#[tauri::command]
pub async fn missing_media(paths: Vec<PathBuf>) -> Result<Vec<PathBuf>> {
    worker(move || Ok(paths.into_iter().filter(|path| !path.is_file()).collect())).await
}

#[derive(Deserialize)]
pub struct RelinkRequest {
    asset: Asset,
    minimum: f64,
}

#[tauri::command]
pub async fn relink_folder(app: AppHandle, requests: Vec<RelinkRequest>) -> Result<Vec<Asset>> {
    worker(move || {
        let Some(folder) = FileDialog::new().pick_folder() else { return Ok(Vec::new()); };
        let mut names = HashMap::<String, Vec<PathBuf>>::new();
        for path in expand_media_paths(vec![folder]) {
            if let Some(name) = path.file_name().and_then(|name| name.to_str()) {
                names.entry(name.to_lowercase()).or_default().push(path);
            }
        }
        let tools = ffmpeg(&app);
        let cache = cache(&app)?;
        let mut linked = Vec::new();
        for RelinkRequest { asset, minimum } in requests {
            if asset.path.is_file() { continue; }
            let name = asset.path.file_name().and_then(|name| name.to_str()).unwrap_or(&asset.name).to_lowercase();
            let Some(paths) = names.get(&name) else { continue; };
            let matches = paths.iter().filter(|path| asset.bytes.is_none_or(|bytes|
                fs::metadata(path).is_ok_and(|m| m.len() == bytes))).collect::<Vec<_>>();
            let [path] = matches.as_slice() else { continue; };
            if let Ok(mut candidate) = tools.probe(path, asset.id, &cache) {
                if candidate.kind != asset.kind || (candidate.kind != "image" && candidate.duration + 0.04 < minimum) {
                    continue;
                }
                candidate.original_asset_id = asset.original_asset_id;
                candidate.alpha_video = asset.alpha_video;
                allow_asset(&app, &candidate);
                linked.push(candidate);
            }
        }
        if linked.is_empty() { return Err("No unique media matches were found in this folder.".into()); }
        Ok(linked)
    }).await
}

#[tauri::command]
pub async fn import_paths(app: AppHandle, paths: Vec<PathBuf>) -> Result<Vec<Asset>> {
    worker(move || probe_paths(&app, paths)).await
}

#[tauri::command]
pub async fn relink_asset(app: AppHandle, asset: Asset, minimum: f64) -> Result<Option<Asset>> {
    worker(move || {
        let Some(path) = FileDialog::new().pick_file() else {
            return Ok(None);
        };
        let replacement = ffmpeg(&app).probe(&path, asset.id, &cache(&app)?)?;
        if replacement.kind != asset.kind
            || (replacement.kind != "image" && replacement.duration + 0.04 < minimum)
        {
            return Err(
                "The replacement must match the media type and cover the full edited source range."
                    .into(),
            );
        }
        allow_asset(&app, &replacement);
        Ok(Some(replacement))
    })
    .await
}

#[tauri::command]
pub async fn create_proxy(app: AppHandle, mut asset: Asset) -> Result<Asset> {
    worker(move || {
        if asset.alpha_video { return Err("Transparent cutouts use their original preview.".into()); }
        if asset.proxy.as_ref().is_some_and(|p| p.is_file()) {
            return Ok(asset);
        }
        asset.proxy = Some(ffmpeg(&app).proxy(&asset, &cache(&app)?)?);
        allow_asset(&app, &asset);
        Ok(asset)
    })
    .await
}

#[derive(Serialize)]
pub struct Loaded {
    project: Project,
    path: PathBuf,
}

fn read_project(app: &AppHandle, file: &Path) -> Result<Project> {
    let project = read_project_file(file)?;
    for asset in &project.assets {
        allow_asset(app, asset);
    }
    Ok(project)
}

fn read_project_file(file: &Path) -> Result<Project> {
    let mut project: Project = serde_json::from_slice(&fs::read(file).map_err(str_error)?).map_err(str_error)?;
    project.validate()?;
    let parent = file.parent().ok_or("Invalid project path.")?;
    for asset in &mut project.assets {
        for path in asset_paths_mut(asset) {
            if path.is_absolute() { continue; }
            if !asset_relative_path(path) { return Err("Invalid relative media path in this project.".into()); }
            *path = parent.join(&*path);
        }
    }
    Ok(project)
}

fn asset_paths_mut(asset: &mut Asset) -> impl Iterator<Item = &mut PathBuf> {
    std::iter::once(&mut asset.path).chain(asset.poster.iter_mut()).chain(asset.proxy.iter_mut())
}

fn asset_relative_path(path: &Path) -> bool {
    let mut parts = path.components();
    parts.next() == Some(Component::Normal("Media".as_ref()))
        && parts.as_path().components().next().is_some()
        && parts.all(|part| matches!(part, Component::Normal(_)))
}

fn write_project(file: &Path, project: &Project) -> Result<()> {
    project.validate()?;
    let parent = file.parent().ok_or("Invalid project path.")?;
    let mut temp = tempfile::NamedTempFile::new_in(parent).map_err(str_error)?;
    serde_json::to_writer_pretty(&mut temp, project).map_err(str_error)?;
    temp.flush().map_err(str_error)?;
    temp.as_file().sync_all().map_err(str_error)?;
    temp.persist(file).map_err(str_error)?;
    Ok(())
}
fn backup_path(app: &AppHandle) -> Result<PathBuf> {
    let dir = app.path().app_data_dir().map_err(str_error)?;
    fs::create_dir_all(&dir).map_err(str_error)?;
    Ok(dir.join("latest.cutlane"))
}

#[tauri::command]
pub async fn backup_project(app: AppHandle, project: Project) -> Result<()> {
    worker(move || write_project(&backup_path(&app)?, &project)).await
}

#[tauri::command]
pub async fn recover_project(app: AppHandle) -> Result<Option<Project>> {
    worker(move || {
        let path = backup_path(&app)?;
        if !path.is_file() {
            return Ok(None);
        }
        read_project(&app, &path).map(Some)
    })
    .await
}

#[tauri::command]
pub async fn open_project(app: AppHandle, path: Option<PathBuf>) -> Result<Option<Loaded>> {
    worker(move || {
        let picked = path.or_else(|| {
            FileDialog::new()
                .add_filter("Cutlane project", &["cutlane"])
                .pick_file()
        });
        let Some(path) = picked else {
            return Ok(None);
        };
        let project = read_project(&app, &path)
            .map_err(|error| format!("Could not open project. {error}"))?;
        Ok(Some(Loaded { path, project }))
    })
    .await
}

fn safe_name(name: &str) -> String {
    let name = name
        .chars()
        .filter(|c| c.is_alphanumeric() || *c == ' ' || *c == '-')
        .take(70)
        .collect::<String>();
    if name.trim().is_empty() {
        "Cutlane".into()
    } else {
        name.trim().to_owned()
    }
}

#[tauri::command]
pub async fn save_project(mut project: Project, path: Option<PathBuf>) -> Result<Option<PathBuf>> {
    worker(move || {
        let path = if let Some(path) = path {
            path
        } else {
            let Some(file) = FileDialog::new()
                .add_filter("Cutlane project", &["cutlane"])
                .set_file_name(format!("{}.cutlane", safe_name(&project.name)))
                .save_file()
            else {
                return Ok(None);
            };
            file.with_extension("cutlane")
        };
        if let Some(parent) = path.parent() {
            for asset in &mut project.assets {
                for media in asset_paths_mut(asset) {
                    if let Ok(relative) = media.strip_prefix(parent) {
                        if asset_relative_path(relative) { *media = relative.to_path_buf(); }
                    }
                }
            }
        }
        write_project(&path, &project)?;
        Ok(Some(path))
    })
    .await
}

#[tauri::command]
pub async fn collect_project(project: Project) -> Result<Option<PathBuf>> {
    worker(move || {
        let Some(destination) = FileDialog::new().pick_folder() else { return Ok(None); };
        collect_into(project, &destination).map(Some)
    }).await
}

fn collect_into(mut project: Project, destination: &Path) -> Result<PathBuf> {
    project.validate()?;
    let name = safe_name(&project.name);
    let output = destination.join(format!("{name} - Collected"));
    if output.exists() {
        return Err(format!("{} already exists. Choose a different destination.", output.display()));
    }

    let temp = tempfile::tempdir_in(destination).map_err(str_error)?;
    let media = temp.path().join("Media");
    fs::create_dir(&media).map_err(str_error)?;
    for (index, asset) in project.assets.iter_mut().enumerate() {
        if !asset.path.is_file() {
            return Err(format!("Relink {} before collecting this project.", asset.name));
        }
        let extension = asset.path.extension().and_then(|value| value.to_str())
            .filter(|value| !value.is_empty() && value.len() <= 16 && value.bytes().all(|byte| byte.is_ascii_alphanumeric()));
        let filename = match extension {
            Some(ext) => format!("source-{}.{ext}", index + 1),
            None => format!("source-{}", index + 1),
        };
        fs::copy(&asset.path, media.join(&filename)).map_err(str_error)?;
        asset.path = Path::new("Media").join(filename);
        asset.poster = match asset.poster.as_ref().filter(|path| path.is_file()) {
            Some(path) => {
                let filename = format!("poster-{}.jpg", index + 1);
                fs::copy(path, media.join(&filename)).map_err(str_error)?;
                Some(Path::new("Media").join(filename))
            }
            None => None,
        };
        asset.proxy = None;
    }
    let project_file = format!("{name}.cutlane");
    write_project(&temp.path().join(&project_file), &project)?;
    if output.exists() { return Err(format!("{} already exists.", output.display())); }
    fs::rename(temp.path(), &output).map_err(str_error)?;
    Ok(output.join(project_file))
}

#[tauri::command]
pub async fn save_subtitles(name: String, format: String, text: String) -> Result<Option<PathBuf>> {
    let label = match format.as_str() {
        "srt" => "SubRip subtitles",
        "vtt" => "WebVTT subtitles",
        _ => return Err("Unsupported subtitle format.".into()),
    };
    if text.trim().is_empty() || text.len() > 4_000_000 {
        return Err("Export up to 4 MB of captions at a time.".into());
    }
    worker(move || {
        let Some(output) = FileDialog::new().add_filter(label, &[format.as_str()])
            .set_file_name(format!("{}.{}", safe_name(&name), format)).save_file()
        else { return Ok(None); };
        let output = output.with_extension(format);
        let parent = output.parent().ok_or("Invalid subtitle path.")?;
        let mut temp = tempfile::NamedTempFile::new_in(parent).map_err(str_error)?;
        temp.write_all(text.as_bytes()).map_err(str_error)?;
        temp.as_file().sync_all().map_err(str_error)?;
        temp.persist(&output).map_err(str_error)?;
        Ok(Some(output))
    }).await
}

#[derive(Clone, Serialize)]
struct JobEvent {
    id: String,
    name: String,
    state: &'static str,
    progress: f64,
    detail: Option<String>,
}

#[derive(Serialize)]
pub struct ExportStart {
    id: String,
    titles: Vec<TitleFramePlan>,
}

#[tauri::command]
pub async fn start_export(
    app: AppHandle,
    project: Project,
    quality: String,
    range: Option<ExportRange>,
) -> Result<Option<ExportStart>> {
    project.validate()?;
    if let Some(range) = range {
        project.validate_range(range)?;
    }
    if project.duration() == 0.0 {
        return Err("Place a clip on the timeline before exporting.".into());
    }
    let filename = format!("{}.mp4", safe_name(&project.name));
    let output = worker(move || {
        Ok(FileDialog::new()
            .add_filter("MP4 video", &["mp4"])
            .set_file_name(filename)
            .save_file())
    })
    .await?;
    let Some(output) = output else {
        return Ok(None);
    };
    let output = output.with_extension("mp4");
    let id = uuid::Uuid::new_v4().to_string();
    let stop = Arc::new(AtomicBool::new(false));
    let titles = title_frame_plan(&project, range);
    let stage = if titles.is_empty() { None } else {
        Some(Arc::new(Mutex::new(TitleStage::new(&titles, project.width, project.height)?)))
    };
    {
        let jobs = app.state::<EditorJobs>();
        let mut active = jobs.0.lock().map_err(str_error)?;
        if !active.is_empty() {
            return Err("Wait for the current background job or cancel it in Jobs.".into());
        }
        if let Some(stage) = &stage {
            app.state::<TitleExports>().0.lock().map_err(str_error)?.insert(id.clone(), stage.clone());
        }
        active.insert(id.clone(), stop.clone());
    }
    let job_id = id.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let name = output
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        let publish = |state, progress, detail| {
            let _ = app.emit(
                "cutlane-job",
                JobEvent {
                    id: job_id.clone(),
                    name: name.clone(),
                    state,
                    progress,
                    detail,
                },
            );
        };
        publish("running", 0.0, None);
        let result = (|| {
            let mut frames = HashMap::new();
            if let Some(stage) = &stage {
                let mut last = usize::MAX;
                loop {
                    if stop.load(Ordering::Relaxed) { return Err("Canceled".into()); }
                    {
                        let stage = stage.lock().map_err(str_error)?;
                        if stage.complete() {
                            frames = stage.frames()?;
                            break;
                        }
                        if stage.stalled() { return Err("Preset frame rendering stopped responding.".into()); }
                        let (written, total) = stage.progress();
                        if written != last {
                            last = written;
                            publish("running", 0.25 * written as f64 / total as f64,
                                Some(format!("Rendering preset frames · {written}/{total}")));
                        }
                    }
                    std::thread::sleep(std::time::Duration::from_millis(120));
                }
            }
            let preparation = if stage.is_some() { 0.25 } else { 0.0 };
            export_with_titles(&ffmpeg(&app), &project, &output, &quality, range, &frames, &stop,
                |p| publish("running", preparation + p * (1.0 - preparation), None))
        })();
        if let Ok(mut uploads) = app.state::<TitleExports>().0.lock() {
            uploads.remove(&job_id);
        }
        match result {
            Ok(codec) => publish("done", 1.0, Some(format!("{} · {codec}", output.display()))),
            Err(error) if error == "Canceled" => publish("canceled", 0.0, None),
            Err(error) => publish("failed", 0.0, Some(error)),
        }
        if let Ok(mut active) = app.state::<EditorJobs>().0.lock() {
            active.remove(&job_id);
        }
    });
    Ok(Some(ExportStart { id, titles }))
}

#[tauri::command]
pub async fn upload_title_frames(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<()> {
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else {
        return Err("Expected binary text animation frames.".into());
    };
    let header = |key| request.headers().get(key).and_then(|value| value.to_str().ok());
    let id = header("x-cutlane-job").ok_or("Missing text animation job.")?;
    let layer = header("x-cutlane-layer").and_then(|s| s.parse::<usize>().ok()).ok_or("Invalid text animation layer.")?;
    let offset = header("x-cutlane-offset").and_then(|s| s.parse::<usize>().ok()).ok_or("Invalid text animation offset.")?;
    let stop = app.state::<EditorJobs>().0.lock().map_err(str_error)?.get(id).cloned()
        .ok_or("Text animation export is no longer active.")?;
    let stage = app.state::<TitleExports>().0.lock().map_err(str_error)?.get(id).cloned()
        .ok_or("Text animation export is no longer active.")?;
    let data = data.clone();
    worker(move || {
        if stop.load(Ordering::Relaxed) { return Err("Canceled".into()); }
        stage.lock().map_err(str_error)?.upload(layer, offset, &data)
    }).await
}

#[tauri::command]
pub fn start_cutout(app: AppHandle, id: String, asset: Asset) -> Result<()> {
    uuid::Uuid::parse_str(&id).map_err(str_error)?;
    if !matches!(asset.kind.as_str(), "image" | "video") || !asset.path.is_file() {
        return Err("Select an online video or image.".into());
    }
    let stop = Arc::new(AtomicBool::new(false));
    {
        let jobs = app.state::<EditorJobs>();
        let mut active = jobs.0.lock().map_err(str_error)?;
        if !active.is_empty() {
            return Err("Wait for the current background job or cancel it in Jobs.".into());
        }
        active.insert(id.clone(), stop.clone());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let publish = |state, progress, detail| {
            let _ = app.emit("cutlane-job", JobEvent {
                id: id.clone(),
                name: format!("Remove background · {}", asset.name),
                state, progress, detail,
            });
        };
        publish("running", 0.0, Some("Preparing cutout".into()));
        let result = (|| {
            let home = app.path().app_data_dir().map_err(str_error)?;
            let (runtime, model) = crate::cutout::ensure_engine(&home.join("cutout-engine-v1"), &stop,
                |value, stage| publish("running", value, Some(stage.into())))?;
            let output_dir = home.join("cutouts");
            fs::create_dir_all(&output_dir).map_err(str_error)?;
            let extension = if asset.kind == "image" { ".png" } else { ".webm" };
            let temporary = tempfile::Builder::new().suffix(extension)
                .tempfile_in(&output_dir).map_err(str_error)?.into_temp_path();
            let executable = std::env::current_exe().map_err(str_error)?;
            let tools = ffmpeg(&app);
            publish("running", 0.08, Some("Removing background".into()));
            crate::cutout::process(&tools, &asset, &temporary, &executable, &runtime, &model, &stop,
                |value, stage| publish("running", value, Some(stage.into())))?;
            if stop.load(Ordering::Relaxed) {
                return Err("Canceled".into());
            }
            let mut replacement = tools.probe(&temporary, id.clone(), &cache(&app)?)?;
            let output = output_dir.join(format!("{id}{extension}"));
            temporary.persist(&output).map_err(str_error)?;
            replacement.path = output;
            replacement.name = format!("{} · Cutout", asset.name);
            replacement.alpha_video = asset.kind == "video";
            replacement.original_asset_id = Some(asset.id.clone());
            allow_asset(&app, &replacement);
            Ok::<Asset, String>(replacement)
        })();
        match result {
            Ok(replacement) => {
                let _ = app.emit("cutlane-cutout-ready", replacement);
                publish("done", 1.0, Some("Transparent media is ready".into()));
            }
            Err(error) if error == "Canceled" => publish("canceled", 0.0, None),
            Err(error) => publish("failed", 0.0, Some(error)),
        }
        if let Ok(mut active) = app.state::<EditorJobs>().0.lock() {
            active.remove(&id);
        }
    });
    Ok(())
}

#[derive(Clone, Serialize)]
struct CaptionResult {
    id: String,
    captions: Vec<crate::speech::Caption>,
}

#[tauri::command]
pub fn start_captions(
    app: AppHandle, id: String, asset: Asset, start: f64, seconds: f64,
) -> Result<()> {
    uuid::Uuid::parse_str(&id).map_err(str_error)?;
    if !matches!(asset.kind.as_str(), "audio" | "video")
        || !asset.audio || !asset.path.is_file()
        || !start.is_finite() || start < 0.0
        || !(0.05..=1800.0).contains(&seconds)
        || !asset.duration.is_finite() || start + seconds > asset.duration + 0.05
    {
        return Err("Select an available clip with audio, up to 30 minutes long.".into());
    }
    let stop = Arc::new(AtomicBool::new(false));
    {
        let jobs = app.state::<EditorJobs>();
        let mut active = jobs.0.lock().map_err(str_error)?;
        if !active.is_empty() {
            return Err("Wait for the current background job or cancel it in Jobs.".into());
        }
        active.insert(id.clone(), stop.clone());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let publish = |state, progress, detail| {
            let _ = app.emit("cutlane-job", JobEvent {
                id: id.clone(), name: format!("Auto captions · {}", asset.name), state, progress, detail,
            });
        };
        let result = crate::speech::transcribe(&ffmpeg(&app), &asset.path, start, seconds, &stop,
            |value, stage| publish("running", value, Some(stage.into())));
        if let Ok(mut active) = app.state::<EditorJobs>().0.lock() {
            active.remove(&id);
        }
        match result {
            Ok(captions) if !stop.load(Ordering::Relaxed) => {
                let _ = app.emit("cutlane-captions-ready", CaptionResult { id: id.clone(), captions });
                publish("done", 1.0, None);
            }
            Ok(_) => publish("canceled", 0.0, None),
            Err(error) if error == "Canceled" => publish("canceled", 0.0, None),
            Err(error) => publish("failed", 0.0, Some(error)),
        }
    });
    Ok(())
}

#[tauri::command]
pub fn cancel_job(jobs: State<'_, EditorJobs>, id: String) -> Result<()> {
    if let Some(flag) = jobs.0.lock().map_err(str_error)?.get(&id) {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
pub async fn save_photo(request: tauri::ipc::Request<'_>) -> Result<Option<PathBuf>> {
    let tauri::ipc::InvokeBody::Raw(png) = request.body() else {
        return Err("Could not read the rendered photo.".into());
    };
    if !png.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("The rendered photo is not a PNG.".into());
    }
    let name = request
        .headers()
        .get("x-cutlane-photo")
        .and_then(|value| value.to_str().ok())
        .map(safe_name)
        .unwrap_or_else(|| "Cutlane".into());
    let png = png.clone();
    worker(move || {
        let Some(mut output) = FileDialog::new()
            .add_filter("PNG image", &["png"])
            .set_file_name(format!("{name}.png"))
            .save_file()
        else {
            return Ok(None);
        };
        if output.extension().is_none() {
            output.set_extension("png");
        }
        let parent = output.parent().ok_or("Invalid photo path.")?;
        let mut temp = tempfile::NamedTempFile::new_in(parent).map_err(str_error)?;
        temp.write_all(&png).map_err(str_error)?;
        temp.as_file().sync_all().map_err(str_error)?;
        temp.persist(&output).map_err(str_error)?;
        Ok(Some(output))
    })
    .await
}


#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn folders_expand_in_order_and_ignore_non_media() {
        let work = tempfile::tempdir().unwrap();
        let sub = work.path().join("sub");
        fs::create_dir(&sub).unwrap();
        let first = work.path().join("a.MP4");
        let second = sub.join("b.gif");
        for path in [&first, &second, &sub.join("notes.txt")] { fs::write(path, []).unwrap(); }
        assert_eq!(expand_media_paths(vec![work.path().to_path_buf(), second.clone()]), vec![first, second]);
    }

    #[test]
    fn collected_project_opens_after_moving_the_folder() {
        let work = tempfile::tempdir().unwrap();
        let original = work.path().join("source.png");
        fs::write(&original, b"source unchanged").unwrap();
        let project: Project = serde_json::from_value(json!({
            "version": 1, "name": "Collect test", "width": 1920, "height": 1080, "fps": 30,
            "assets": [{"id":"a","name":"source.png","path":original,"kind":"image",
                "duration":4,"width":1920,"height":1080,"audio":false}],
            "tracks": [], "clips": []
        })).unwrap();
        let path = collect_into(project, work.path()).unwrap();
        let moved = work.path().join("Moved");
        fs::rename(path.parent().unwrap(), &moved).unwrap();
        let loaded = read_project_file(&moved.join(path.file_name().unwrap())).unwrap();
        assert!(loaded.assets[0].path.starts_with(moved.join("Media")));
        assert_eq!(fs::read(&loaded.assets[0].path).unwrap(), fs::read(original).unwrap());
        assert!(!asset_relative_path(Path::new("Media/../escape.mp4")));
    }
}
