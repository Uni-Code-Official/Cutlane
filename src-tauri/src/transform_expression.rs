use super::{raw_motion, Clip, Key};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum TransformExpression {
    Wiggle { frequency: f64, amplitude: f64 },
    Loop { frequency: f64, amplitude: f64 },
    Link { channel: String, factor: f64, offset: f64 },
}

fn raw(clip: &Clip, time: &str, channel: &str) -> String {
    let (base, key): (f64, fn(&Key) -> Option<f64>) = match channel {
        "x" => (clip.x, |key| key.x),
        "y" => (clip.y, |key| key.y),
        "rotation" => (clip.rotation, |key| key.rotation),
        "scale" => (clip.scale.clamp(5.0, 400.0), |key| key.scale.map(|value| value.clamp(5.0, 400.0))),
        "opacity" => (clip.opacity.clamp(0.0, 100.0), |key| key.opacity.map(|value| value.clamp(0.0, 100.0))),
        _ => return "0".into(),
    };
    raw_motion(clip, time, channel, base, key)
}

fn local(clip: &Clip, time: &str, channel: &str) -> String {
    let base = raw(clip, time, channel);
    let Some(expression) = clip.transform_expressions.get(channel) else { return base; };
    let phase = clip.expression_offset.unwrap_or(0.0).clamp(-1e6, 1e6);
    let clock = format!("(({time})+({phase:.8}))");
    let value = match expression {
        TransformExpression::Wiggle { frequency, amplitude } => {
            let frequency = frequency.clamp(0.05, 15.0);
            let amplitude = amplitude.clamp(-360.0, 360.0);
            let phase = format!("2*PI*{clock}*{frequency:.8}");
            format!("({base})+({amplitude:.8})*(sin({phase})+0.35*sin(1.73*({phase})))/1.35")
        }
        TransformExpression::Loop { frequency, amplitude } => {
            let period = frequency.clamp(0.05, 120.0);
            let amplitude = amplitude.clamp(-360.0, 360.0);
            format!("({base})+({amplitude:.8})*sin(2*PI*{clock}/{period:.8})")
        }
        TransformExpression::Link { channel, factor, offset } => {
            if !matches!(channel.as_str(), "x" | "y" | "rotation" | "scale" | "opacity") { return base; }
            format!("({})*({:.8})+({:.8})", raw(clip, time, channel), factor.clamp(-10.0, 10.0), offset.clamp(-720.0, 720.0))
        }
    };
    match channel {
        "scale" => format!("clip(({value}),5,400)"),
        "opacity" => format!("clip(({value}),0,100)"),
        _ => value,
    }
}

pub struct TransformScope<'a> {
    pub item: &'a Clip,
    pub peers: &'a [Clip],
}

impl TransformScope<'_> {
    pub fn value(&self, time: &str, channel: &str) -> String {
        if channel == "opacity" { return local(self.item, time, channel); }
        let mut clip = self.item;
        let mut time = time.to_owned();
        let mut reference = format!("{:.8}", self.item.motion_parent_at.unwrap_or(0.0));
        let mut result = local(clip, &time, channel);
        let mut seen = vec![clip.id.as_str()];
        while seen.len() <= 8 {
            let Some(parent) = clip.motion_parent.as_deref()
                .filter(|id| !seen.contains(id)).and_then(|id| self.peers.iter().find(|peer| peer.id == id)) else { break; };
            let shift = clip.start - parent.start;
            let current = format!("clip(({time})+({shift:.8}),0,{:.8})", parent.length);
            let origin = format!("clip(({reference})+({shift:.8}),0,{:.8})", parent.length);
            let delta = if channel == "scale" {
                format!("({})/max(5,({}))", local(parent, &current, channel), local(parent, &origin, channel))
            } else {
                format!("({})-({})", local(parent, &current, channel), local(parent, &origin, channel))
            };
            result = if channel == "scale" { format!("({result})*({delta})") }
                else { format!("({result})+({delta})") };
            seen.push(&parent.id);
            clip = parent;
            time = current;
            reference = origin;
        }
        if channel == "scale" && seen.len() > 1 { format!("clip(({result}),5,400)") } else { result }
    }

    pub fn has_modifier(&self, channel: &str) -> bool {
        self.item.transform_expressions.contains_key(channel) || channel != "opacity" && self.item.motion_parent.is_some()
    }
}
