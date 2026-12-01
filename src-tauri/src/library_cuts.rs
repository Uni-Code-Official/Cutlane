use serde::Deserialize;
use std::{collections::HashMap, sync::OnceLock};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "lowercase")]
pub(crate) enum LibraryCut {
    Mask { shape: String, amount: f64, soft: f64 },
    Slide { x: f64, y: f64, push: bool, smooth: bool },
    Dip { color: String, hold: f64 },
    Blend { curve: String },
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

fn rank(shape: &str, n: f64) -> String {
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
        _ => u.to_owned(),
    }
}

pub(crate) fn alpha(cut: &LibraryCut, duration: f64) -> Option<String> {
    let p = format!("clip(T/{duration:.6},0,1)");
    let alpha = match cut {
        LibraryCut::Mask { shape, amount, soft } => {
            let position = rank(shape, *amount);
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
        LibraryCut::Slide { .. } => return None,
    };
    Some(format!("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*({alpha})'"))
}
