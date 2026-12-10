use crate::{media, Ffmpeg, Path, PathBuf, Result};
use media::{error_tail, quiet_cmd, str_error, ExportFormat, ExportOptions, ExportRange};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::sync::{atomic::{AtomicBool, AtomicUsize, Ordering}, Mutex};

fn sum_file(path: &Path) -> Result<String> {
    let mut file = File::open(path).map_err(str_error)?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0_u8; 256 * 1024];
    loop {
        let count = file.read(&mut buffer).map_err(str_error)?;
        if count == 0 { break; }
        digest.update(&buffer[..count]);
    }
    Ok(digest.finalize().iter().map(|byte| format!("{byte:02x}")).collect())
}

fn write_checkpoint(path: &Path, bytes: &[u8]) -> Result<()> {
    let folder = path.parent().ok_or("Invalid checkpoint path.")?;
    let mut temporary = tempfile::NamedTempFile::new_in(folder).map_err(str_error)?;
    temporary.write_all(bytes).map_err(str_error)?;
    temporary.as_file().sync_all().map_err(str_error)?;
    temporary.persist(path).map_err(str_error)?;
    Ok(())
}

fn chunk_range(index: usize, frames_per_chunk: usize, frames: usize, fps: u32, duration: f64) -> ExportRange {
    let first = index * frames_per_chunk;
    let last = (first + frames_per_chunk).min(frames);
    ExportRange { start: first as f64 / f64::from(fps), end: (last as f64 / f64::from(fps)).min(duration) }
}

fn output_chunks(tools: &Ffmpeg, project: &media::Project, cache: &Path, frames: usize, frames_per_chunk: usize, count: usize) -> Result<()> {
    let cursor = AtomicUsize::new(0);
    let stop = AtomicBool::new(false);
    let failure = Mutex::new(None);
    let workers = std::thread::available_parallelism().map_or(1, |count| (count.get() / 4).clamp(1, 2)).min(count);
    std::thread::scope(|scope| {
        for _ in 0..workers {
            scope.spawn(|| {
                while !stop.load(Ordering::Relaxed) {
                    let index = cursor.fetch_add(1, Ordering::Relaxed);
                    if index >= count { break; }
                    let output = cache.join(format!("part-{index:06}.mov"));
                    let receipt = output.with_extension("sha256");
                    if fs::read_to_string(&receipt).ok().zip(sum_file(&output).ok()).is_some_and(|(saved, sum)| saved == sum) {
                        eprintln!("Reused chunk {} of {count}", index + 1);
                        continue;
                    }
                    let range = chunk_range(index, frames_per_chunk, frames, project.fps, project.duration());
                    let options = ExportOptions { format: ExportFormat::Prores, ..Default::default() };
                    let result = media::export_with_options(tools, project, &output, "fast", Some(range), &Default::default(),
                        &stop, true, options, |_| {}).and_then(|_| write_checkpoint(&receipt, sum_file(&output)?.as_bytes()));
                    if let Err(error) = result {
                        let mut slot = failure.lock().unwrap();
                        if slot.is_none() { *slot = Some(error); }
                        stop.store(true, Ordering::Relaxed);
                        break;
                    }
                    eprintln!("Rendered chunk {} of {count}", index + 1);
                }
            });
        }
    });
    failure.into_inner().map_err(str_error)?.map_or(Ok(()), Err)
}

pub fn render(tools: &Ffmpeg, project_path: &Path, destination: &Path, seconds: usize) -> Result<()> {
    if !(2..=300).contains(&seconds) { return Err("Choose a chunk size from 2 to 300 seconds.".into()); }
    if !destination.extension().is_some_and(|suffix| suffix.eq_ignore_ascii_case("mp4")) {
        return Err("Resumable export requires an MP4 output path.".into());
    }
    if destination.exists() { return Err(format!("{} already exists.", destination.display())); }
    let parent = destination.parent().ok_or("Choose an export folder.")?;
    if !parent.is_dir() { return Err("Choose an existing export folder.".into()); }
    let project = crate::project_file::read(project_path)?.project;
    if !media::title_frame_plan_for_native_export(&project, None, false).is_empty() {
        return Err("This project requires browser-rendered effects. Export it in the editor.".into());
    }
    let frames = (project.duration() * f64::from(project.fps) - 1e-6).ceil() as usize;
    if frames == 0 { return Err("Add media before exporting.".into()); }
    let frames_per_chunk = seconds * project.fps as usize;
    let count = frames.div_ceil(frames_per_chunk);
    let mut cache_name = destination.as_os_str().to_os_string();
    cache_name.push(".cutlane-resume");
    let cache = PathBuf::from(cache_name);
    fs::create_dir_all(&cache).map_err(str_error)?;
    let lock = File::options().read(true).write(true).create(true).truncate(false).open(cache.join("worker.lock")).map_err(str_error)?;
    lock.try_lock().map_err(|_| "Another render is using this checkpoint folder.".to_owned())?;
    let mut sources = Vec::new();
    for asset in &project.assets {
        if !asset.path.is_file() { continue; }
        sources.push(json!([&asset.path, sum_file(&asset.path)?]));
    }
    let tools_version = quiet_cmd(&tools.ffmpeg).arg("-version").output().map_err(str_error)?;
    if !tools_version.status.success() { return Err(error_tail(&tools_version.stderr)); }
    let manifest = json!({"renderer": env!("CARGO_PKG_VERSION"), "project": &project, "sources": sources, "seconds": seconds,
        "ffmpeg": String::from_utf8_lossy(&tools_version.stdout), "frames": frames});
    let manifest_path = cache.join("manifest.json");
    if manifest_path.exists() {
        let previous: serde_json::Value = serde_json::from_reader(File::open(&manifest_path).map_err(str_error)?).map_err(str_error)?;
        if previous != manifest { return Err("This checkpoint was created with different project media, settings or renderer. Choose a new output path.".into()); }
    } else {
        write_checkpoint(&manifest_path, &serde_json::to_vec(&manifest).map_err(str_error)?)?;
    }
    output_chunks(tools, &project, &cache, frames, frames_per_chunk, count)?;
    let mut concat = String::from("ffconcat version 1.0\n");
    for index in 0..count {
        let span = chunk_range(index, frames_per_chunk, frames, project.fps, project.duration());
        concat.push_str(&format!("file part-{index:06}.mov\nduration {:.8}\n", span.end - span.start));
    }
    write_checkpoint(&cache.join("timeline.ffconcat"), concat.as_bytes())?;
    let temp = tempfile::Builder::new().suffix(".mp4").tempfile_in(parent).map_err(str_error)?.into_temp_path();
    let available = tools.encoders()?;
    let mut reason = "The installed FFmpeg has no software H.264 encoder.".to_owned();
    for codec in ["libx264", "libopenh264", "h264_mf"].into_iter().filter(|codec| available.contains(codec)) {
        let mut command = quiet_cmd(&tools.ffmpeg);
        command.args(["-nostdin", "-y", "-v", "error", "-f", "concat", "-i", "timeline.ffconcat", "-map", "0:v:0", "-map", "0:a:0",
            "-c:v", codec, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-threads", "4"]);
        if codec != "libx264" { command.args(["-b:v", "8000k"]); }
        if codec == "h264_mf" { command.args(["-hw_encoding", "0"]); }
        media::set_codec_options(&mut command, codec, "balanced");
        let rendered = command.arg(temp.as_os_str()).current_dir(&cache).output().map_err(str_error)?;
        if rendered.status.success() && fs::metadata(&temp).is_ok_and(|file| file.len() > 0) {
            temp.persist_noclobber(destination).map_err(str_error)?;
            println!("{} · {codec}", destination.display());
            return Ok(());
        }
        reason = error_tail(&rendered.stderr);
    }
    Err(reason)
}
