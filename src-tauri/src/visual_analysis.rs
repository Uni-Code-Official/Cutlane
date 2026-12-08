use super::{error_tail, quiet_cmd, str_error, Ffmpeg, Result};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
pub struct SourceCrop {
    pub horizontal: f64,
    pub vertical: f64,
}

impl SourceCrop {
    pub fn fractions(self) -> Option<(f64, f64)> {
        ((0.0..=0.35).contains(&self.horizontal) && (0.0..=0.35).contains(&self.vertical))
            .then_some((self.horizontal, self.vertical))
    }
}

fn analyze(tools: &Ffmpeg, path: &Path, start: f64, seconds: f64, filter: &str, stop: &AtomicBool) -> Result<String> {
    let log = tempfile::NamedTempFile::new().map_err(str_error)?;
    let mut child = quiet_cmd(&tools.ffmpeg)
        .args(["-nostdin", "-nostats", "-v", "info", "-threads", "2", "-filter_threads", "2", "-ss",
            &format!("{start:.6}"), "-t", &format!("{seconds:.6}"), "-protocol_whitelist", "file,pipe", "-i"])
        .arg(path)
        .args(["-map", "0:v:0", "-an", "-vf", filter, "-f", "null", "-"])
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::from(log.reopen().map_err(str_error)?))
        .spawn().map_err(str_error)?;
    let deadline = Instant::now() + Duration::from_secs(240);
    loop {
        let canceled = stop.load(Ordering::Relaxed);
        if canceled || Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Err(if canceled { "Canceled" } else { "Analysis timed out. Try a shorter clip." }.into());
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                let bytes = fs::read(log.path()).map_err(str_error)?;
                if !status.success() { return Err(error_tail(&bytes)); }
                return Ok(String::from_utf8_lossy(&bytes).into_owned());
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(80)),
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(str_error(error));
            }
        }
    }
}

pub fn detect_shots(tools: &Ffmpeg, path: &Path, start: f64, seconds: f64, threshold: f64, stop: &AtomicBool) -> Result<Vec<f64>> {
    if !start.is_finite() || start < 0.0 || !(0.2..=1800.0).contains(&seconds) || !(0.05..=0.9).contains(&threshold) {
        return Err("Choose a valid clip of up to 30 minutes and a scene threshold from 5% to 90%.".into());
    }
    let filter = format!("scale=w=256:h=-2,select='gt(scene,{threshold:.3})',showinfo");
    let log = analyze(tools, path, start, seconds, &filter, stop)?;
    let mut cuts = Vec::new();
    for time in log.lines().filter(|line| line.contains("Parsed_showinfo")).filter_map(|line| {
        line.split_once("pts_time:")?.1.split_whitespace().next()?.parse::<f64>().ok()
    }) {
        if time >= 0.125 && time < seconds - 0.125 && cuts.last().is_none_or(|last| time - last >= 0.125) {
            cuts.push(time);
            if cuts.len() > 500 { return Err("More than 500 cuts detected. Raise the threshold or choose a shorter clip.".into()); }
        }
    }
    Ok(cuts)
}

pub fn detect_black_borders(tools: &Ffmpeg, path: &Path, start: f64, seconds: f64, stop: &AtomicBool) -> Result<Option<SourceCrop>> {
    if !start.is_finite() || start < 0.0 || !(0.2..=1800.0).contains(&seconds) {
        return Err("Choose a clip at least five frames long and up to 30 minutes.".into());
    }
    // Sample separated portions of long clips, without decoding the entire source for this check.
    let sample_seconds = seconds.min(2.0);
    let starts = if seconds <= 4.0 { vec![start] } else {
        vec![start, start + (seconds - sample_seconds) * 0.5, start + seconds - sample_seconds]
    };
    let mut samples = Vec::new();
    for at in starts {
        let log = analyze(tools, path, at, sample_seconds,
            "fps=8,scale=320:320,setsar=1,cropdetect=limit=24:round=2:reset_count=1:skip=0", stop)?;
        for bbox in log.lines().filter_map(|line| line.rsplit_once("crop=")?.1.split_whitespace().next()) {
            let coords: Vec<_> = bbox.split(':').filter_map(|part| part.parse::<i32>().ok()).collect();
            let [width, height, x, y] = coords.as_slice() else { continue; };
            if *width <= 0 || *height <= 0 || *x < 0 || *y < 0 || width + x > 320 || height + y > 320 { continue; }
            let right = 320 - width - x;
            let bottom = 320 - height - y;
            if (right - x).abs() > 5 || (bottom - y).abs() > 5 { continue; }
            samples.push(SourceCrop { horizontal: i32::min(*x, right) as f64 / 320.0, vertical: i32::min(*y, bottom) as f64 / 320.0 });
        }
    }
    if samples.len() < 3 { return Ok(None); }
    let lower_quantile = |component: fn(&SourceCrop) -> f64| {
        let mut edges: Vec<_> = samples.iter().map(component).collect();
        edges.sort_by(f64::total_cmp);
        edges[edges.len() / 5]
    };
    let crop = SourceCrop { horizontal: lower_quantile(|crop| crop.horizontal), vertical: lower_quantile(|crop| crop.vertical) };
    Ok(crop.fractions().filter(|(x, y)| x.max(*y) >= 0.0125).map(|_| crop))
}
