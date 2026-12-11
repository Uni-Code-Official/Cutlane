use super::{
    input_color::{ColorSignal, InputColor},
    Command, Result,
};

pub const OVERLAY: &str = "yuv444p10";
pub const FRAME_TAG: &str =
    "setparams=color_primaries=bt2020:colorspace=bt2020nc:color_trc=smpte2084:range=limited";
pub const GRAPHIC: &str = "format=gbrap16le,zscale=pin=709:tin=iec61966-2-1:min=gbr:rin=full:p=2020:t=smpte2084:m=2020_ncl:r=limited:npl=203,format=yuva444p10le";

pub fn is_hdr(color: Option<&InputColor>) -> bool {
    matches!(
        color.and_then(|color| color.signal),
        Some(ColorSignal::Pq | ColorSignal::Hlg)
    )
}

pub fn clip_signal(color: Option<&InputColor>, graphic: bool) -> Result<String> {
    if graphic {
        return Ok(GRAPHIC.into());
    }
    let signal = color.and_then(|value| value.signal);
    let hdr = is_hdr(color);
    let wide = hdr || signal == Some(ColorSignal::Rec2020);
    let (transfer, white) = match signal {
        Some(ColorSignal::Pq) => ("smpte2084", 1000),
        Some(ColorSignal::Hlg) => ("arib-std-b67", 1000),
        Some(ColorSignal::Srgb) => ("iec61966-2-1", 203),
        _ => ("709", 203),
    };
    let primaries = match color.and_then(|value| value.primaries.as_deref()) {
        Some("bt2020") => "2020",
        Some("smpte432") => "smpte432",
        Some("bt709") => "709",
        None if wide => "2020",
        None => "709",
        Some(_) if !hdr => "709",
        Some(_) => return Err("This HDR source uses unsupported color primaries.".into()),
    };
    let matrix = match color.and_then(|value| value.matrix.as_deref()) {
        Some("bt2020c") => "2020_cl",
        Some("bt2020nc") => "2020_ncl",
        Some("bt709") => "709",
        Some("gbr") => {
            return Ok(format!("format=gbrap16le,zscale=pin={primaries}:tin={transfer}:min=gbr:rin=full:p=2020:t=smpte2084:m=2020_ncl:r=limited:npl={white},format=yuva444p10le"));
        }
        _ if wide => "2020_ncl",
        _ => "709",
    };
    let range = if color.is_some_and(|value| value.full_range) {
        "full"
    } else {
        "limited"
    };
    Ok(format!("zscale=pin={primaries}:tin={transfer}:min={matrix}:rin={range}:p=2020:t=smpte2084:m=2020_ncl:r=limited:npl={white},format=yuva444p10le"))
}

pub fn alpha(expression: &str, pq: bool) -> String {
    if pq {
        format!("geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='{expression}'")
    } else {
        format!("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='{expression}'")
    }
}

pub fn tag(command: &mut Command, codec: &str) {
    command.args([
        "-color_primaries",
        "bt2020",
        "-color_trc",
        "smpte2084",
        "-colorspace",
        "bt2020nc",
        "-color_range",
        "tv",
        "-movflags",
        "+faststart+write_colr",
    ]);
    let filter = if codec.starts_with("av1_") || matches!(codec, "libaom-av1" | "libsvtav1") {
        "av1_metadata=color_primaries=9:transfer_characteristics=16:matrix_coefficients=9:color_range=tv"
    } else {
        "hevc_metadata=colour_primaries=9:transfer_characteristics=16:matrix_coefficients=9:video_full_range_flag=0"
    };
    command.args(["-bsf:v", filter]);
}
