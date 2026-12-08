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

enum AnalysisOutput { FilterLog, GrayFrames }

fn analyze(tools: &Ffmpeg, path: &Path, start: f64, seconds: f64, filter: &str, output: AnalysisOutput, stop: &AtomicBool) -> Result<Vec<u8>> {
    if stop.load(Ordering::Relaxed) { return Err("Canceled".into()); }
    let log = tempfile::NamedTempFile::new().map_err(str_error)?;
    let frames = match output {
        AnalysisOutput::FilterLog => None,
        AnalysisOutput::GrayFrames => Some(tempfile::NamedTempFile::new().map_err(str_error)?),
    };
    let (format, destination, stdout) = match &frames {
        Some(file) => ("rawvideo", "pipe:1", Stdio::from(file.reopen().map_err(str_error)?)),
        None => ("null", "-", Stdio::null()),
    };
    let mut child = quiet_cmd(&tools.ffmpeg)
        .args(["-nostdin", "-nostats", "-v", "info", "-threads", "2", "-filter_threads", "2", "-ss",
            &format!("{start:.6}"), "-t", &format!("{seconds:.6}"), "-protocol_whitelist", "file,pipe", "-i"])
        .arg(path)
        .args(["-map", "0:v:0", "-an", "-vf", filter, "-threads", "1", "-f", format, destination])
        .stdin(Stdio::null()).stdout(stdout).stderr(Stdio::from(log.reopen().map_err(str_error)?))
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
                if !status.success() {
                    let bytes = fs::read(log.path()).map_err(str_error)?;
                    return Err(error_tail(&bytes));
                }
                return fs::read(frames.as_ref().unwrap_or(&log).path()).map_err(str_error);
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
    let bytes = analyze(tools, path, start, seconds, &filter, AnalysisOutput::FilterLog, stop)?;
    let log = String::from_utf8_lossy(&bytes);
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

const SAMPLE_SIDE: usize = 320;

fn symmetric_border(frame: &[u8]) -> Option<SourceCrop> {
    // Require more than a few bright pixels to avoid counting isolated compression noise.
    let has_picture = |line: &mut dyn Iterator<Item = u8>| line.filter(|sample| *sample > 16).take(4).count() == 4;
    let rows = || (0..SAMPLE_SIDE).filter(|&y| {
        has_picture(&mut frame[y * SAMPLE_SIDE..(y + 1) * SAMPLE_SIDE].iter().copied())
    });
    let columns = || (0..SAMPLE_SIDE).filter(|&x| {
        has_picture(&mut frame.iter().skip(x).step_by(SAMPLE_SIDE).copied())
    });
    let top = rows().next()?;
    let bottom = SAMPLE_SIDE - 1 - rows().next_back()?;
    let left = columns().next()?;
    let right = SAMPLE_SIDE - 1 - columns().next_back()?;
    if top.abs_diff(bottom) > 5 || left.abs_diff(right) > 5 { return None; }
    Some(SourceCrop {
        horizontal: left.min(right) as f64 / SAMPLE_SIDE as f64,
        vertical: top.min(bottom) as f64 / SAMPLE_SIDE as f64,
    })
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
        let frames = analyze(tools, path, at, sample_seconds, "fps=8,scale=320:320,setsar=1,format=gray",
            AnalysisOutput::GrayFrames, stop)?;
        samples.extend(frames.chunks_exact(SAMPLE_SIDE * SAMPLE_SIDE).filter_map(symmetric_border));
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
