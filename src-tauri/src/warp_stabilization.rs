use super::{error_tail, input_color, quiet_cmd, str_error, Asset, Ffmpeg, Result};
use std::{
    fs::File,
    io::{BufReader, BufWriter, Read, Write},
    path::Path,
    process::{Child, Command, Stdio},
};

const THUMB_WIDTH: usize = 128;
const THUMB_HEIGHT: usize = 72;
const GRID_X: usize = 4;
const GRID_Y: usize = 3;
const CELLS: usize = GRID_X * GRID_Y;
const X_CENTERS: [usize; GRID_X] = [19, 49, 79, 109];
const Y_CENTERS: [usize; GRID_Y] = [16, 36, 56];

type Point = [f32; 2];
type Mesh = [Point; CELLS];
type Thumbnail = [u8; THUMB_WIDTH * THUMB_HEIGHT];

pub struct Settings {
    pub search: u8,
    pub crop: u8,
    pub zoom: bool,
    pub smoothing: f64,
    pub auto_skew: bool,
    pub manual_skew: f64,
}

struct Process(Child);
impl Drop for Process {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn frame(stream: &mut impl Read, buffer: &mut [u8]) -> Result<bool> {
    if stream.read(&mut buffer[..1]).map_err(str_error)? == 0 {
        return Ok(false);
    }
    stream.read_exact(&mut buffer[1..]).map_err(str_error)?;
    Ok(true)
}

fn local_motion(
    before: &Thumbnail,
    after: &Thumbnail,
    x: usize,
    y: usize,
    radius: isize,
) -> Option<Point> {
    let score = |dx: isize, dy: isize| {
        let mut sum = 0;
        for row in (y - 6..y + 7).step_by(2) {
            for col in (x - 8..x + 9).step_by(2) {
                let old = row.wrapping_add_signed(dy) * THUMB_WIDTH + col.wrapping_add_signed(dx);
                sum += u32::from(before[old].abs_diff(after[row * THUMB_WIDTH + col]));
            }
        }
        sum
    };
    let mut low = 255;
    let mut high = 0;
    for row in (y - 6..y + 7).step_by(2) {
        for col in (x - 8..x + 9).step_by(2) {
            let value = after[row * THUMB_WIDTH + col];
            low = low.min(value);
            high = high.max(value);
        }
    }
    if high - low < 32 {
        return None;
    }
    let mut best = (u32::MAX, 0, 0);
    let mut scores = Vec::with_capacity(((radius * 2 + 1).pow(2)) as usize);
    for dy in -radius..=radius {
        for dx in -radius..=radius {
            let current = (score(dx, dy), dx, dy);
            if current.0 < best.0 {
                best = current;
            }
            scores.push(current);
        }
    }
    let (value, dx, dy) = best;
    if value > 63 * 22 || dx.abs() == radius || dy.abs() == radius {
        return None;
    }
    let alternate = scores
        .iter()
        .filter(|(_, x, y)| (dx - x).abs() > 1 || (dy - y).abs() > 1)
        .map(|(score, _, _)| *score)
        .min()?;
    if alternate.saturating_sub(value) < 110 {
        return None;
    }
    // Match offsets point backward into the previous frame. The camera path points forward.
    Some([-(dx as f32), -(dy as f32)])
}

fn median(values: &mut [f32]) -> f32 {
    values.sort_unstable_by(f32::total_cmp);
    let half = values.len() / 2;
    (values[half] + values[(values.len() - 1) / 2]) * 0.5
}

fn frame_motion(before: &Thumbnail, after: &Thumbnail, radius: isize) -> Option<Mesh> {
    let matches: [Option<Point>; CELLS] = std::array::from_fn(|index| {
        local_motion(
            before,
            after,
            X_CENTERS[index % GRID_X],
            Y_CENTERS[index / GRID_X],
            radius,
        )
    });
    if matches.iter().flatten().count() < 4 {
        return None;
    }
    let mut xs: Vec<_> = matches.iter().flatten().map(|p| p[0]).collect();
    let mut ys: Vec<_> = matches.iter().flatten().map(|p| p[1]).collect();
    let center = [median(&mut xs), median(&mut ys)];
    Some(matches.map(|point| {
        point.map_or(center, |point| {
            // Let parallax and camera roll differ across the grid while suppressing foreground outliers.
            [
                center[0] + (point[0] - center[0]).clamp(-3.0, 3.0) * 0.72,
                center[1] + (point[1] - center[1]).clamp(-3.0, 3.0) * 0.72,
            ]
        })
    }))
}

fn smooth_path(segment: &[Mesh], radius: usize, output: &mut Vec<Mesh>) {
    if segment.is_empty() {
        return;
    }
    let mut sum = [[0.0; 2]; CELLS];
    let (mut left, mut right) = (0, 0);
    for (index, current) in segment.iter().enumerate() {
        let begin = index.saturating_sub(radius);
        let end = (index + radius + 1).min(segment.len());
        while right < end {
            for (total, point) in sum.iter_mut().zip(segment[right]) {
                total[0] += point[0];
                total[1] += point[1];
            }
            right += 1;
        }
        while left < begin {
            for (total, point) in sum.iter_mut().zip(segment[left]) {
                total[0] -= point[0];
                total[1] -= point[1];
            }
            left += 1;
        }
        let count = (right - left) as f32;
        output.push(std::array::from_fn(|i| {
            [
                (current[i][0] - sum[i][0] / count).clamp(-13.0, 13.0) / THUMB_WIDTH as f32,
                (current[i][1] - sum[i][1] / count).clamp(-8.0, 8.0) / THUMB_HEIGHT as f32,
            ]
        }));
    }
}

fn analyze(stream: &mut impl Read, search: u8, smooth_frames: usize) -> Result<Vec<Mesh>> {
    let mut old = [0; THUMB_WIDTH * THUMB_HEIGHT];
    let mut next = old;
    if !frame(stream, &mut old)? {
        return Err("No picture frames were found in the selected range.".into());
    }
    let radius = match search {
        8 => 4,
        16 => 6,
        _ => 9,
    };
    let mut segment = vec![[[0.0; 2]; CELLS]];
    let mut corrections = Vec::new();
    while frame(stream, &mut next)? {
        if let Some(motion) = frame_motion(&old, &next, radius) {
            let last = segment.last().expect("segment begins at zero");
            segment.push(std::array::from_fn(|i| {
                [last[i][0] + motion[i][0], last[i][1] + motion[i][1]]
            }));
        } else {
            smooth_path(&segment, smooth_frames, &mut corrections);
            segment.clear();
            segment.push([[0.0; 2]; CELLS]);
        }
        std::mem::swap(&mut old, &mut next);
    }
    smooth_path(&segment, smooth_frames, &mut corrections);
    Ok(corrections)
}

fn grid_axis(
    pixels: usize,
    zoom: f32,
    centers: &[usize],
    analysis_size: usize,
) -> Vec<(f32, usize, f32)> {
    let first = centers[0] as f32 / analysis_size as f32;
    let spacing = (centers[1] - centers[0]) as f32 / analysis_size as f32;
    (0..pixels)
        .map(|index| {
            let normalized = (index as f32 + 0.5) / pixels as f32;
            let sample = 0.5 + (normalized - 0.5) * zoom;
            let grid = ((sample - first) / spacing).clamp(0.0, (centers.len() - 1) as f32);
            let cell = (grid as usize).min(centers.len() - 2);
            (sample, cell, grid - cell as f32)
        })
        .collect()
}

fn lerp(a: f32, b: f32, fraction: f32) -> f32 {
    a + fraction * (b - a)
}

struct WarpPlane {
    input_width: usize,
    input_height: usize,
    x: Vec<(f32, usize, f32)>,
    y: Vec<(f32, usize, f32)>,
}

impl WarpPlane {
    fn new(
        width: usize,
        height: usize,
        output_width: usize,
        output_height: usize,
        zoom: f32,
    ) -> Self {
        Self {
            input_width: width,
            input_height: height,
            x: grid_axis(output_width, zoom, &X_CENTERS, THUMB_WIDTH),
            y: grid_axis(output_height, zoom, &Y_CENTERS, THUMB_HEIGHT),
        }
    }

    fn paint(&self, source: &[u8], output: &mut [u8], mesh: &Mesh, skew: f32) {
        let width = self.input_width;
        let height = self.input_height;
        for (row, &(sample_y, grid_y, wy)) in output.chunks_exact_mut(self.x.len()).zip(&self.y) {
            let mesh_row: [Point; GRID_X] = std::array::from_fn(|i| {
                let a = mesh[grid_y * GRID_X + i];
                let b = mesh[(grid_y + 1) * GRID_X + i];
                [lerp(a[0], b[0], wy), lerp(a[1], b[1], wy)]
            });
            let skew = skew * (sample_y - 0.5) * height as f32 / width as f32;
            for (pixel, &(sample_x, grid_x, wx)) in row.iter_mut().zip(&self.x) {
                let a = mesh_row[grid_x];
                let b = mesh_row[grid_x + 1];
                let x = mirror(
                    (sample_x + lerp(a[0], b[0], wx) + skew) * width as f32 - 0.5,
                    width,
                );
                let y = mirror(
                    (sample_y + lerp(a[1], b[1], wx)) * height as f32 - 0.5,
                    height,
                );
                let left = x as usize;
                let top = y as usize;
                let right = (left + 1).min(width - 1);
                let bottom = (top + 1).min(height - 1);
                let dx = x - left as f32;
                let dy = y - top as f32;
                let upper = lerp(
                    source[top * width + left] as f32,
                    source[top * width + right] as f32,
                    dx,
                );
                let lower = lerp(
                    source[bottom * width + left] as f32,
                    source[bottom * width + right] as f32,
                    dx,
                );
                *pixel = lerp(upper, lower, dy).round() as u8;
            }
        }
    }
}

fn mirror(value: f32, length: usize) -> f32 {
    let last = (length - 1) as f32;
    if value < 0.0 {
        (-value).min(last)
    } else if value > last {
        (2.0 * last - value).max(0.0)
    } else {
        value
    }
}

fn start_decoder(
    tools: &Ffmpeg,
    asset: &Asset,
    start: f64,
    seconds: f64,
    filter: &str,
    pixel_format: &str,
    errors: File,
) -> Result<Process> {
    quiet_cmd(&tools.ffmpeg)
        .args([
            "-nostdin",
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
            "0:V:0",
            "-filter_threads",
            "1",
            "-vf",
            filter,
            "-pix_fmt",
            pixel_format,
            "-c:v",
            "rawvideo",
            "-threads",
            "1",
            "-f",
            "rawvideo",
            "pipe:1",
        ])
        .stdout(Stdio::piped())
        .stderr(errors)
        .spawn()
        .map(Process)
        .map_err(str_error)
}

fn finished(process: &mut Process, log: &Path, description: &str) -> Result<()> {
    if process.0.wait().map_err(str_error)?.success() {
        return Ok(());
    }
    let detail = std::fs::read(log).map_or(String::new(), |bytes| error_tail(&bytes));
    Err(if detail.is_empty() {
        description.to_owned()
    } else {
        detail
    })
}

pub fn export(
    tools: &Ffmpeg,
    asset: &Asset,
    start: f64,
    seconds: f64,
    settings: Settings,
    destination: &Path,
    cache: &Path,
) -> Result<()> {
    if !(0.1..=2.0).contains(&settings.smoothing) {
        return Err("Choose a smoothing window from 0.1 to 2 seconds.".into());
    }
    let directory = tempfile::tempdir_in(cache).map_err(str_error)?;
    let decoder_log = directory.path().join("decode.log");
    let encoder_log = directory.path().join("encode.log");
    let fps = asset
        .fps
        .filter(|v| v.is_finite())
        .unwrap_or(30.0)
        .clamp(10.0, 60.0);
    if seconds * fps > 500_000.0 {
        return Err("Split this source into smaller ranges for motion analysis.".into());
    }
    let thumbs = format!("fps={fps:.8},scale={THUMB_WIDTH}:{THUMB_HEIGHT}:flags=area");
    let mut analysis = start_decoder(
        tools,
        asset,
        start,
        seconds,
        &thumbs,
        "gray",
        File::create(&decoder_log).map_err(str_error)?,
    )?;
    let mut thumbnails = BufReader::new(
        analysis
            .0
            .stdout
            .take()
            .ok_or("Could not read motion samples.")?,
    );
    let warps = analyze(
        &mut thumbnails,
        settings.search,
        (fps * settings.smoothing * 0.5).round() as usize,
    )?;
    finished(
        &mut analysis,
        &decoder_log,
        "Motion analysis could not read the source.",
    )?;
    let rolling = if settings.auto_skew {
        super::rolling_shutter::estimate(
            tools,
            asset,
            start,
            seconds,
            settings.search,
            directory.path(),
        )?
    } else {
        vec![]
    };

    let width = asset.width.div_ceil(2) as usize * 2;
    let height = asset.height.div_ceil(2) as usize * 2;
    if width < 16 || height < 16 || width > 8192 || height > 8192 {
        return Err(
            "Warp stabilization supports picture dimensions between 16 and 8,192 pixels.".into(),
        );
    }
    let keep = 1.0 - f32::from(settings.crop) / 100.0;
    let cropped = |extent: usize| ((extent as f32 * keep) as usize & !1).max(2);
    let (out_width, out_height) = if settings.zoom {
        (width, height)
    } else {
        (cropped(width), cropped(height))
    };
    let y_plane = WarpPlane::new(width, height, out_width, out_height, keep);
    let uv_plane = WarpPlane::new(width / 2, height / 2, out_width / 2, out_height / 2, keep);
    let (y_pixels, result_y) = (width * height, out_width * out_height);
    let mut decoded = vec![0; y_pixels * 3 / 2];
    let mut rendered = vec![0; result_y * 3 / 2];
    let mut color_filter =
        format!("fps={fps:.8},pad=ceil(iw/2)*2:ceil(ih/2)*2,scale={width}:{height}");
    if let Some(color) = asset
        .input_color
        .as_ref()
        .and_then(input_color::InputColor::rec709)
    {
        color_filter.push(',');
        color_filter.push_str(&color);
    }
    let mut input = start_decoder(
        tools,
        asset,
        start,
        seconds,
        &color_filter,
        "yuv420p",
        File::create(&decoder_log).map_err(str_error)?,
    )?;
    let temp = tempfile::Builder::new()
        .suffix(".mp4")
        .tempfile_in(destination.parent().ok_or("Choose an output folder.")?)
        .map_err(str_error)?
        .into_temp_path();
    let codec = tools
        .encoders()?
        .into_iter()
        .find(|codec| matches!(*codec, "libx264" | "libopenh264"))
        .ok_or("No software H.264 encoder is available.")?;
    let mut output = quiet_cmd(&tools.ffmpeg);
    output
        .args([
            "-nostdin",
            "-y",
            "-v",
            "error",
            "-f",
            "rawvideo",
            "-pixel_format",
            "yuv420p",
            "-video_size",
            &format!("{out_width}x{out_height}"),
            "-framerate",
            &format!("{fps:.8}"),
            "-i",
            "pipe:0",
            "-ss",
            &format!("{start:.6}"),
            "-i",
        ])
        .arg(&asset.path)
        .args([
            "-t",
            &format!("{seconds:.6}"),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0?",
            "-c:v",
            codec,
            "-threads",
            "2",
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            "-movflags",
            "+faststart",
        ]);
    if codec == "libx264" {
        output.args(["-preset", "veryfast", "-crf", "17"]);
    } else {
        output.args(["-b:v", "12000k"]);
    }
    if color_filter.contains("zscale=") {
        input_color::tag_rec709(&mut output, codec, true);
    }
    let mut encoded = launch_encoder(output, &temp, &encoder_log)?;
    let mut incoming = BufReader::new(
        input
            .0
            .stdout
            .take()
            .ok_or("Could not read video frames.")?,
    );
    let mut outgoing = BufWriter::new(
        encoded
            .0
            .stdin
            .take()
            .ok_or("Could not start the video encoder.")?,
    );
    let manual = settings.manual_skew.clamp(-15.0, 15.0).to_radians().tan();
    let mut index = 0usize;
    while frame(&mut incoming, &mut decoded)? {
        let mesh = &warps[index.min(warps.len() - 1)];
        let skew = (manual
            + rolling
                .get((index as f64 * 20.0 / fps).round() as usize)
                .copied()
                .unwrap_or(0.0))
        .clamp(-0.4, 0.4) as f32;
        y_plane.paint(&decoded[..y_pixels], &mut rendered[..result_y], mesh, skew);
        for channel in 0..2 {
            let src = y_pixels + channel * y_pixels / 4;
            let dst = result_y + channel * result_y / 4;
            uv_plane.paint(
                &decoded[src..src + y_pixels / 4],
                &mut rendered[dst..dst + result_y / 4],
                mesh,
                skew,
            );
        }
        outgoing.write_all(&rendered).map_err(str_error)?;
        index += 1;
    }
    outgoing.flush().map_err(str_error)?;
    drop(outgoing);
    finished(
        &mut input,
        &decoder_log,
        "The source video could not be decoded.",
    )?;
    finished(
        &mut encoded,
        &encoder_log,
        "The stabilized video could not be encoded.",
    )?;
    if index == 0 || std::fs::metadata(&temp).map_err(str_error)?.len() == 0 {
        return Err("The stabilization range produced no video.".into());
    }
    temp.persist(destination).map_err(str_error)
}

fn launch_encoder(mut command: Command, output: &Path, log: &Path) -> Result<Process> {
    command
        .arg(output)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(File::create(log).map_err(str_error)?)
        .spawn()
        .map(Process)
        .map_err(str_error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn smooths_local_motion_without_shifting_a_still_region() {
        let mut path = [[[0.0; 2]; CELLS]; 3];
        path[1][0] = [3.0, -1.5];
        path[1][GRID_X + 1] = [2.0, 1.0];
        let mut corrections = Vec::new();
        smooth_path(&path, 1, &mut corrections);
        assert!((corrections[1][0][0] - 2.0 / THUMB_WIDTH as f32).abs() < 1e-6);
        assert!((corrections[1][0][1] + 1.0 / THUMB_HEIGHT as f32).abs() < 1e-6);
        assert_eq!(corrections[1][CELLS - 1], [0.0, 0.0]);
        let plane = WarpPlane::new(32, 24, 32, 24, 1.0);
        let mut source = vec![0; 32 * 24];
        let mut output = source.clone();
        source[12 * 32 + 10] = 255;
        let shift = [[2.0 / 32.0, 0.0]; CELLS];
        plane.paint(&source, &mut output, &shift, 0.0);
        assert_eq!(output[12 * 32 + 8], 255);
        assert_eq!(output[12 * 32 + 10], 0);
    }
}
