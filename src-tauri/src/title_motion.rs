use serde::{Deserialize, Serialize};
use std::{borrow::Cow, collections::HashMap, sync::OnceLock};
use unicode_segmentation::UnicodeSegmentation;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Settings {
    pub id: String,
    strength: Option<f64>,
    speed: Option<f64>,
    stagger: Option<f64>,
    delay: Option<f64>,
    order: Option<String>,
    seed: Option<u16>,
    reverse: Option<bool>,
    amount: Option<f64>,
    tint: Option<String>,
    cursor: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    parameters: Option<HashMap<String, serde_json::Value>>,
}

#[cfg(test)]
mod tests {
    use super::type_ends;

    #[test]
    fn typed_text_keeps_joined_and_combining_units_intact() {
        for value in ["क्ष", "مَرْحَبًا", "ก้", "👨‍👩‍👧‍👦", "🇮🇳", "a\u{0301}"] {
            assert_eq!(type_ends(value, "characters"), vec![value.len()], "{value}");
        }
        assert_eq!(type_ends("Hello\nWorld", "lines"), vec![6, 11]);
    }
}

#[derive(Deserialize)]
struct Adjustment {
    key: String,
    default: f64,
    min: f64,
    max: f64,
}

#[derive(Deserialize)]
struct Profile {
    seconds: f64,
    unit: String,
    stagger: f64,
    ease: String,
    phase: String,
    tracks: HashMap<String, Vec<[f64; 2]>>,
    shape: Option<String>,
    direction: Option<String>,
    adjust: Option<Adjustment>,
    style: Option<String>,
    color: Option<String>,
    typing: Option<String>,
    cursor: Option<bool>,
    renderer: Option<String>,
    backdrop: Option<String>,
}

fn profiles() -> &'static HashMap<String, Profile> {
    static PROFILES: OnceLock<HashMap<String, Profile>> = OnceLock::new();
    PROFILES.get_or_init(|| serde_json::from_str(include_str!("../../src/text-animations.json"))
        .expect("compiled text animations"))
}

pub(crate) fn canvas_title(settings: &Settings) -> bool {
    profiles().get(&settings.id).is_some_and(|profile| profile.renderer.as_deref() == Some("canvas"))
}

pub(crate) fn backdrop(settings: &Settings) -> Option<&'static str> {
    profiles().get(&settings.id)?.backdrop.as_deref()
}

pub(crate) type TextStage<'a> = (Cow<'a, str>, f64, Option<f64>, Option<bool>);

fn type_ends(text: &str, mode: &str) -> Vec<usize> {
    let mut bytes = 0;
    let mut ends = Vec::new();
    if mode == "lines" {
        for line in text.split_inclusive('\n') {
            bytes += line.len();
            ends.push(bytes);
        }
    } else {
        for token in text.split_word_bounds() {
            // Native shaping can join Arabic and Syriac across grapheme boundaries.
            let joined = token.chars().any(|glyph| matches!(glyph as u32,
                0x0600..=0x08ff | 0xfb50..=0xfdff | 0xfe70..=0xfeff));
            if joined {
                bytes += token.len();
                ends.push(bytes);
            } else {
                for cluster in token.graphemes(true) {
                    bytes += cluster.len();
                    ends.push(bytes);
                }
            }
        }
    }
    ends
}

pub(crate) struct Motion<'a> {
    settings: &'a Settings,
    profile: &'static Profile,
    length: f64,
    ink: Option<&'static str>,
}

impl<'a> Motion<'a> {
    pub fn new(settings: &'a Settings, length: f64, reduced: bool) -> Option<Self> {
        let profiles = profiles();
        let original = profiles.get(&settings.id)?;
        let profile = if reduced {
            let id = if original.phase == "exit" { "ta013" } else { "ta001" };
            &profiles[id]
        } else { original };
        Some(Self { settings, profile, length, ink: original.color.as_deref() })
    }

    pub fn has(&self, field: &str) -> bool {
        self.strength() > 0.0 && self.profile.tracks.contains_key(field)
    }

    pub fn line_units(&self) -> bool { self.profile.unit == "line" }
    pub fn types_text(&self) -> bool { self.strength() > 0.0 && self.profile.typing.is_some() }
    pub fn style(&self) -> Option<&str> { self.profile.style.as_deref() }
    pub fn halo_size(&self) -> f64 {
        if self.profile.adjust.as_ref().is_some_and(|adjust| adjust.key == "glow") {
            self.amount().unwrap_or(100.0) / 100.0
        } else { 1.0 }
    }
    pub fn tint(&self) -> Option<&str> {
        self.settings.tint.as_deref().and_then(super::hex)
            .or_else(|| self.ink.and_then(super::hex))
    }

    fn strength(&self) -> f64 { self.settings.strength.unwrap_or(1.0).clamp(0.0, 2.0) }

    fn amount(&self) -> Option<f64> {
        let adjust = self.profile.adjust.as_ref()?;
        Some(self.settings.amount.unwrap_or(adjust.default).clamp(adjust.min, adjust.max))
    }

    pub fn typing_steps<'t>(&self, text: &'t str) -> Option<Vec<TextStage<'t>>> {
        let mode = self.profile.typing.as_deref().filter(|_| self.types_text())?;
        let ends = type_ends(text, mode);
        let count = ends.len();
        let speed = self.settings.speed.unwrap_or(1.0).clamp(0.25, 4.0);
        let delay = self.settings.delay.unwrap_or(0.0).clamp(0.0, 10.0);
        let seconds = self.profile.seconds / speed;
        let fit = ((self.length - 0.5).max(0.0) / (delay + seconds * count as f64)).min(1.0);
        if count == 0 || fit <= 0.000001 {
            return Some(vec![(Cow::Borrowed(text), 0.0, None, None)]);
        }
        let cursor = if self.profile.cursor == Some(true) {
            match self.settings.cursor.as_deref() {
                Some("none") => None,
                Some("block") => Some('▮'),
                Some("underline") => Some('_'),
                Some("bar") => Some('▏'),
                _ if mode == "lines" => Some('▮'),
                _ => Some('▏'),
            }
        } else { None };
        let group = count.div_ceil(200).max(1);
        let steps = count.div_ceil(group);
        let mut output = Vec::with_capacity(2 * steps + 2);
        let time = |index: usize| (delay + seconds * index.min(count) as f64) * fit;
        for step in 0..=steps {
            let size = (step * group).min(count);
            let prefix = if size == 0 { "" } else { &text[..ends[size - 1]] };
            let from = if step == 0 { 0.0 } else { time(size) };
            let until = (step < steps).then(|| time(size + group));
            output.push((Cow::Borrowed(prefix), from, until, cursor.map(|_| false)));
            if let Some(mark) = cursor {
                let mut value = prefix.to_owned();
                value.push(mark);
                output.push((Cow::Owned(value), from, until, Some(true)));
            }
        }
        Some(output)
    }

    fn rank(&self, index: usize, count: usize) -> usize {
        let order = self.settings.order.as_deref();
        if order == Some("reverse") { return count - 1 - index; }
        let seed = self.settings.seed.unwrap_or(0) as u64;
        let priority = |item: usize| match order {
            Some("center") => (2 * item).abs_diff(count - 1) as u64,
            Some("random") => {
                let item = item as u64;
                (item * 421 + item * item * 733 + seed * (1 + 179 * item)) % 65521
            }
            _ => item as u64,
        };
        let rank = (priority(index), index);
        (0..count).filter(|&item| (priority(item), item) < rank).count()
    }

    pub fn phase(&self, clock: &str, index: usize, count: usize) -> String {
        let seconds = self.profile.seconds / self.settings.speed.unwrap_or(1.0).clamp(0.25, 4.0);
        let stagger = self.settings.stagger.unwrap_or(self.profile.stagger).clamp(0.0, 2.0);
        let delay = self.settings.delay.unwrap_or(0.0).clamp(0.0, 10.0);
        let hold = (self.length - 0.5).max(0.0);
        let total = seconds + delay + stagger * count.saturating_sub(1) as f64;
        let fit = (hold / total).min(1.0);
        let unit_delay = fit * (delay + stagger * self.rank(index, count.max(1)) as f64);
        let exit = self.profile.phase == "exit";
        let start = if exit { self.length - total * fit } else { 0.0 };
        let age = format!("(({clock})-({:.8}))", start + unit_delay);
        let p = if self.profile.phase == "loop" {
            format!("if(gte({age},0)*lt({clock},{hold:.8}),mod({age},{seconds:.8})/{seconds:.8},0)")
        } else if fit <= 0.000001 {
            if exit { "0".into() } else { "1".into() }
        } else {
            format!("clip({age}/{:.8},0,1)", seconds * fit)
        };
        match self.profile.ease.as_str() {
            "in" => format!("pow({p},3)"),
            "out" => format!("(1-pow(1-({p}),3))"),
            "smooth" => format!("({p})*({p})*(3-2*({p}))"),
            _ => p,
        }
    }

    pub fn field(&self, name: &str, phase: &str, rest: f64) -> String {
        let Some(track) = self.profile.tracks.get(name).filter(|track| !track.is_empty()) else {
            return rest.to_string();
        };
        let direction = self.settings.reverse == Some(true) &&
            (name == "travel" || name == "tilt" || name == "y" && self.profile.direction.as_deref() == Some("vertical"));
        let value = |raw: f64| {
            let mut factor = self.strength() * if direction { -1.0 } else { 1.0 };
            if let (Some(adjust), Some(amount)) = (&self.profile.adjust, self.amount()) {
                if adjust.key == name && name != "glow" {
                    factor *= if name == "scale" && raw < 1.0 { 1.0 }
                        else if name == "scale" && adjust.default >= 100.0 { (amount - 100.0) / (adjust.default - 100.0) }
                        else { amount / adjust.default };
                } else if adjust.key == "impact" && matches!(name, "x" | "shadow") {
                    factor *= amount / 100.0;
                }
            }
            rest + (raw - rest) * factor
        };
        track.windows(2).rev().fold(value(track[track.len() - 1][1]).to_string(), |tail, pair| {
            let (at, from) = (pair[0][0], value(pair[0][1]));
            let (end, to) = (pair[1][0], value(pair[1][1]));
            if from == to {
                format!("if(lt({phase},{end}),{from},{tail})")
            } else {
                format!("if(lt({phase},{end}),{from}+({})*clip((({phase})-{at})/{},0,1),{tail})", to - from, end - at)
            }
        })
    }

    fn matte(&self, phase: &str, height: f64) -> Option<String> {
        if self.strength() == 0.0 { return None; }
        let p = format!("({phase})");
        let x = if self.settings.reverse == Some(true) { "1-X/W" } else { "X/W" };
        let coverage = match self.profile.shape.as_deref()? {
            "baseline" => format!("if(gte({p},1),1,lte(Y/H,{}))", 0.5 + height * 0.575 * self.amount().unwrap_or(100.0) / 100.0),
            "wipe" => {
                let softness = self.amount().unwrap_or(0.0) / 100.0;
                let edge = if softness > 0.0 { format!("clip(({p}*(1+{softness})-({x}))/{softness},0,1)") }
                    else { format!("lte({x},{p})") };
                let wipe = format!("if(lte({p},0),0,if(gte({p},1),1,{edge}))");
                if self.profile.phase == "exit" { format!("1-({wipe})") } else { wipe }
            }
            "scanlines" => "if(lt(mod(Y/H,.004),.0024),1,.44)".to_owned(),
            "spot" => {
                let radius = format!("(.05+.95*{}*{p})", self.amount().unwrap_or(100.0) / 100.0);
                let center = format!("(.05+.9*{p})");
                format!("if(gte({p},1),1,clip((1-hypot((X/W-{center})/{radius},(Y/H-.5)/(1.5*{radius})))/.25,0,1))")
            }
            _ => return None,
        };
        Some(format!("alpha(X,Y)*({coverage})"))
    }

    pub fn filters(&self, start: f64, from: f64, to: f64, font: f64, height: u32) -> Vec<String> {
        let clock = format!("(T-({start:.8}))");
        let phase = self.phase(&clock, 0, 1);
        let mut filters = Vec::new();
        if self.has("width") || self.has("tilt") {
            let width = self.field("width", "ld(2)", 1.0);
            let tilt = self.field("tilt", "ld(2)", 0.0);
            let top = self.profile.direction.as_deref() == Some("hinge") && self.settings.reverse == Some(true);
            let anchor = 0.5 + font * if top { -0.575 } else { 0.575 };
            let coords = format!("st(2,{phase});st(3,clip({tilt},-90,90)*PI/180);st(4,sin(ld(3)));st(5,Y-H*{anchor});st(6,max(.006,cos(ld(3))));st(7,ld(6)+ld(5)*ld(4)/(.36*H));st(8,if(gt(ld(7),.0001),ld(5)/ld(7),2*H));st(0,W/2+(X-W/2)*(1-ld(8)*ld(4)/(.36*H))/max(.01,{width}));st(1,H*{anchor}+ld(8))");
            let sample = |channel| format!("{coords};{channel}(ld(0),ld(1))");
            let alpha = format!("{coords};if(between(ld(0),0,W-1)*between(ld(1),0,H-1),alpha(ld(0),ld(1)),0)");
            filters.push(format!("format=gbrap,geq=r='{}':g='{}':b='{}':a='{alpha}'", sample("r"), sample("g"), sample("b")));
        }
        if let Some(matte) = self.matte(&phase, font) {
            filters.push(format!("format=gbrap,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='{matte}'"));
        }
        if self.profile.shape.as_deref() == Some("shine") && self.strength() > 0.0 {
            let angle = self.amount().unwrap_or(22.0).to_radians().tan();
            let gain = (0.85 * self.strength()).min(1.0);
            let light = format!("max(0,1-abs((X/W+({angle})*(Y/H-.5))-(({phase})*1.32-.16))/.14)*{gain}");
            let channel = |c| format!("{c}(X,Y)+(255-{c}(X,Y))*({light})");
            filters.push(format!("format=gbrap,geq=r='{}':g='{}':b='{}':a='alpha(X,Y)'", channel("r"), channel("g"), channel("b")));
        }
        if self.has("blur") {
            let blur = self.field("blur", &self.phase(&format!("(t-({start:.8}))"), 0, 1), 0.0);
            let max_blur = self.amount().unwrap_or(8.0) * self.strength();
            if max_blur > 0.001 {
                filters.push("format=gbrap,premultiply=inplace=1".to_owned());
                for step in 1..=5 {
                    let lower = max_blur * (step as f64 - 0.5) / 5.0;
                    let upper = max_blur * (step as f64 + 0.5) / 5.0;
                    let sigma = height as f64 * max_blur * step as f64 / 5400.0;
                    filters.push(format!("gblur=sigma={sigma:.8}:steps=2:enable='gte(t,{from:.8})*lt(t,{to:.8})*gte({blur},{lower:.8})*lt({blur},{upper:.8})'"));
                }
                filters.push("unpremultiply=inplace=1".to_owned());
            }
        }
        filters
    }
}
