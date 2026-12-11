use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::process::Command;

pub const REC709_FRAME_TAG: &str = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=limited";

pub fn tag_rec709(command: &mut Command, codec: &str, mp4_or_mov: bool) {
    command.args(["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"]);
    if mp4_or_mov { command.args(["-movflags", "+faststart+write_colr"]); }
    let header = if codec.starts_with("h264_") || matches!(codec, "libx264" | "libopenh264") { Some("h264_metadata") }
        else if codec.starts_with("hevc_") || matches!(codec, "libx265" | "libkvazaar") { Some("hevc_metadata") }
        else { None };
    if let Some(filter) = header {
        // Some encoders emit unspecified VUI values even when the container is tagged.
        command.args(["-bsf:v", &format!("{filter}=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0")]);
    }
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum ColorSignal { Rec709, Rec2020, Srgb, Hlg, Pq }

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InputColor {
    pub signal: Option<ColorSignal>,
    pub camera_log: Option<String>,
    pub camera_gamut: Option<String>,
    pub matrix: Option<String>,
    pub primaries: Option<String>,
    pub full_range: bool,
}

pub fn inspect(stream: &Value, format: &Value) -> Option<InputColor> {
    let text = |key: &str| stream[key].as_str().unwrap_or_default();
    let signal = match (text("color_transfer"), text("color_primaries")) {
        ("smpte2084", _) => Some(ColorSignal::Pq),
        ("arib-std-b67", _) => Some(ColorSignal::Hlg),
        ("iec61966-2-1", "bt709") => Some(ColorSignal::Srgb),
        ("bt709" | "bt2020-10" | "bt2020-12", "bt2020") => Some(ColorSignal::Rec2020),
        ("bt709", "bt709") => Some(ColorSignal::Rec709),
        _ => None,
    };
    let tag_names = ["gamma", "log", "transfer", "profile", "picture style", "gamut", "colorspace", "color_space"];
    let tags: Vec<String> = [stream, format].into_iter().filter_map(|item| item["tags"].as_object()).flatten()
        .filter(|(key, _)| {
            let key = key.to_ascii_lowercase();
            tag_names.iter().any(|word| key.contains(word))
        }).filter_map(|(_, value)| value.as_str()).map(|value| {
            value.to_ascii_lowercase().chars().filter(char::is_ascii_alphanumeric).collect()
        }).collect();
    let find = |profiles: &[(&str, &str)]| -> Option<String> {
        profiles.iter().find(|(tag, _)| tags.iter().any(|value| value.contains(tag)))
            .map(|(_, label)| (*label).to_owned())
    };
    let camera_log = find(&[
        ("slog3", "Sony S-Log3"), ("slog2", "Sony S-Log2"), ("vlog", "Panasonic V-Log"),
        ("clog3", "Canon C-Log3"), ("canonlog3", "Canon C-Log3"), ("clog2", "Canon C-Log2"), ("canonlog2", "Canon C-Log2"),
        ("clog", "Canon C-Log"), ("canonlog", "Canon C-Log"),
        ("logc4", "ARRI LogC4"), ("logc3", "ARRI LogC3"), ("logc", "ARRI LogC"),
        ("dlogm", "DJI D-Log M"), ("dlog", "DJI D-Log"), ("applelog2", "Apple Log 2"), ("applelog", "Apple Log"),
    ]);
    let camera_gamut = find(&[
        ("sgamut3cine", "S-Gamut3.Cine"), ("sgamut3", "S-Gamut3"), ("sgamut", "S-Gamut"),
        ("vgamut", "V-Gamut"), ("cinemagamut", "Cinema Gamut"), ("arriwidegamut4", "ARRI Wide Gamut 4"),
        ("arriwidegamut3", "ARRI Wide Gamut 3"), ("dgamut", "DJI D-Gamut"),
    ]);
    if signal.is_none() && camera_log.is_none() { return None; }
    let matrix = text("color_space");
    let primaries = text("color_primaries");
    Some(InputColor { signal, camera_log, camera_gamut,
        primaries: (!primaries.is_empty() && primaries != "unknown").then(|| primaries.to_owned()),
        full_range: text("color_range") == "pc" || matrix == "gbr",
        matrix: (!matrix.is_empty() && matrix != "unknown").then(|| matrix.to_owned()) })
}

impl InputColor {
    pub fn rec709(&self) -> Option<String> {
        // Camera log is processed with a matched LUT instead of assuming an HDR display transfer.
        if self.camera_log.is_some() { return None; }
        let signal = self.signal?;
        if signal == ColorSignal::Rec709 { return None; }
        let wide = signal != ColorSignal::Srgb;
        let matrix = match self.matrix.as_deref() {
            Some("bt2020c") => "2020_cl",
            Some("bt2020nc") => "2020_ncl",
            Some("bt709") => "709",
            Some("gbr") => "gbr",
            _ if wide => "2020_ncl",
            _ => "709",
        };
        let input = format!("pin={}:min={matrix}:rin={}", if wide { "2020" } else { "709" }, if self.full_range { "full" } else { "limited" });
        let display = "zscale=p=709:m=709:t=709:r=limited,format=yuv420p";
        match signal {
            ColorSignal::Pq | ColorSignal::Hlg => {
                let transfer = if signal == ColorSignal::Pq { "smpte2084" } else { "arib-std-b67" };
                Some(format!("zscale={input}:tin={transfer}:t=linear:npl=100,format=gbrpf32le,zscale=p=709,tonemap=tonemap=hable:desat=2,{display}"))
            }
            ColorSignal::Srgb | ColorSignal::Rec2020 => Some(format!("zscale={input}:tin={}:p=709:m=709:t=709:r=limited,format=yuv420p",
                if signal == ColorSignal::Srgb { "iec61966-2-1" } else { "709" })),
            ColorSignal::Rec709 => None,
        }
    }
}
