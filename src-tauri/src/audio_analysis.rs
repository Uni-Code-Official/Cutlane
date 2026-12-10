use serde::{Deserialize, Serialize};
use std::f32::consts::TAU;
use std::io::{BufReader, Read};

const SAMPLE_RATE: f64 = 8_000.0;
const SIZE: usize = 512;
const BANDS: [f32; 13] = [30., 62., 95., 135., 193., 278., 402., 580., 835., 1205., 1739., 2509., 4000.];
const HEX: &[u8; 16] = b"0123456789abcdef";

#[derive(Clone, Deserialize, Serialize)]
pub(crate) struct AudioSignal {
    step: f64,
    data: String,
}

pub(crate) fn fft<const N: usize>(r: &mut [f32; N], i: &mut [f32; N], phase: &[(f32, f32)], inverse: bool) {
    for k in 0..N {
        let reversed = k.reverse_bits() >> (usize::BITS - N.trailing_zeros());
        if reversed > k {
            r.swap(k, reversed);
            i.swap(k, reversed);
        }
    }
    let mut stage = 2;
    while stage <= N {
        for group in (0..N).step_by(stage) {
            for index in 0..stage / 2 {
                let left = group + index;
                let right = left + stage / 2;
                let (c, s) = phase[index * N / stage];
                let s = if inverse { -s } else { s };
                let x = c * r[right] - s * i[right];
                let y = s * r[right] + c * i[right];
                r[right] = r[left] - x;
                i[right] = i[left] - y;
                r[left] += x;
                i[left] += y;
            }
        }
        stage *= 2;
    }
}

fn spectrum(samples: &[f32; SIZE], window: &[f32; SIZE], phase: &[(f32, f32); SIZE / 2]) -> [f32; 12] {
    let mut r = std::array::from_fn(|k| samples[k] * window[k]);
    let mut i = [0.; SIZE];
    fft(&mut r, &mut i, phase, false);
    let mut bands = [0_f32; 12];
    let mut band = 0;
    for k in 2..SIZE / 2 {
        let hertz = k as f32 * SAMPLE_RATE as f32 / SIZE as f32;
        if band < 11 && hertz >= BANDS[band + 1] {
            band += 1;
        }
        bands[band] = bands[band].max((r[k] * r[k] + i[k] * i[k]).sqrt() * 4.0 / SIZE as f32);
    }
    bands
}

pub(crate) fn analyze(input: impl Read, duration: f64) -> (Vec<f32>, Vec<f64>, Option<AudioSignal>) {
    let mut reader = BufReader::new(input);
    let step = SIZE as f64 / SAMPLE_RATE;
    let skip = ((duration / step / 36_000.0).ceil() as usize).max(1);
    let window = std::array::from_fn(|k| 0.5 - 0.5 * (TAU * k as f32 / (SIZE - 1) as f32).cos());
    let phase = std::array::from_fn(|k| {
        let angle = -TAU * k as f32 / SIZE as f32;
        (angle.cos(), angle.sin())
    });
    let mut data = String::new();
    let put = |data: &mut String, value: u8| {
        data.push(HEX[(value >> 4) as usize] as char);
        data.push(HEX[(value & 15) as usize] as char);
    };
    let encode = |value: f32| (255. * ((1. + 17. * value).ln() / 18.0_f32.ln()).clamp(0., 1.)).round() as u8;
    let mut peaks = vec![0_f32; 256];
    let mut beats = Vec::new();
    let (mut quiet, mut last_energy, mut last_beat) = (0.0, 0.0, -1.0);
    let mut bytes = [0_u8; SIZE * 2];
    for block in 0..(14_400.0 / step) as usize {
        let mut length = 0;
        bytes.fill(0);
        while length < bytes.len() {
            match reader.read(&mut bytes[length..]) {
                Ok(0) | Err(_) => break,
                Ok(read) => length += read,
            }
        }
        if length < 2 { break; }
        let signal: [f32; SIZE] = std::array::from_fn(|k|
            i16::from_le_bytes([bytes[2*k], bytes[2*k+1]]) as f32 / 32768.0);
        let clock = block as f64 * step;
        let peak_index = ((clock / duration.max(step)) * 256.) as usize;
        let peak_slot = &mut peaks[peak_index.min(255)];
        *peak_slot = signal.iter().fold(*peak_slot,|peak, sample| peak.max(sample.abs()));
        let energy = (signal.iter().map(|v| v * v).sum::<f32>() / SIZE as f32).sqrt();
        if clock - last_beat >= 0.20 && energy > (quiet * 1.53 + 0.008) && energy > last_energy * 1.30 {
            last_beat = clock;
            beats.push(clock);
        }
        quiet = quiet * 0.91 + energy * 0.09;
        last_energy = energy;
        if block % skip == 0 {
            for bin in spectrum(&signal, &window, &phase) { put(&mut data,encode(bin)); }
            for index in 0..24 {
                let at = index * SIZE / 24;
                let end = (index + 1) * SIZE / 24;
                let sample = signal[at..end].iter().fold(0_f32,|peak, &value| if value.abs()>peak.abs() {value} else {peak});
                put(&mut data,(128. + 127. * sample.signum() * (sample.abs() * 1.4).min(1.).sqrt()).round() as u8);
            }
            put(&mut data, encode(energy));
        }
        if length < bytes.len() { break; }
    }
    let spectrum = (!data.is_empty()).then(|| AudioSignal { step:step * skip as f64, data });
    (peaks, beats, spectrum)
}

impl AudioSignal {
    pub(crate) fn level(&self, time: f64, control: &str) -> f64 {
        if !self.step.is_finite() || self.step <= 0.0 || time < 0.0 { return 0.0; }
        let location = time / self.step;
        let frame = location.floor() as usize;
        if frame >= self.data.len() / 74 { return 0.0; }
        let slice = |frame: usize| self.data.get(74 * frame..74 * frame + 74);
        let Some(row) = slice(frame) else { return 0.0; };
        let decode = |row: &str, band: usize| row.get(2 * band..2 * band + 2)
            .and_then(|byte| u8::from_str_radix(byte,16).ok()).unwrap_or(0) as f64 / 255.0;
        let next = slice(frame + 1).unwrap_or(row);
        let value = |band| decode(row,band) * (1.0-location.fract()) + decode(next,band) * location.fract();
        let max = |from,to| (from..=to).map(value).fold(0.0_f64,f64::max);
        match control {
            "sub" => value(0),
            "bass" => max(0,2),
            "voice" => (4..=8).map(value).sum::<f64>() / 3.0,
            "spectrum" => (0..12).map(|band| value(band)*(0.45 + 0.09*band as f64)).sum::<f64>() / 3.0,
            "energy" => value(36),
            _ => {
                let before = slice(frame.saturating_sub(1)).unwrap_or(row);
                let older = slice(frame.saturating_sub(3)).unwrap_or(row);
                let bump = |band| (decode(row,band) - 0.6*decode(before,band) - 0.4*decode(older,band)).max(0.0);
                if control == "kick" { 2.7 * bump(0).max(bump(1)).max(bump(2)) } else { 3.0*bump(36) }
            }
        }
    }
}

pub(crate) struct AudioWindow<'a> {
    pub signal: &'a AudioSignal,
    pub from: f64,
    pub to: f64,
    pub start: f64,
    pub source: f64,
    pub rate: f64,
    pub volume: f64,
}

pub(crate) fn envelope(sources: &[AudioWindow<'_>], control: &str, start: f64, span: f64, zero: f64) -> String {
    if sources.is_empty() || span <= 0.0 { return "0".into(); }
    let count = ((span * 24.0).ceil() as usize).clamp(2, 360);
    let step = span / (count - 1) as f64;
    let points = (0..count).map(|i| {
        let at = start + i as f64 * step;
        let strength = sources.iter().filter(|row| at>=row.from && at<row.to).map(|row| {
            row.signal.level(row.source + (at - row.start) * row.rate, control) * row.volume
        }).sum::<f64>().clamp(0.0,1.0);
        (at-zero,strength)
    }).collect::<Vec<_>>();
    fn split(points: &[(f64,f64)]) -> String {
        if points.iter().all(|p| (p.1-points[0].1).abs() < 0.0001) { return format!("{:.6}",points[0].1); }
        if points.len() == 2 {
            let [(a,x),(b,y)] = points else { unreachable!() };
            return format!("({x:.6}+({:.6})*clip((T-({a:.6}))/{:.6},0,1))",y-x,b-a);
        }
        let mid = points.len()/2;
        format!("if(lt(T,{:.6}),{},{})",points[mid].0,split(&points[..=mid]),split(&points[mid..]))
    }
    split(&points)
}
