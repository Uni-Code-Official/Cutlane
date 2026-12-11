// Embedded CEA-708 service 1 carried in ATSC A/53 user data for H.264.
use super::{check_disk_space, error_tail, quiet_cmd, str_error, Ffmpeg, Result};
use std::{
    collections::BTreeMap,
    fs::{self, File},
    io::{BufRead, BufReader, BufWriter, Write},
    path::Path,
    process::{Command, Stdio},
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};

pub struct Captions {
    events: BTreeMap<u64, Vec<u8>>,
    pairs_per_frame: usize,
}

impl Captions {
    pub fn new(cues: Vec<(u64, u64, String)>, fps: u32) -> Result<Option<Self>> {
        if cues.is_empty() {
            return Ok(None);
        }
        if ![24, 25, 30, 50, 60].contains(&fps) {
            return Err("Choose 24, 25, 30, 50 or 60 frames per second for CEA-708.".into());
        }
        let pairs_per_frame = (600 / fps) as usize;
        // Reserve room for HideWindows when two intervals touch.
        let capacity = (pairs_per_frame * 2 - 2).min(31) - 2;
        let frame = |ms: u64| (ms * u64::from(fps) + 500) / 1000;
        let mut events = BTreeMap::<u64, Vec<u8>>::new();
        for (start, end, text) in cues {
            let (start, end) = (frame(start), frame(end));
            if start >= end {
                continue;
            }
            let lines: Vec<_> = text.lines().collect();
            let columns = lines
                .iter()
                .map(|line| line.chars().count())
                .max()
                .unwrap_or(0);
            if lines.len() > 4 || columns > 32 || columns == 0 {
                return Err("CEA-708 accepts up to four lines of 32 characters. Split longer captions or select text subtitles.".into());
            }
            // Hidden window 0 with locked dimensions, anchored at bottom centre.
            let mut units = vec![
                vec![
                    0x98,
                    0x18,
                    0x80 | 90,
                    50,
                    0x70 | (lines.len() - 1) as u8,
                    (columns - 1) as u8,
                    0x09,
                ],
                vec![0x88, 1],
                vec![0x97, 0xc0, 0, 0x0e, 0],
            ];
            for (row, line) in lines.iter().enumerate() {
                units.push(vec![0x92, row as u8, 0]);
                for ch in line.chars() {
                    units.push(match ch as u32 {
                        0x20..=0x7e | 0xa0..=0xff => vec![ch as u8],
                        0x266a => vec![0x7f],
                        0x2018 => vec![0x10, 0x31],
                        0x2019 => vec![0x10, 0x32],
                        0x201c => vec![0x10, 0x33],
                        0x201d => vec![0x10, 0x34],
                        0x2026 => vec![0x10, 0x25],
                        _ => return Err(format!("CEA-708 cannot encode the character {ch:?}. Use selectable text subtitles for this caption.")),
                    });
                }
            }
            units.push(vec![0x89, 1]); // DisplayWindows after the entire caption has loaded.
            let mut at = start;
            let mut used = 0;
            for unit in units {
                if used + unit.len() > capacity {
                    at += 1;
                    used = 0;
                }
                if at >= end {
                    return Err("A CEA-708 caption is too short to transmit at this frame rate. Lengthen it or use selectable text.".into());
                }
                used += unit.len();
                events.entry(at).or_default().extend(unit);
            }
            events.entry(end).or_default().extend([0x8a, 1]); // HideWindows.
        }
        Ok((!events.is_empty()).then_some(Self {
            events,
            pairs_per_frame,
        }))
    }

    fn nal(&self, frame: u64, sequence: &mut u8) -> Vec<u8> {
        let mut packet = Vec::new();
        if let Some(commands) = self.events.get(&frame) {
            packet.extend([0, 0x20 | commands.len() as u8]); // Packet header and service 1 block.
            packet.extend(commands);
            if packet.len() % 2 != 0 {
                packet.push(0);
            }
            packet[0] = *sequence << 6 | (packet.len() / 2) as u8;
            *sequence = (*sequence + 1) & 3;
        }
        let mut data = vec![
            0xb5,
            0,
            0x31,
            b'G',
            b'A',
            b'9',
            b'4',
            3,
            0x40 | self.pairs_per_frame as u8,
            0xff,
        ];
        let pairs = packet.len() / 2;
        for i in 0..self.pairs_per_frame {
            if i < pairs {
                data.extend([
                    if i == 0 { 0xff } else { 0xfe },
                    packet[i * 2],
                    packet[i * 2 + 1],
                ]);
            } else {
                data.extend([0xfa, 0, 0]); // Padding, cc_valid is clear.
            }
        }
        data.push(0xff);
        let mut escaped = vec![0, 0, 0, 1, 6, 4, data.len() as u8]; // SEI NAL, registered T.35 user data.
        let mut zeros = 0;
        for byte in data.into_iter().chain([0x80]) {
            if zeros == 2 && byte <= 3 {
                escaped.push(3);
                zeros = 0;
            }
            escaped.push(byte);
            zeros = if byte == 0 { zeros + 1 } else { 0 };
        }
        escaped
    }

    fn inject(
        &self,
        mut reader: impl BufRead,
        mut writer: impl Write,
        stop: &AtomicBool,
    ) -> Result<()> {
        let mut bytes = Vec::with_capacity(32768);
        let mut frame = 0;
        let mut sequence = 0;
        let mut next_picture = false;
        loop {
            bytes.clear();
            if reader.read_until(1, &mut bytes).map_err(str_error)? == 0 {
                break;
            }
            if stop.load(Ordering::Relaxed) {
                return Err("Canceled".into());
            }
            if bytes.ends_with(&[0, 0, 1]) {
                writer
                    .write_all(&bytes[..bytes.len() - 3])
                    .map_err(str_error)?;
                let mut header = [0];
                std::io::Read::read_exact(&mut reader, &mut header).map_err(str_error)?;
                match header[0] & 31 {
                    9 => next_picture = true,
                    1 | 5 if next_picture => {
                        writer
                            .write_all(&self.nal(frame, &mut sequence))
                            .map_err(str_error)?;
                        frame += 1;
                        next_picture = false;
                    }
                    _ => {}
                }
                writer.write_all(&[0, 0, 1, header[0]]).map_err(str_error)?;
            } else {
                writer.write_all(&bytes).map_err(str_error)?;
            }
        }
        writer.flush().map_err(str_error)?;
        if frame == 0
            || self
                .events
                .last_key_value()
                .is_some_and(|(last, _)| *last > frame)
        {
            return Err("The video frame count did not match the CEA-708 caption clock.".into());
        }
        Ok(())
    }

    pub fn mux(
        &self,
        tools: &Ffmpeg,
        source: &Path,
        output: &Path,
        work: &Path,
        fps: u32,
        stop: &AtomicBool,
    ) -> Result<()> {
        let input_size = fs::metadata(source).map_err(str_error)?.len();
        check_disk_space(work, input_size.saturating_mul(3).saturating_add(1_048_576))?;
        let stream = work.join("uncaptioned.h264");
        let captioned = work.join("captioned.h264");
        let stderr = work.join("caption-mux.log");
        run(
            quiet_cmd(&tools.ffmpeg)
                .args(["-nostdin", "-y", "-v", "error", "-i"])
                .arg(source)
                .args([
                    "-map",
                    "0:v:0",
                    "-c:v",
                    "copy",
                    "-bsf:v",
                    "h264_mp4toannexb,h264_metadata=aud=insert",
                    "-f",
                    "h264",
                ])
                .arg(&stream),
            &stderr,
            stop,
        )?;
        self.inject(
            BufReader::new(File::open(&stream).map_err(str_error)?),
            BufWriter::new(File::create(&captioned).map_err(str_error)?),
            stop,
        )?;
        fs::remove_file(stream).map_err(str_error)?;
        run(
            quiet_cmd(&tools.ffmpeg)
                .args([
                    "-nostdin",
                    "-y",
                    "-v",
                    "error",
                    "-framerate",
                    &fps.to_string(),
                    "-i",
                ])
                .arg(&captioned)
                .arg("-i")
                .arg(source)
                .args([
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a?",
                    "-map_metadata",
                    "1",
                    "-map_chapters",
                    "1",
                    "-c",
                    "copy",
                    "-movflags",
                    "+faststart+write_colr",
                ])
                .arg(output),
            &stderr,
            stop,
        )?;
        fs::remove_file(captioned).map_err(str_error)?;
        Ok(())
    }
}

fn run(command: &mut Command, stderr: &Path, stop: &AtomicBool) -> Result<()> {
    let mut child = command
        .stdout(Stdio::null())
        .stderr(File::create(stderr).map_err(str_error)?)
        .spawn()
        .map_err(str_error)?;
    loop {
        if stop.load(Ordering::Relaxed) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Canceled".into());
        }
        if let Some(status) = child.try_wait().map_err(str_error)? {
            return if status.success() {
                Ok(())
            } else {
                Err(format!(
                    "Could not embed CEA-708 data. {}",
                    error_tail(&fs::read(stderr).unwrap_or_default())
                ))
            };
        }
        std::thread::sleep(Duration::from_millis(25));
    }
}
