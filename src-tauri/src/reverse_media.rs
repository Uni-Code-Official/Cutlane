use super::{error_tail, missing_tool, quiet_cmd, str_error, Asset, Ffmpeg, ReversedSource, Result};
use std::fs;
use std::path::Path;
use std::process::Command;

fn run(command: &mut Command) -> Result<()> {
    let result = command.output().map_err(missing_tool)?;
    if result.status.success() { Ok(()) } else { Err(error_tail(&result.stderr)) }
}

fn input(tools: &Ffmpeg, asset: &Asset, start: f64, span: f64, picture: bool) -> Command {
    let mut command = quiet_cmd(&tools.ffmpeg);
    command.args(["-nostdin", "-v", "error", "-y", "-filter_threads", "1", "-threads", "2",
        "-ss", &format!("{start:.9}"), "-t", &format!("{span:.9}")]);
    if picture && asset.alpha_video {
        match asset.video_codec.as_deref() {
            Some("vp8") => { command.args(["-c:v", "libvpx"]); }
            Some("vp9") => { command.args(["-c:v", "libvpx-vp9"]); }
            _ => {}
        }
    }
    command.arg("-i").arg(&asset.path);
    command
}

fn timeline(count: usize, name: &str, extension: &str) -> String {
    (0..count).map(|index| format!("file '{name}-{index}.{extension}'\n")).collect()
}

impl Ffmpeg {
    pub fn reverse_range(&self, asset: &Asset, start: f64, seconds: f64, output: &Path, cache: &Path) -> Result<Asset> {
        if !start.is_finite() || !seconds.is_finite() || start < 0.0 || seconds <= 0.0
            || start + seconds > asset.duration + 0.005 || !asset.path.is_file()
            || !matches!(asset.kind.as_str(), "video" | "audio") {
            return Err("Choose a range inside an available video or audio source.".into());
        }
        let folder = output.parent().ok_or("No generated media folder.")?;
        super::check_disk_space(folder, 1_048_576)?;
        let work = tempfile::tempdir_in(folder).map_err(str_error)?;
        let picture = asset.kind == "video";
        if picture {
            let alpha = asset.alpha_video;
            let codec = self.available_encoders(if alpha { &["libvpx-vp9"] } else { &["libx264", "libopenh264"] })?
                .into_iter().next().ok_or("FFmpeg needs a software preview encoder to reverse video.")?;
            let fps = asset.fps.filter(|fps| fps.is_finite() && *fps > 0.0).unwrap_or(30.0).min(240.0);
            let total = (seconds * fps - 0.000001).ceil().max(1.0) as usize;
            let bytes_per_frame = (asset.width as usize).saturating_mul(asset.height as usize).saturating_mul(4).max(1);
            let chunk = (32 * 1024 * 1024 / bytes_per_frame).clamp(1, 96);
            let mut remaining = total;
            let mut index = 0;
            while remaining > 0 {
                let frames = remaining.min(chunk);
                remaining -= frames;
                let span = frames as f64 / fps;
                let pixel = if alpha { "yuva420p" } else { "yuv420p" };
                // Bound the number of decoded frames held by the reverse filter.
                let filters = format!(
                    "format={pixel},fps={fps:.9},tpad=stop_mode=clone:stop_duration={:.9},trim=end_frame={frames},reverse,setpts=PTS-STARTPTS",
                    2.0 / fps);
                let file = work.path().join(format!("video-{index}.mkv"));
                let mut command = input(self, asset, start + remaining as f64 / fps, span + 1.0 / fps, true);
                command.args(["-map", "0:v:0", "-an", "-vf", &filters, "-c:v", codec, "-pix_fmt", pixel, "-threads", "2"]);
                match codec {
                    "libx264" => { command.args(["-preset", "veryfast", "-crf", "17"]); }
                    "libvpx-vp9" => { command.args(["-b:v", "0", "-crf", "20", "-cpu-used", "5", "-auto-alt-ref", "0"]); }
                    _ => {
                        let kbps = (asset.width as f64 * asset.height as f64 * fps / 3500.0).round().clamp(800.0, 80_000.0);
                        command.args(["-b:v", &format!("{kbps}k")]);
                    }
                }
                run(command.arg(file))?;
                index += 1;
            }
            fs::write(work.path().join("pictures.txt"), timeline(index, "video", "mkv")).map_err(str_error)?;
        }

        if asset.audio {
            let count = (seconds / 24.0).ceil() as usize;
            for index in 0..count {
                let finish = seconds - index as f64 * 24.0;
                let duration = finish.min(24.0);
                let filters = format!("aresample=48000,apad=whole_dur={duration:.9},atrim=duration={duration:.9},areverse,asetpts=PTS-STARTPTS");
                run(input(self, asset, start + finish - duration, duration, false)
                    .args(["-map", "0:a:0", "-vn", "-af", &filters, "-c:a", "pcm_s16le"])
                    .arg(work.path().join(format!("audio-{index}.wav"))))?;
            }
            fs::write(work.path().join("sound.txt"), timeline(count, "audio", "wav")).map_err(str_error)?;
        }
        let mut mux = quiet_cmd(&self.ffmpeg);
        mux.args(["-nostdin", "-v", "error"]).current_dir(work.path());
        if picture { mux.args(["-f", "concat", "-i", "pictures.txt"]); }
        if asset.audio { mux.args(["-f", "concat", "-i", "sound.txt"]); }
        if picture { mux.args(["-map", "0:v:0", "-c:v", "copy"]); }
        if asset.audio {
            mux.args(["-map", if picture { "1:a:0" } else { "0:a:0" }, "-c:a",
                if asset.alpha_video && picture { "libopus" } else { "aac" }]);
        }
        if !asset.alpha_video || !picture { mux.args(["-movflags", "+faststart"]); }
        let extension = output.extension().ok_or("Choose a media filename.")?;
        let pending = work.path().join("reversed").with_extension(extension);
        run(mux.arg(&pending))?;
        fs::rename(&pending, output).map_err(str_error)?;
        let result = self.probe(output, uuid::Uuid::new_v4().to_string(), cache).map(|mut copy| {
            copy.name = format!("{} · Reversed", asset.name);
            copy.reversed_from = Some(ReversedSource { asset_id: asset.id.clone(), start, duration: seconds });
            copy
        });
        if result.is_err() { let _ = fs::remove_file(output); }
        result
    }
}
