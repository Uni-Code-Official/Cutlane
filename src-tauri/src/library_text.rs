use serde::{Deserialize, Serialize};

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Visual {
    pub style: Option<String>,
    pub layout: Option<String>,
    pub align: Option<String>,
    pub font: Option<String>,
    pub plate: Option<String>,
    pub box_color: Option<String>,
    pub reveal: Option<String>,
    pub reveal_time: Option<f64>,
    pub scroll_period: Option<f64>,
    pub count: Option<String>,
}

pub(crate) fn hex(value: &str) -> Option<&str> {
    let value = value.strip_prefix('#').unwrap_or(value);
    (value.len() == 6 && value.bytes().all(|byte| byte.is_ascii_hexdigit())).then_some(value)
}

pub(crate) fn draw_passes(style: Option<&str>, color: &str, size: f64) -> Vec<(String, String, i32, i32)> {
    let fill = format!("0x{color}");
    let pixel = |scale: f64| (scale * size).round().max(1.0) as i32;
    let mut passes = vec![];
    let mut options = String::new();
    match style {
        Some("stroke") => {
            options = format!(":borderw={}:bordercolor={fill}", pixel(0.045));
            return vec![(format!("{fill}@0"), options, 0, 0)];
        }
        Some("sticker") => options = format!(":borderw={}:bordercolor=white:shadowcolor=0x231C24:shadowx={}:shadowy={}", pixel(0.051), pixel(0.06), pixel(0.08)),
        Some("shadow") => options = format!(":shadowcolor=black@0.8:shadowx={}:shadowy={}", pixel(0.04), pixel(0.07)),
        Some("neon" | "glow") => {
            for (r, a) in [(0.19,0.075), (0.1,0.18), (0.045,0.6)] {
                passes.push((format!("{fill}@0"), format!(":borderw={}:bordercolor={fill}@{a}", pixel(r)), 0, 0));
            }
        }
        Some("extrude") => {
            for n in (1..=8).rev() {
                let offset = pixel(n as f64 / 48.0);
                passes.push(("0x352831".into(), String::new(), offset, offset));
            }
        }
        Some("rgb") => {
            let distance = pixel(0.045);
            passes.push(("0xFF3355".into(), String::new(), -distance, 1));
            passes.push(("0x16ECEC".into(), String::new(), distance, -1));
        }
        Some("raised" | "inset") => {
            let (light, dark) = if style == Some("raised") { ("white", "0x20252C") } else { ("0x20252C", "white") };
            let distance = pixel(0.025);
            passes.push((light.into(), String::new(), -distance, -distance));
            passes.push((dark.into(), String::new(), distance, distance));
        }
        _ => {}
    }
    passes.push((fill, options, 0, 0));
    passes
}

pub(crate) fn counter_content(text: &str, visual: &Visual, clock: &str) -> Option<String> {
    let elapsed = format!("max(0,{clock})");
    match visual.count.as_deref()? {
        "timestamp" => Some(format!("%{{eif:floor({elapsed}/3600):d:2}}:%{{eif:mod(floor({elapsed}/60),60):d:2}}:%{{eif:mod(floor({elapsed}),60):d:2}}")),
        mode @ ("countdown" | "counter") => {
            let source = text.trim();
            if source.is_empty() || source.len() > 6 || !source.bytes().all(|byte| byte.is_ascii_digit()) {
                return None;
            }
            let number = source.parse::<u32>().ok()?;
            let expr = if mode == "countdown" { format!("max(0,{number}-floor({elapsed}))") }
                else { format!("floor({number}*min(1,{elapsed}/1.2))") };
            let digits = if mode == "counter" { source.len() } else { 1 };
            Some(format!("%{{eif:{expr}:d:{digits}}}"))
        }
        _ => None,
    }
}

/// Return the prefix and its half-open interval on the clip's local clock.
pub(crate) fn steps<'a>(text: &'a str, visual: &Visual) -> Vec<(&'a str, f64, Option<f64>)> {
    let reveal = visual.reveal.as_deref();
    let mut ends = match reveal {
        Some("lines") => text.match_indices('\n').map(|(i, _)| i + 1).collect::<Vec<_>>(),
        Some("words") => {
            let mut indices = text.char_indices().peekable();
            let mut seen_word = false;
            let mut ends = Vec::new();
            while let Some((_, character)) = indices.next() {
                if !character.is_whitespace() {
                    seen_word = true;
                }
                if seen_word && character.is_whitespace() {
                    if let Some((next, character)) = indices.peek() {
                        if !character.is_whitespace() {
                            ends.push(*next);
                            seen_word = false;
                        }
                    }
                }
            }
            ends
        }
        Some("characters" | "erase") => text.char_indices().skip(1).map(|(i, _)| i).collect(),
        _ => return vec![(text, 0.0, None)],
    };
    if ends.last() != Some(&text.len()) {
        ends.push(text.len());
    }
    let group = ends.len().div_ceil(80).max(1);
    let count = ends.len().div_ceil(group);
    let time = visual.reveal_time.filter(|v| v.is_finite()).unwrap_or(1.0).clamp(0.1, 8.0);
    let erase = reveal == Some("erase");
    (0..=count).filter_map(|step| {
        let size = if erase { ends.len().saturating_sub(step * group) } else { (step * group).min(ends.len()) };
        if size == 0 { return None; }
        let time_at = |index| time * index as f64 / count.max(1) as f64;
        Some((&text[..ends[size - 1]], time_at(step), (step < count).then(|| time_at(step + 1))))
    }).collect()
}
