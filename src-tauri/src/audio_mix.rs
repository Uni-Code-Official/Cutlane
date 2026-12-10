use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AudioStrip {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gain: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pan: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channel: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fx: Option<AudioFx>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub surround: Option<String>,
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AudioFx {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preset: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub voice_fix: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub eq_hz: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub eq_db: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub eq_q: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub compressor_db: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ratio: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limiter_db: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gate_db: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub de_ess: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub denoise: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hum: Option<u32>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub declick: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub room_reduction: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reflection_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reflection_depth: Option<f64>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub spectral_notches: Vec<SpectralNotch>,
}

// Invert a dominant delayed reflection by summing successive copies with alternating gain.
pub fn compensate_reflection(graph: &mut Vec<String>, input: &str, index: usize, seconds: f64, fx: &AudioFx) -> Option<String> {
    let ms = fx.reflection_ms?.clamp(5.0, 350.0);
    let amount = fx.reflection_depth.unwrap_or(35.0).clamp(0.0, 75.0) / 100.0;
    if amount <= 0.0 { return None; }
    graph.push(format!("[{input}]aresample=48000,asplit=4[reflectionDry{index}][reflectionIn{index}a][reflectionIn{index}b][reflectionIn{index}c]"));
    for (tap, suffix) in ["a", "b", "c"].iter().enumerate() {
        let power = (tap + 1) as i32;
        let samples = (ms * 48.0 * f64::from(power)).round();
        let gain = (-amount).powi(power);
        graph.push(format!("[reflectionIn{index}{suffix}]adelay={samples:.0}S:all=1,volume={gain:.8}[reflectionOut{index}{suffix}]"));
    }
    let name = format!("reflectionFixed{index}");
    graph.push(format!("[reflectionDry{index}][reflectionOut{index}a][reflectionOut{index}b][reflectionOut{index}c]amix=inputs=4:duration=first:normalize=0,atrim=duration={seconds:.6}[{name}]"));
    Some(name)
}

#[derive(Clone, Deserialize, Serialize)]
pub struct SpectralNotch {
    start: f64,
    end: f64,
    low: f64,
    high: f64,
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AudioMix {
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub buses: BTreeMap<String, AudioStrip>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub master: Option<AudioStrip>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duck_depth_db: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duck_release_ms: Option<f64>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub smooth_edges: bool,
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct AudioAutomation {
    #[serde(skip_serializing_if = "Vec::is_empty")]
    gain: Vec<AudioPoint>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pan: Vec<AudioPoint>,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
struct AudioPoint {
    at: f64,
    value: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    curve: Option<[f64; 2]>,
}

fn envelope(points: &[AudioPoint], clock: &str, pan: bool) -> String {
    let mut points: Vec<_> = points
        .iter()
        .take(66)
        .filter(|point| point.at.is_finite() && point.at >= 0.0 && point.value.is_finite())
        .copied()
        .collect();
    points.sort_by(|a, b| a.at.total_cmp(&b.at));
    points.dedup_by(|a, b| (a.at - b.at).abs() < 0.000001);
    let value = |point: AudioPoint| {
        point.value.clamp(
            if pan { -100.0 } else { 0.0 },
            if pan { 100.0 } else { 200.0 },
        ) / 100.0
    };
    fn span(points: &[AudioPoint], clock: &str, value: &impl Fn(AudioPoint) -> f64) -> String {
        if points.len() == 2 {
            let (a, b) = (points[0], points[1]);
            if let Some(handles) = b.curve { return super::masks::bezier_segment(clock, a.at, b.at, value(a), value(b), handles); }
            let start = value(a);
            return format!(
                "({start:.6}+({:.6})*clip(({clock}-{:.6})/{:.6},0,1))",
                value(b) - start,
                a.at,
                b.at - a.at
            );
        }
        let mid = points.len() / 2;
        format!(
            "if(lt({clock},{:.6}),{},{})",
            points[mid].at,
            span(&points[..=mid], clock, value),
            span(&points[mid..], clock, value)
        )
    }
    match points.as_slice() {
        [] => if pan { "0" } else { "1" }.into(),
        [point] => format!("{:.6}", value(*point)),
        _ => span(&points, clock, &value),
    }
}

impl AudioAutomation {
    pub(crate) fn filter(&self, lead: f64) -> Option<String> {
        if self.gain.is_empty() && self.pan.is_empty() {
            return None;
        }
        let clock = format!("(t-{lead:.6})");
        let gain = envelope(&self.gain, &clock, false);
        let pan = envelope(&self.pan, &clock, true);
        Some(format!("aeval=exprs='val(0)*({gain})*(1-max(0,{pan}))|val(1)*({gain})*(1+min(0,{pan}))':c=stereo"))
    }
}

fn amplitude(db: f64) -> f64 {
    10_f64.powf(db / 20.0)
}

fn compressor(filters: &mut Vec<String>, threshold: f64, ratio: f64) {
    filters.push(format!(
        "acompressor=threshold={:.6}:ratio={:.3}:attack=8:release=130:detection=rms",
        amplitude(threshold.clamp(-60.0, 0.0)).max(0.000977),
        ratio.clamp(1.0, 20.0)
    ));
}

fn limiter(db: f64) -> String {
    format!(
        "alimiter=limit={:.6}:level=0:latency=1",
        amplitude(db.clamp(-24.0, 0.0))
    )
}

impl AudioFx {
    fn append(&self, filters: &mut Vec<String>) {
        match self.preset.as_deref() {
            Some("podcast") => {
                filters.push("highpass=f=75,equalizer=f=3100:t=q:w=0.9:g=3".into());
                compressor(filters, -18.0, 3.0);
            }
            Some("radio") => {
                filters.push("highpass=f=280,lowpass=f=4500,equalizer=f=2400:t=q:w=1:g=4".into());
                compressor(filters, -22.0, 5.0);
            }
            Some("phone") => filters.push("highpass=f=330,lowpass=f=3150".into()),
            Some("cinema") => {
                filters.push("equalizer=f=100:t=q:w=0.8:g=3,equalizer=f=3500:t=q:w=0.9:g=2".into())
            }
            Some("hall") => filters.push(
                "aecho=in_gain=0.85:out_gain=0.9:delays=42|89|144:decays=0.25|0.18|0.12".into(),
            ),
            _ => {}
        }
        let default_voice = if self.preset.as_deref() == Some("phonefix") {
            70.0
        } else {
            0.0
        };
        let voice = self.voice_fix.unwrap_or(default_voice).clamp(0.0, 100.0) / 100.0;
        let denoise = self
            .denoise
            .unwrap_or_default()
            .max(voice * 14.0)
            .clamp(0.0, 30.0);
        if denoise >= 0.01 {
            filters.push(format!("afftdn=nr={denoise:.3}:nf=-40:tn=1"));
        }
        if let Some(hz @ (50 | 60)) = self.hum {
            for harmonic in 1..=3 {
                filters.push(format!("equalizer=f={}:t=q:w=12:g=-28", hz * harmonic));
            }
        }
        if self.declick {
            filters.push("adeclick".into());
        }
        if let Some(strength) = self.room_reduction.filter(|value| *value > 0.0) {
            let wet = strength.clamp(0.0, 100.0) / 100.0;
            // Reduce the low-level late reflections between spoken sounds.
            let threshold = amplitude(-37.0 + 12.0 * wet);
            let range = amplitude(-30.0 * wet);
            filters.push(format!("agate=threshold={threshold:.6}:range={range:.6}:ratio=3:attack=7:release=130:knee=3"));
        }
        for cut in self.spectral_notches.iter().take(64) {
            if [cut.start, cut.end, cut.low, cut.high].into_iter().all(f64::is_finite)
                && cut.start >= 0.0 && cut.end > cut.start && cut.low >= 30.0 && cut.high <= 8000.0 && cut.high - cut.low >= 10.0 {
                let middle = (cut.low + cut.high) / 2.0;
                let width = cut.high - cut.low;
                filters.push(format!("bandreject=f={middle:.3}:t=h:w={width:.3}:enable='between(t,{:.6},{:.6})'", cut.start, cut.end));
            }
        }
        if voice > 0.0 {
            filters.push(format!(
                "highpass=f={:.1},equalizer=f=3300:t=q:w=1:g={:.3}",
                50.0 + voice * 55.0,
                voice * 3.0
            ));
            compressor(filters, -20.0, 1.0 + voice * 3.0);
        }
        if let Some(gain) = self.eq_db.filter(|value| *value != 0.0) {
            let hz = self.eq_hz.unwrap_or(1_000.0).clamp(20.0, 18_000.0);
            let q = self.eq_q.unwrap_or(1.0).clamp(0.1, 12.0);
            filters.push(format!(
                "equalizer=f={hz:.2}:t=q:w={q:.3}:g={:.3}",
                gain.clamp(-24.0, 24.0)
            ));
        }
        if let Some(threshold) = self.gate_db {
            filters.push(format!(
                "agate=threshold={:.6}:ratio=4:attack=6:release=130",
                amplitude(threshold.clamp(-60.0, 0.0))
            ));
        }
        if let Some(threshold) = self.compressor_db {
            compressor(filters, threshold, self.ratio.unwrap_or(3.0));
        }
        let ess = self
            .de_ess
            .unwrap_or_default()
            .max(voice * 75.0)
            .clamp(0.0, 100.0)
            / 100.0;
        if ess > 0.0 {
            filters.push(format!("deesser=i={ess:.4}:m=0.5:f=0.5"));
        }
    }
}

impl AudioStrip {
    pub(crate) fn requires_stereo(&self) -> bool {
        self.channel.is_some() || self.pan.unwrap_or_default() != 0.0
    }

    pub(crate) fn append(&self, filters: &mut Vec<String>, channels: u64) {
        match self.channel.as_deref() {
            Some("mono") if channels > 1 => {
                filters.push("aformat=channel_layouts=mono,pan=stereo|c0=c0|c1=c0".into())
            }
            Some("left") | Some("right") if channels <= 1 => {
                filters.push("pan=stereo|c0=c0|c1=c0".into())
            }
            Some("left") => filters.push("pan=stereo|c0=c0|c1=c0".into()),
            Some("right") if channels > 1 => filters.push("pan=stereo|c0=c1|c1=c1".into()),
            _ => {}
        }
        if let Some(fx) = &self.fx {
            fx.append(filters);
        }
        let gain = self.gain.unwrap_or(100.0).clamp(0.0, 200.0) / 100.0;
        if gain != 1.0 {
            filters.push(format!("volume={gain:.6}"));
        }
        let pan = self.pan.unwrap_or_default().clamp(-100.0, 100.0) / 100.0;
        if pan != 0.0 {
            let left = 1.0 - pan.max(0.0);
            let right = 1.0 + pan.min(0.0);
            filters.push(format!(
                "aformat=channel_layouts=stereo,pan=stereo|c0={left:.6}*c0|c1={right:.6}*c1"
            ));
        }
        if let Some(ceiling) = self.fx.as_ref().and_then(|fx| fx.limiter_db) {
            filters.push(limiter(ceiling));
        }
    }
}

pub(crate) fn route_surround(route: Option<&str>) -> &'static str {
    match route {
        Some("center") => "pan=5.1|FC=0.5*c0+0.5*c1",
        Some("rear") => "pan=5.1|BL=c0|BR=c1",
        Some("lfe") => "lowpass=f=120,pan=5.1|LFE=0.5*c0+0.5*c1",
        _ => "pan=5.1|FL=c0|FR=c1",
    }
}

fn mix(inputs: &[String]) -> String {
    format!(
        "{}amix=inputs={}:duration=longest:normalize=0",
        inputs.join(""),
        inputs.len()
    )
}

pub(crate) fn finish(
    graph: &mut Vec<String>,
    audio: Vec<(&str, String)>,
    mixer: Option<&AudioMix>,
    stem: bool,
    duration: f64,
    audio_trim: &str,
    loudness: Option<f64>,
    surround: bool,
) {
    let mut tracks = BTreeMap::<&str, Vec<String>>::new();
    for (role, source) in audio {
        tracks.entry(role).or_default().push(source);
    }
    let duck_depth = mixer.and_then(|mix| mix.duck_depth_db).filter(|depth| {
        !stem && *depth > 0.0 && tracks.contains_key("music") && tracks.contains_key("dialogue")
    });
    let mut outputs = Vec::new();
    let mut music = String::new();
    for (index, (role, inputs)) in tracks.into_iter().enumerate() {
        let mut chain = vec![mix(&inputs)];
        if let Some(bus) = mixer.and_then(|mix| mix.buses.get(role)) {
            bus.append(&mut chain, if surround { 6 } else { 2 });
            if surround && bus.requires_stereo() { chain.push(route_surround(bus.surround.as_deref()).into()); }
        }
        let output = format!("[role{index}]");
        if duck_depth.is_some() && role == "dialogue" {
            chain.push(format!(
                "apad=whole_dur={duration:.6},asplit=2[voice_sidechain]{output}"
            ));
        } else if duck_depth.is_some() && role == "music" {
            chain.push(format!("apad=whole_dur={duration:.6}{output}"));
            music.clone_from(&output);
        } else {
            chain.last_mut().unwrap().push_str(&output);
        }
        graph.push(chain.join(","));
        if duck_depth.is_none() || role != "music" {
            outputs.push(output);
        }
    }
    if let Some(depth) = duck_depth {
        let wet = 1.0 - amplitude(-depth.clamp(0.0, 30.0));
        let release = mixer
            .and_then(|mix| mix.duck_release_ms)
            .unwrap_or(350.0)
            .clamp(50.0, 2500.0);
        graph.push(format!("{music}[voice_sidechain]sidechaincompress=threshold=0.020:ratio=16:knee=2:attack=22:release={release:.3}:mix={wet:.6}[ducked]"));
        outputs.push("[ducked]".into());
    }
    let mut chain = if outputs.is_empty() {
        vec![if surround { "anullsrc=r=48000:cl=5.1" } else { "anullsrc=r=48000:cl=stereo" }.into()]
    } else {
        vec![mix(&outputs)]
    };
    if !stem {
        if let Some(master) = mixer.and_then(|mix| mix.master.as_ref()) {
            master.append(&mut chain, if surround { 6 } else { 2 });
            if surround && master.requires_stereo() { chain.push(route_surround(master.surround.as_deref()).into()); }
        }
    }
    if !outputs.is_empty() {
        let guard = if mixer.is_some() {
            limiter(-0.45)
        } else {
            "alimiter=limit=.95:latency=1".into()
        };
        chain.extend([guard, "apad".into()]);
    }
    chain.push(format!("atrim=duration={duration:.6}{audio_trim}"));
    if let Some(lufs) = loudness {
        chain.push(format!(
            "loudnorm=I={:.2}:TP=-1.5:LRA=11,aresample=48000",
            lufs.clamp(-30.0, -8.0)
        ));
    }
    graph.push(format!("{}[aout]", chain.join(",")));
}
