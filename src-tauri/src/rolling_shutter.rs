use super::{error_tail, quiet_cmd, str_error, Asset, Ffmpeg, Result};
use std::{fs, io::Read, path::Path};

const WIDTH: usize = 128;
const HEIGHT: usize = 72;
const FPS: f64 = 20.0;
const TOP: usize = 15;
const BOTTOM: usize = 57;

type Frame = [u8; WIDTH * HEIGHT];

fn match_band(previous: &Frame, current: &Frame, row: usize, radius: isize) -> Option<f64> {
    let mut votes = Vec::with_capacity(3);
    for column in [29usize, 64, 99] {
        let difference = |dx: isize, dy: isize| {
            let mut error = 0u32;
            for y in (row - 6..row + 6).step_by(2) {
                for x in (column - 14..column + 14).step_by(2) {
                    let old = (y.wrapping_add_signed(dy)) * WIDTH + x.wrapping_add_signed(dx);
                    error += u32::from(previous[old].abs_diff(current[y * WIDTH + x]));
                }
            }
            error
        };
        let mut mean = 0.0;
        let mut squares = 0.0;
        for y in (row - 6..row + 6).step_by(2) {
            for x in (column - 14..column + 14).step_by(2) {
                let brightness = f64::from(current[y * WIDTH + x]);
                mean += brightness;
                squares += brightness * brightness;
            }
        }
        let samples = 84.0;
        if squares / samples - (mean / samples).powi(2) < 144.0 {
            continue;
        }
        let mut best = (u32::MAX, 0, 0);
        let mut matches = Vec::with_capacity((radius as usize * 2 + 1) * 9);
        for dy in -4..=4 {
            for dx in -radius..=radius {
                let score = difference(dx, dy);
                matches.push((score, dx, dy));
                if score < best.0 {
                    best = (score, dx, dy);
                }
            }
        }
        let (error, dx, dy) = best;
        if dx.abs() == radius || error as f64 / samples > 23.0 {
            continue;
        }
        let alternate = matches
            .iter()
            .filter(|(_, x, y)| (dx - x).abs() > 1 || (dy - y).abs() > 1)
            .map(|(score, _, _)| *score)
            .min()
            .unwrap_or(error);
        if alternate.saturating_sub(error) < 100 {
            continue;
        }
        let left = f64::from(difference(dx - 1, dy));
        let middle = f64::from(error);
        let right = f64::from(difference(dx + 1, dy));
        let offset =
            (0.5 * (left - right) / (left + right - 2.0 * middle).max(1.0)).clamp(-0.5, 0.5);
        votes.push(dx as f64 + offset);
    }
    votes.sort_by(f64::total_cmp);
    if votes.len() < 2 {
        return None;
    }
    if votes.len() == 3 {
        let median = votes[1];
        return (median - votes[0] < 1.2 || votes[2] - median < 1.2).then_some(median);
    }
    (votes[1] - votes[0] < 1.2).then_some((votes[0] + votes[1]) * 0.5)
}

fn measured_delta(previous: &Frame, current: &Frame, radius: isize) -> Option<f64> {
    let top = match_band(previous, current, TOP, radius)?;
    let bottom = match_band(previous, current, BOTTOM, radius)?;
    Some((bottom - top) / (BOTTOM - TOP) as f64)
}

fn correction_samples(input: &mut impl Read, radius: isize, aspect: f64) -> Result<Vec<f64>> {
    let mut old = [0; WIDTH * HEIGHT];
    let mut next = [0; WIDTH * HEIGHT];
    if input.read(&mut old[..1]).map_err(str_error)? == 0 {
        return Ok(vec![]);
    }
    input.read_exact(&mut old[1..]).map_err(str_error)?;
    let mut corrections = vec![0.0];
    let mut estimated = 0.0;
    while input.read(&mut next[..1]).map_err(str_error)? != 0 {
        input.read_exact(&mut next[1..]).map_err(str_error)?;
        estimated = match measured_delta(&old, &next, radius) {
            // FFmpeg's shear samples the source at x + shx*y. Cancel the measured motion.
            Some(delta) => (estimated * 0.83 - delta * aspect).clamp(-0.18, 0.18),
            None => estimated * 0.6,
        };
        corrections.push(estimated);
        std::mem::swap(&mut old, &mut next);
    }
    Ok(corrections)
}

pub fn estimate(
    tools: &Ffmpeg,
    asset: &Asset,
    start: f64,
    seconds: f64,
    radius: u8,
    folder: &Path,
) -> Result<Vec<f64>> {
    let sample = folder.join("rolling-frames.gray");
    let output = quiet_cmd(&tools.ffmpeg)
        .args([
            "-nostdin",
            "-y",
            "-v",
            "error",
            "-threads",
            "2",
            "-ss",
            &format!("{start:.6}"),
            "-i",
        ])
        .arg(&asset.path)
        .args([
            "-t",
            &format!("{seconds:.6}"),
            "-an",
            "-sn",
            "-map",
            "0:v:0",
            "-filter_threads",
            "1",
            "-vf",
            &format!("fps={FPS},scale={WIDTH}:{HEIGHT}:flags=area"),
            "-pix_fmt",
            "gray",
            "-c:v",
            "rawvideo",
            "-threads",
            "1",
            "-f",
            "rawvideo",
        ])
        .arg(&sample)
        .output()
        .map_err(str_error)?;
    if !output.status.success() {
        return Err(error_tail(&output.stderr));
    }
    let file = fs::File::open(sample).map_err(str_error)?;
    let aspect =
        (f64::from(asset.width) / f64::from(asset.height.max(1))) * HEIGHT as f64 / WIDTH as f64;
    correction_samples(
        &mut std::io::BufReader::new(file),
        isize::from(radius / 4 + 2),
        aspect,
    )
}

pub fn write_commands(corrections: &[f64], manual: f64, folder: &Path) -> Result<()> {
    let commands = corrections
        .iter()
        .enumerate()
        .map(|(index, correction)| {
            let seconds = index as f64 / FPS;
            format!(
                "{seconds:.6} shear shx {:.8};\n",
                (correction + manual).clamp(-0.4, 0.4)
            )
        })
        .collect::<String>();
    fs::write(folder.join("rolling-commands.txt"), commands).map_err(str_error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_row_dependent_motion_and_rejects_blank_frames() {
        let mut texture = [0; WIDTH * HEIGHT];
        let mut noise = 7u32;
        for pixel in &mut texture {
            noise = noise.wrapping_mul(1664525).wrapping_add(1013904223);
            *pixel = (noise >> 24) as u8;
        }
        let mut skewed = texture;
        for y in 0..HEIGHT {
            let delta = if y < HEIGHT / 2 { 2 } else { -2 };
            for x in 12..WIDTH - 12 {
                skewed[y * WIDTH + x] = texture[y * WIDTH + x.wrapping_add_signed(delta)];
            }
        }
        let delta = measured_delta(&texture, &skewed, 6).unwrap();
        assert!((delta + 4.0 / 42.0).abs() < 0.01);
        let frames = [texture.as_slice(), skewed.as_slice()].concat();
        let correction = correction_samples(&mut frames.as_slice(), 6, 1.0).unwrap();
        assert_eq!(correction.len(), 2);
        assert!((correction[1] + delta).abs() < 1e-6);
        assert!(measured_delta(&[0; WIDTH * HEIGHT], &[255; WIDTH * HEIGHT], 6).is_none());
    }
}
