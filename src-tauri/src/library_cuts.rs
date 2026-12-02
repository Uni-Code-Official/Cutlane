use serde::Deserialize;
use std::{collections::HashMap, sync::OnceLock};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "lowercase")]
pub(crate) enum LibraryCut {
    Mask { shape: String, amount: f64, soft: f64 },
    Slide { x: f64, y: f64, push: bool, smooth: bool },
    Dip { color: String, hold: f64 },
    Blend { curve: String },
    Transform { curve: String, enter: Vec<[f64; 7]>, exit: Vec<[f64; 7]> },
}

pub(crate) fn lookup(kind: &str) -> Option<&'static LibraryCut> {
    static CUTS: OnceLock<HashMap<String, LibraryCut>> = OnceLock::new();
    CUTS.get_or_init(|| serde_json::from_str(include_str!("../../src/preset-cuts.json"))
        .expect("compiled preset transitions"))
        .get(kind)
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
        LibraryCut::Dip { hold, .. } => {
            let start = (1.0 + hold) / 2.0;
            format!("clip((({p})-{start})/(1-{start}),0,1)")
        }
        LibraryCut::Slide { .. } | LibraryCut::Transform { .. } => return None,
    };
    Some(format!("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*({alpha})'"))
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
