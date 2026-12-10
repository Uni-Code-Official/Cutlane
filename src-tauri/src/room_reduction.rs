use super::{audio_analysis::fft, error_tail, quiet_cmd, str_error, Asset, Ffmpeg, Result};
use std::f32::consts::TAU;
use std::io::{self, BufReader, BufWriter, Read, Seek, SeekFrom, Write};
use std::path::Path;

const RATE: usize = 48_000;
const WINDOW: usize = 1024;
const HOP: usize = WINDOW / 2;
const BINS: usize = HOP + 1;
const PREDICTION_GAP: usize = 5;

fn read_hop(input: &mut impl Read, raw: &mut [u8]) -> io::Result<()> {
    let mut size = 0;
    while size < raw.len() {
        let read = input.read(&mut raw[size..])?;
        if read == 0 { break; }
        size += read;
    }
    raw[size..].fill(0);
    Ok(())
}

fn wav_header(sink: &mut impl Write, channels: u16, bytes: u32) -> io::Result<()> {
    let alignment = channels * 2;
    sink.write_all(b"RIFF")?;
    sink.write_all(&(36 + bytes).to_le_bytes())?;
    sink.write_all(b"WAVEfmt \x10\x00\x00\x00\x01\x00")?;
    sink.write_all(&channels.to_le_bytes())?;
    sink.write_all(&(RATE as u32).to_le_bytes())?;
    sink.write_all(&(RATE as u32 * u32::from(alignment)).to_le_bytes())?;
    sink.write_all(&alignment.to_le_bytes())?;
    sink.write_all(b"\x10\x00data")?;
    sink.write_all(&bytes.to_le_bytes())
}

fn filter_pcm(mut source: impl Read, mut sink: impl Write, channels: usize, frames: usize, strength: f32, rt60: f32) -> io::Result<()> {
    let window: [f32; WINDOW] = std::array::from_fn(|i| (0.5 - 0.5 * (TAU * i as f32 / WINDOW as f32).cos()).sqrt());
    let phase: [(f32, f32); HOP] = std::array::from_fn(|i| {
        let (s, c) = (-TAU * i as f32 / WINDOW as f32).sin_cos();
        (c, s)
    });
    let decay = 10.0_f32.powf(-6.0 * HOP as f32 / (RATE as f32 * rt60));
    let mut raw = vec![0_u8; HOP * channels * 4];
    let mut pcm = vec![0_u8; HOP * channels * 2];
    let mut samples = [[0_f32; WINDOW]; 2];
    let mut overlap = [[0_f32; HOP]; 2];
    let mut previous = [[0_f32; BINS]; PREDICTION_GAP];
    let mut tail = [0_f32; BINS];
    let mut prior_gain = [1_f32; BINS];
    for block in 0..=frames.div_ceil(HOP) {
        read_hop(&mut source, &mut raw)?;
        let mut real = [[0_f32; WINDOW]; 2];
        let mut imag = [[0_f32; WINDOW]; 2];
        for ch in 0..channels {
            samples[ch].copy_within(HOP.., 0);
            for frame in 0..HOP {
                let at = (frame * channels + ch) * 4;
                let value = f32::from_le_bytes(raw[at..at + 4].try_into().unwrap());
                samples[ch][HOP + frame] = if value.is_finite() { value } else { 0.0 };
            }
            for (i, weight) in window.iter().enumerate() { real[ch][i] = samples[ch][i] * weight; }
            fft(&mut real[ch], &mut imag[ch], &phase, false);
        }
        // Estimate late energy from earlier frames, using the same gain on both channels.
        let past = &mut previous[block % PREDICTION_GAP];
        for bin in 0..BINS {
            let power = (0..channels).map(|ch| real[ch][bin].powi(2) + imag[ch][bin].powi(2)).sum::<f32>();
            tail[bin] = (tail[bin] * decay).max(past[bin]);
            let gain = (1.0 - 0.30 * tail[bin] / power.max(1e-12)).clamp(0.04, 1.0).sqrt();
            let gain = 1.0 - strength * (1.0 - gain);
            let gain = (gain * 0.8 + prior_gain[bin] * 0.2).max(gain);
            prior_gain[bin] = gain;
            past[bin] = power;
            for ch in 0..channels {
                real[ch][bin] *= gain;
                imag[ch][bin] *= gain;
                if bin > 0 && bin < HOP {
                    real[ch][WINDOW - bin] *= gain;
                    imag[ch][WINDOW - bin] *= gain;
                }
            }
        }
        for ch in 0..channels {
            fft(&mut real[ch], &mut imag[ch], &phase, true);
            for i in 0..HOP {
                let value = overlap[ch][i] + real[ch][i] * window[i] / WINDOW as f32;
                overlap[ch][i] = real[ch][HOP + i] * window[HOP + i] / WINDOW as f32;
                let encoded = (value * 32768.0).round().clamp(-32768.0, 32767.0) as i16;
                let at = (i * channels + ch) * 2;
                pcm[at..at + 2].copy_from_slice(&encoded.to_le_bytes());
            }
        }
        if block > 0 {
            let length = (frames - (block - 1) * HOP).min(HOP);
            sink.write_all(&pcm[..length * channels * 2])?;
        }
    }
    sink.flush()
}

pub fn reduce_room(tools: &Ffmpeg, asset: &Asset, start: f64, seconds: f64, strength: u8,
    rt60_ms: u16, destination: &Path, cache: &Path) -> Result<Asset> {
    if !asset.audio || !(0.05..=1800.0).contains(&seconds) || !start.is_finite() || start < 0.0
        || !asset.duration.is_finite() || start + seconds > asset.duration + 0.05
        || !(1..=100).contains(&strength) || !(200..=1400).contains(&rt60_ms) {
        return Err("Choose an audio range up to 30 minutes and a valid room reduction setting.".into());
    }
    let channels = if asset.channels == Some(1) { 1 } else { 2 };
    let mut raw = tempfile::NamedTempFile::new_in(cache).map_err(str_error)?;
    let decoded = quiet_cmd(&tools.ffmpeg).args(["-nostdin", "-y", "-v", "error", "-ss", &format!("{start:.6}"), "-i"])
        .arg(&asset.path).args(["-t", &format!("{seconds:.6}"), "-map", "0:a:0", "-vn", "-ar", "48000",
            "-ac", &channels.to_string(), "-f", "f32le"]).arg(raw.path()).output().map_err(str_error)?;
    if !decoded.status.success() { return Err(error_tail(&decoded.stderr)); }
    let frames = raw.as_file().metadata().map_err(str_error)?.len() as usize / (4 * channels);
    if frames < HOP { return Err("This range contains too little audio.".into()); }
    raw.as_file_mut().seek(SeekFrom::Start(0)).map_err(str_error)?;
    let mut wave = tempfile::NamedTempFile::new_in(destination.parent().ok_or("Missing audio directory.")?).map_err(str_error)?;
    let mut writer = BufWriter::new(wave.as_file_mut());
    wav_header(&mut writer, channels as u16, (frames * channels * 2) as u32).map_err(str_error)?;
    filter_pcm(BufReader::new(raw.as_file_mut()), writer, channels, frames,
        f32::from(strength) / 100.0, f32::from(rt60_ms) / 1000.0).map_err(str_error)?;
    wave.persist_noclobber(destination).map_err(str_error)?;
    match tools.probe(destination, uuid::Uuid::new_v4().to_string(), cache) {
        Ok(mut result) => { result.name = format!("{} · Room reduced", asset.name); Ok(result) }
        Err(error) => { let _ = std::fs::remove_file(destination); Err(error) }
    }
}
