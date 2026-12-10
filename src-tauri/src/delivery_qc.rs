use super::{error_tail, quiet_cmd, str_error, Ffmpeg, Result};
use serde::Serialize;
use std::path::Path;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeliveryQc {
    black: Vec<[f64; 2]>,
    luma_min: Option<u8>,
    luma_max: Option<u8>,
    integrated_lufs: Option<f64>,
    true_peak_db: Option<f64>,
}

pub fn inspect(tools: &Ffmpeg, path: &Path) -> Result<DeliveryQc> {
    let output = quiet_cmd(&tools.ffmpeg)
        .args(["-nostdin", "-hide_banner", "-v", "info", "-threads", "2", "-i"]).arg(path)
        .args(["-filter_threads", "2", "-an", "-vf",
            "blackdetect=d=0.15:pix_th=0.1,fps=4,signalstats,metadata=mode=print:key=lavfi.signalstats.YMIN:file=-,metadata=mode=print:key=lavfi.signalstats.YMAX:file=-",
            "-f", "null", "-"]).output().map_err(str_error)?;
    if !output.status.success() { return Err(error_tail(&output.stderr)); }
    let numbers = String::from_utf8_lossy(&output.stdout);
    let luma = |key: &str| numbers.lines().filter_map(|line| line.trim().strip_prefix(key)?.parse::<u8>().ok()).collect::<Vec<_>>();
    let black = String::from_utf8_lossy(&output.stderr).lines().filter_map(|line| {
        let field = |key: &str| line.split_whitespace().find_map(|part| part.strip_prefix(key)?.parse::<f64>().ok());
        Some([field("black_start:")?, field("black_end:")?])
    }).collect();
    let audio = quiet_cmd(&tools.ffmpeg)
        .args(["-nostdin", "-hide_banner", "-v", "info", "-threads", "2", "-i"]).arg(path)
        .args(["-vn", "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"]).output().map_err(str_error)?;
    let log = String::from_utf8_lossy(&audio.stderr);
    let summary = log.rsplit_once("Summary:").map(|(_, value)| value).unwrap_or("");
    let level = |key| summary.lines().rev().find_map(|line| line.trim().strip_prefix(key)
        .and_then(|value| value.split_whitespace().next())
        .and_then(|value| value.parse::<f64>().ok()).filter(|value| value.is_finite()));
    Ok(DeliveryQc {
        black,
        luma_min: luma("lavfi.signalstats.YMIN=").into_iter().min(),
        luma_max: luma("lavfi.signalstats.YMAX=").into_iter().max(),
        integrated_lufs: level("I:"),
        true_peak_db: level("Peak:"),
    })
}
