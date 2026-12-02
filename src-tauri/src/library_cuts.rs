use serde::Deserialize;
use std::{collections::HashMap, sync::OnceLock};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "lowercase")]
pub(crate) enum LibraryCut {
    Mask { shape: String, amount: f64, soft: f64 },
    Slide { x: f64, y: f64, push: bool, smooth: bool },
    Dip { color: String, hold: f64 },
    Blend { curve: String },
    Luma { reverse: bool, soft: f64, span: f64, blend: f64, source: Option<String> },
    Edit { action: String },
    Mix { formula: String },
    Transform { curve: String, enter: Vec<[f64; 7]>, exit: Vec<[f64; 7]> },
    Grade { power: f64, curve: String, switch: String, look: CutLook },
    Field {
        effect: Option<String>,
        rate: f64,
        power: f64,
        fade: String,
        blur: Option<[u32; 2]>,
        pan: Option<[f64; 2]>,
        spin: Option<f64>,
        surfaces: Option<[super::spatial_effect::Geometry; 2]>,
        program: Option<String>,
        print: Option<String>,
        scene: Option<String>,
        audio: Option<String>,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CutLook {
    gain: Option<f64>,
    lift: Option<f64>,
    sat: Option<f64>,
    gamma: Option<f64>,
    contrast: Option<f64>,
    levels: Option<f64>,
    invert: Option<f64>,
    solarize: Option<f64>,
    threshold: Option<f64>,
    tint: Option<[f64; 3]>,
    wash: Option<String>,
    wash_strength: Option<f64>,
}

pub(crate) fn lookup(kind: &str) -> Option<&'static LibraryCut> {
    static CUTS: OnceLock<HashMap<String, LibraryCut>> = OnceLock::new();
    CUTS.get_or_init(|| serde_json::from_str(include_str!("../../src/preset-cuts.json"))
        .expect("compiled preset transitions"))
        .get(kind)
}

pub(crate) fn has_program(kind: &str) -> bool {
    matches!(lookup(kind), Some(LibraryCut::Field { program: Some(_), .. } | LibraryCut::Field { scene: Some(_), .. }))
}

pub(crate) fn edit(kind: &str) -> Option<&'static str> {
    match lookup(kind) {
        Some(LibraryCut::Edit { action }) => Some(action),
        _ => None,
    }
}

pub(crate) fn smooth(p: &str) -> String {
    format!("({p})*({p})*(3-2*({p}))")
}

fn rank(shape: &str, n: f64, progress: &str) -> String {
    let (x,y,u,v) = ("(2*X/W-1)", "(2*Y/H-1)", "(X/W)", "(Y/H)");
    let radius = format!("hypot({x},{y})");
    match shape {
        "angle" => format!("({u}+{v}*{n})/(1+{n})"),
        "clock" => format!("mod(atan2({x},-{y})/(2*PI)+1,1)"),
        "radial" => format!("{radius}/sqrt(2)"),
        "slats" => format!("mod({v}*{n},1)"),
        "slats-vertical" => format!("mod({u}*{n},1)"),
        "check" => format!("(mod(floor({u}*{n})+floor({v}*{n}),2)+mod({v}*{n},1))/2"),
        "grid" => format!("(floor({u}*{n})+floor({v}*{n})+mod({u}*{n},1))/(2*{n}-1)"),
        "noise" => {
            let (i,j) = (format!("floor({u}*{n})"), format!("floor({v}*{n})"));
            format!("mod({i}*73+{j}*151+{i}*{j}*61,251)/250")
        }
        "star" => format!("{radius}/(1.3+.36*cos({n}*atan2({x},-{y})))"),
        "heart" => format!("{radius}/(.98+.32*sin(atan2(-{y},{x}))+.23*cos(2*atan2(-{y},{x})))"),
        "torn" => format!("({u}+{n}*(1+.64*sin({v}*57)+.36*sin({v}*219)))/(1+2*{n})"),
        "shred" => format!("({v}+.155*mod(floor({u}*{n}),3))/1.31"),
        "split" => format!("abs({x})"),
        "center-y" => format!("abs({y})"),
        "edge" => format!("1-min(abs({x}),abs({y}))"),
        "polygon" => {
            let sector = format!("(2*PI/{n})");
            format!("{radius}*cos(mod(atan2({y},{x})+{sector}/2+2*PI,{sector})-{sector}/2)/sqrt(2)")
        }
        "dots" => format!("hypot(2*mod({u}*{n},1)-1,2*mod({v}*{n},1)-1)/sqrt(2)"),
        "brush" => format!("({u}+{n}*(1+sin({v}*300)*.21+sin({v}*1190)*.08-.66*mod(floor({v}*5)*3,5)/4))/(1+2*{n})"),
        "curtain" => format!("(abs({x})+{n}*(1+sin({v}*PI)*.68+sin({v}*3*PI)*.2))/(1+2*{n})"),
        "diamond" => format!("(abs({x})+abs({y}))/2"),
        "outside" => format!("1-{radius}/sqrt(2)"),
        "rotating" => {
            let angle = format!("(({progress})*PI/2)");
            format!("(abs({x}*cos({angle})+{y}*sin({angle}))+abs({y}*cos({angle})-{x}*sin({angle})))/2")
        }
        "blob" => format!("{radius}/(1.5+{n}*(.66*sin(3*atan2({y},{x}))+.34*cos(5*atan2({y},{x}))))"),
        "liquid" => format!("({v}+{n}*(1+.7*sin({u}*12+{progress}*9)+.3*cos({u}*31-{progress}*6)))/(1+2*{n})"),
        "ink" => format!("min(min(hypot({u}-.18,{v}-.35),hypot({u}-.65,{v}-.15)+.08),hypot({u}-.79,{v}-.73)+.14)*(1+.12*sin({u}*81)*sin({v}*67))/{n}"),
        _ => u.to_owned(),
    }
}

pub(crate) fn alpha(cut: &LibraryCut, duration: f64) -> Option<String> {
    let p = format!("clip(T/{duration:.6},0,1)");
    let alpha = match cut {
        LibraryCut::Mask { shape, amount, soft } => {
            let position = rank(shape, *amount, &p);
            let coverage = if *soft > 0.0 {
                format!("clip((({p})*(1+{soft})-({position}))/{soft},0,1)")
            } else {
                format!("lte(({position}),{p})")
            };
            format!("if(lte({p},0),0,if(gte({p},1),1,{coverage}))")
        }
        LibraryCut::Blend { curve } => if curve == "smooth" { smooth(&p) } else { p },
        LibraryCut::Grade { switch, .. } => match switch.as_str() {
            "cut" => format!("gte({p},.5)"),
            "late" => smooth(&format!("clip(({p}-.38)/.6,0,1)")),
            _ => smooth(&p),
        },
        LibraryCut::Field { fade, .. } => match fade.as_str() {
            "cut" => format!("gte({p},.5)"),
            "faces" => format!("gt({p},0)"),
            "late" => smooth(&format!("clip(({p}-.38)/.6,0,1)")),
            _ => smooth(&p),
        },
        LibraryCut::Dip { hold, .. } => {
            let start = (1.0 + hold) / 2.0;
            format!("clip((({p})-{start})/(1-{start}),0,1)")
        }
        LibraryCut::Slide { .. } | LibraryCut::Luma { .. } | LibraryCut::Edit { .. } | LibraryCut::Mix { .. }
        | LibraryCut::Transform { .. } => return None,
    };
    Some(format!("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*({alpha})'"))
}

pub(crate) fn matte_source(cut: &LibraryCut) -> Option<&str> {
    match cut {
        LibraryCut::Luma { source, .. } => source.as_deref(),
        _ => None,
    }
}

pub(crate) fn luma_matte(cut: &LibraryCut, start: f64, duration: f64) -> Option<String> {
    let LibraryCut::Luma { reverse, soft, span, blend, source } = cut else { return None; };
    let luma = if matches!(source.as_deref(),Some("alpha" | "tracked" | "logo")) {
        "alpha(X,Y)/255"
    } else {
        "(0.2126*r(X,Y)+0.7152*g(X,Y)+0.0722*b(X,Y))/255"
    };
    let sample = if *reverse { luma.to_owned() } else { format!("1-({luma})") };
    let threshold = format!(".5+(({sample})-.5)*{span}");
    let p = format!("clip((T-({start:.8}))/{duration:.8},0,1)");
    let opacity = format!("st(0,{p});255*if(lte(ld(0),0),0,if(gte(ld(0),1),1,({blend})*ld(0)+(1-({blend}))*clip((ld(0)*(1+{soft})-({threshold}))/{soft},0,1)))");
    Some(format!("format=gbrap,geq=r='{opacity}':g='{opacity}':b='{opacity}',format=gray"))
}

pub(crate) fn mix_filter(cut: &LibraryCut, start: f64, duration: f64) -> Option<String> {
    let LibraryCut::Mix { formula } = cut else { return None; };
    let p = format!("clip((T-({start:.8}))/{duration:.8},0,1)");
    let channels = [0.0,1.0,-1.0].into_iter().enumerate().map(|(plane, skew)| {
        let mix = if formula == "additive" {
            format!("A*pow(1-({p}),.66)+B*pow({p},.66)")
        } else {
            let mix = format!("clip(({p})+({skew})*.26*sin(PI*({p})),0,1)");
            format!("A*(1-({mix}))+B*({mix})")
        };
        format!("c{plane}_expr='clip({mix},0,255)'")
    }).collect::<Vec<_>>().join(":");
    Some(format!("blend={channels}:c3_expr='A':eof_action=pass:repeatlast=0"))
}

pub(crate) fn color_filter(cut: &LibraryCut, duration: f64, start: f64) -> Option<String> {
    let LibraryCut::Grade { power, curve, look, .. } = cut else { return None; };
    let p = "ld(0)";
    let wave = format!("sin(PI*{p})");
    let phase = match curve.as_str() {
        "flash" => format!("if(between({p},.44,.66),1,0)"),
        "strobe" => format!("{wave}*(.16+.84*pow(abs(cos(PI*3*({p}-.1))),7))"),
        "flicker" => format!("{wave}*(.27+.73*pow(cos(PI*2.3*{p}),2))"),
        "pulse" => format!("{wave}*(.4+.6*pow(sin(PI*2*{p}),2))"),
        "attack" => format!("max(0,1-abs({p}-.48)*if(lt({p},.48),2.25,2.0))"),
        _ => wave,
    };
    let init = format!("st(0,clip((T-({start:.8}))/{duration:.8},0,1));st(1,pow(clip({phase},0,1),{power}))");
    let amount = "ld(1)";
    let wash = look.wash.as_deref().and_then(|color| u32::from_str_radix(color,16).ok());
    let channel = |name, i| {
        let sat = look.sat.unwrap_or(0.0);
        let gain = look.gain.unwrap_or(0.0);
        let lift = look.lift.unwrap_or(0.0);
        let contrast = look.contrast.unwrap_or(0.0);
        let gamma = look.gamma.unwrap_or(0.0);
        let ink = look.tint.unwrap_or([1.0; 3])[i];
        let raw = format!("{name}(X,Y)/255");
        let mixed = format!("{raw}*(1-{sat}*{amount})+(0.2126*r(X,Y)+0.7152*g(X,Y)+0.0722*b(X,Y))/255*{sat}*{amount}");
        let mut ops = format!("{init};st(2,{mixed});st(2,clip(pow(clip((ld(2)-.5)*(1+{contrast}*{amount})+.5,0,1),pow(2,{gamma}*{amount}))*pow(2,{gain}*{amount})+({lift})*{amount},0,1))");
        if let Some(levels) = look.levels {
            ops.push_str(&format!(";st(2,ld(2)*(1-{amount})+round(ld(2)*({levels}-1))/({levels}-1)*{amount})"));
        }
        if let Some(threshold) = look.threshold {
            ops.push_str(&format!(";st(2,ld(2)*(1-{amount})+gte(ld(2),{threshold})*{amount})"));
        }
        if let Some(level) = look.solarize {
            ops.push_str(&format!(";st(2,if(gte(ld(2),1-{}*{amount}),ld(2)+(1-2*ld(2))*{amount},ld(2)))",1.0-level));
        }
        if let Some(invert) = look.invert {
            ops.push_str(&format!(";st(2,ld(2)+(1-2*ld(2))*{invert}*{amount})"));
        }
        ops.push_str(&format!(";st(2,ld(2)*(1+({})*{amount}))", ink-1.0));
        if let Some(color) = wash {
            let plate = ((color >> ((2-i)*8)) & 255) as f64 / 255.0;
            let opacity = look.wash_strength.unwrap_or(0.0);
            ops.push_str(&format!(";st(2,ld(2)*(1-{opacity}*{amount})+{plate}*{opacity}*{amount})"));
        }
        format!("{ops};255*clip(ld(2),0,1)")
    };
    let end = start + duration;
    Some(format!("geq=r='{}':g='{}':b='{}':a='alpha(X,Y)':enable='gte(t,{start:.6})*lt(t,{end:.6})'",
        channel("r", 0), channel("g", 1), channel("b", 2)))
}


fn animated(keys: &[[f64; 7]], field: usize, progress: &str, eased: bool) -> String {
    let final_value = keys[keys.len() - 1][field];
    if keys.iter().all(|key| key[field] == final_value) {
        return final_value.to_string();
    }
    keys.windows(2).rev().fold(final_value.to_string(), |after, pair| {
        let (from, to) = (pair[0], pair[1]);
        let (start, end) = (from[0], to[0]);
        let phase = format!("clip((({progress})-{start})/({end}-{start}),0,1)");
        let phase = if eased { smooth(&phase) } else { phase };
        let delta = to[field] - from[field];
        let before = format!("({}+({delta})*({phase}))", from[field]);
        format!("if(lt({progress},{end}),{before},{after})")
    })
}

pub(crate) fn transform(
    cut: &LibraryCut, duration: f64, start: f64, outgoing: bool, width: u32, height: u32,
) -> Option<String> {
    let LibraryCut::Transform { curve, enter, exit } = cut else { return None; };
    let keys = if outgoing { exit } else { enter };
    if keys.is_empty() { return None; }
    let field = |i| animated(keys, i, "ld(2)", curve == "smooth");
    let (scale_x, scale_y, turn, x, y, alpha) = (field(1),field(2),field(3),field(4),field(5),field(6));
    let coords = format!(
        "st(2,clip((T-({start:.6}))/{duration:.6},0,1));st(3,({turn})*PI/180);st(4,cos(ld(3)));st(5,sin(ld(3)));st(6,X-W/2-({x})*{width}/100);st(7,Y-H/2-({y})*{height}/100);st(0,(ld(6)*ld(4)+ld(7)*ld(5))/max(.01,{scale_x})+W/2);st(1,(-ld(6)*ld(5)+ld(7)*ld(4))/max(.01,{scale_y})+H/2)"
    );
    let plane = |name| format!("{coords};{name}(ld(0),ld(1))");
    let matte = format!("{coords};if(between(ld(0),0,W-1)*between(ld(1),0,H-1),alpha(ld(0),ld(1))*({alpha}),0)");
    let end = start + duration;
    Some(format!("geq=r='{}':g='{}':b='{}':a='{matte}':enable='between(t,{start:.6},{end:.6})'",plane("r"),plane("g"),plane("b")))
}
