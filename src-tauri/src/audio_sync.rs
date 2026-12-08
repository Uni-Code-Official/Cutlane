use super::{error_tail, quiet_cmd, str_error, Ffmpeg};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

const SAMPLES_PER_SECOND: usize = 8_000;
const POINTS_PER_SECOND: usize = 100;
const BLOCK: usize = SAMPLES_PER_SECOND / POINTS_PER_SECOND;
const COARSE: usize = 4;
const MAX_SECONDS: f64 = 120.0;

#[derive(Deserialize)]
pub struct AudioSyncSource {
    path: PathBuf,
    start: f64,
    duration: f64,
}

#[derive(Serialize)]
pub struct AudioAlignment {
    pub offset: f64,
    pub correlation: f64,
    pub overlap: f64,
}

fn envelope(tools: &Ffmpeg, source: AudioSyncSource) -> Result<Vec<f64>, String> {
    if !source.start.is_finite()
        || source.start < 0.0
        || !source.duration.is_finite()
        || source.duration < 2.0
    {
        return Err("Each clip needs at least two seconds of source audio.".into());
    }
    let audio = quiet_cmd(&tools.ffmpeg)
        .args([
            "-nostdin",
            "-v",
            "error",
            "-threads",
            "1",
            "-ss",
            &format!("{:.6}", source.start),
            "-i",
        ])
        .arg(source.path)
        .args([
            "-map",
            "0:a:0",
            "-vn",
            "-t",
            &format!("{:.6}", source.duration.min(MAX_SECONDS)),
            "-af",
            "highpass=f=120,lowpass=f=3500",
            "-ar",
            "8000",
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            "-f",
            "s16le",
            "pipe:1",
        ])
        .output()
        .map_err(str_error)?;
    if !audio.status.success() {
        return Err(error_tail(&audio.stderr));
    }
    let energy = audio
        .stdout
        .chunks_exact(BLOCK * 2)
        .map(|block| {
            let sum = block
                .chunks_exact(2)
                .map(|pair| {
                    let sample = i16::from_le_bytes([pair[0], pair[1]]) as f64 / 32768.0;
                    sample * sample
                })
                .sum::<f64>();
            (0.000001 + sum / BLOCK as f64).ln()
        })
        .collect::<Vec<_>>();
    // Remove slow level changes so both recordings can have different gain and room noise.
    Ok(energy
        .iter()
        .enumerate()
        .map(|(i, level)| {
            let neighbors = &energy[i.saturating_sub(14)..(i + 15).min(energy.len())];
            level - neighbors.iter().sum::<f64>() / neighbors.len() as f64
        })
        .collect())
}

fn correlation(a: &[f64], b: &[f64], lag: isize, minimum: usize) -> Option<(f64, usize)> {
    let left = lag.max(0) as usize;
    let right = (-lag).max(0) as usize;
    let len = a
        .len()
        .saturating_sub(left)
        .min(b.len().saturating_sub(right));
    if len < minimum {
        return None;
    }
    let (mut x, mut y, mut xx, mut yy, mut xy) = (0.0, 0.0, 0.0, 0.0, 0.0);
    for (&u, &v) in a[left..left + len].iter().zip(&b[right..right + len]) {
        x += u;
        y += v;
        xx += u * u;
        yy += v * v;
        xy += u * v;
    }
    let n = len as f64;
    let variance = (xx - x * x / n) * (yy - y * y / n);
    (variance > n * n * 0.000001).then(|| ((xy - x * y / n) / variance.sqrt(), len))
}

fn align(a: &[f64], b: &[f64]) -> Result<AudioAlignment, String> {
    let minimum = (a.len().min(b.len()) / 8).max(2 * POINTS_PER_SECOND);
    let coarse = |data: &[f64]| {
        data.chunks_exact(COARSE)
            .map(|chunk| chunk.iter().sum::<f64>() / COARSE as f64)
            .collect::<Vec<_>>()
    };
    let (coarse_a, coarse_b) = (coarse(a), coarse(b));
    let min_coarse = (minimum / COARSE).max(1);
    let score = |r: f64, count: usize| {
        r * (0.75 + 0.25 * (count as f64 / a.len().min(b.len()) as f64).sqrt())
    };
    let mut candidates = (-(coarse_b.len() as isize)..coarse_a.len() as isize)
        .filter_map(|lag| {
            correlation(&coarse_a, &coarse_b, lag, min_coarse)
                .map(|(r, n)| (lag * COARSE as isize, score(r, n * COARSE)))
        })
        .collect::<Vec<_>>();
    candidates.sort_unstable_by(|a, b| b.1.total_cmp(&a.1));
    let mut peaks: Vec<(isize, f64, usize)> = Vec::with_capacity(12);
    for (lag, _) in candidates {
        if peaks.len() >= 12 {
            break;
        }
        if peaks
            .iter()
            .any(|(previous, _, _)| (lag - previous).abs() < 30)
        {
            continue;
        }
        let margin = 2 * COARSE as isize;
        let best = (lag - margin..=lag + margin)
            .filter_map(|sample| correlation(a, b, sample, minimum).map(|(r, n)| (sample, r, n)))
            .max_by(|a, b| score(a.1, a.2).total_cmp(&score(b.1, b.2)));
        if let Some(match_point) = best {
            peaks.push(match_point);
        }
    }
    peaks.sort_unstable_by(|a, b| score(b.1, b.2).total_cmp(&score(a.1, a.2)));
    let Some(&(lag, r, n)) = peaks.first().filter(|(_, r, _)| *r >= 0.42) else {
        return Err("No reliable match. Choose excerpts with clear, overlapping audio.".into());
    };
    if peaks
        .iter()
        .skip(1)
        .any(|&(_, other, size)| score(other, size) > score(r, n) * 0.95)
    {
        return Err(
            "Several offsets matched. Choose excerpts with more distinctive overlapping audio."
                .into(),
        );
    }
    Ok(AudioAlignment {
        offset: lag as f64 / POINTS_PER_SECOND as f64,
        correlation: r.clamp(0.0, 1.0),
        overlap: n as f64 / POINTS_PER_SECOND as f64,
    })
}

pub fn sync_audio(
    tools: &Ffmpeg,
    reference: AudioSyncSource,
    take: AudioSyncSource,
) -> Result<AudioAlignment, String> {
    align(&envelope(tools, reference)?, &envelope(tools, take)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn aligns_separate_recordings_and_rejects_silence() {
        let mut rng = 41_u32;
        let source: Vec<f64> = (0..1450)
            .map(|i| {
                if i % 10 == 0 {
                    rng = rng.wrapping_mul(1664525).wrapping_add(1013904223);
                }
                (rng >> 24) as f64 / 128.0 - 1.0
            })
            .collect();
        let take: Vec<f64> = source[237..1190]
            .iter()
            .map(|value| 0.6 * value + 0.2)
            .collect();
        let forward = align(&source, &take).unwrap();
        let backward = align(&take, &source).unwrap();
        assert_eq!(forward.offset, 2.37);
        assert_eq!(backward.offset, -2.37);
        assert!(forward.correlation > 0.99);
        assert!(align(&source, &vec![0.0; 700]).is_err());
    }
}
