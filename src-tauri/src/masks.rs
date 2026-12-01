use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
pub struct Geometry {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    rotation: f64,
    feather: f64,
    expansion: f64,
    rounding: f64,
    opacity: f64,
}
#[derive(Deserialize, Serialize)]
pub struct Key {
    at: f64,
    #[serde(flatten)]
    geometry: Geometry,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Shape {
    Circle,
    Ellipse,
    Square,
    Rectangle,
    Diamond,
    Triangle,
    Split,
    Strip,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Operation {
    Intersect,
    Add,
    Subtract,
}

#[derive(Deserialize, Serialize)]
pub struct Mask {
    id: String,
    shape: Shape,
    enabled: bool,
    inverted: bool,
    operation: Operation,
    #[serde(flatten)]
    geometry: Geometry,
    #[serde(default)]
    keys: Vec<Key>,
    interpolation: Option<String>,
}

pub fn segment(mode: Option<&str>, clock: &str, from: f64, to: f64, a: f64, b: f64) -> String {
    if a == b || mode == Some("hold") {
        return format!("{a:.6}");
    }
    let offset = format!("(({clock}-{from:.6})/{:.9})", to - from);
    let blend = if mode == Some("smooth") {
        format!("(pow({offset},2)*(3-2*{offset}))")
    } else {
        offset
    };
    format!("({a:.6}+({:.8})*{blend})", b - a)
}

fn channel(mask: &Mask, read: fn(&Geometry) -> f64, min: f64, max: f64) -> String {
    let get = |g: &Geometry| read(g).clamp(min, max);
    let mut keys: Vec<_> = mask.keys.iter().filter(|key| key.at >= 0.0).collect();
    keys.sort_by(|a, b| a.at.total_cmp(&b.at));
    let (mut at, mut value) = (0.0, get(&mask.geometry));
    let mut parts = vec![];
    for key in keys {
        let next = get(&key.geometry);
        if key.at > at {
            parts.push((
                key.at,
                segment(mask.interpolation.as_deref(), "T", at, key.at, value, next),
            ));
        }
        at = key.at;
        value = next;
    }
    parts
        .into_iter()
        .rev()
        .fold(format!("{value:.6}"), |tail, (at, expr)| {
            format!("if(lt(T,{at:.6}),{expr},{tail})")
        })
}

fn sample(mask: &Mask, xs: f64, ys: f64) -> String {
    let x = channel(mask, |g| g.x, -100.0, 200.0);
    let y = channel(mask, |g| g.y, -100.0, 200.0);
    let w = channel(mask, |g| g.width, 1.0, 200.0);
    let h = if matches!(mask.shape, Shape::Circle | Shape::Square) {
        w.clone()
    } else {
        channel(mask, |g| g.height, 1.0, 200.0)
    };
    let rotation = channel(mask, |g| g.rotation, -360.0, 360.0);
    let feather = channel(mask, |g| g.feather, 0.0, 100.0);
    let expansion = channel(mask, |g| g.expansion, -100.0, 100.0);
    let opacity = channel(mask, |g| g.opacity, 0.0, 100.0);
    let distance = match mask.shape {
        Shape::Split => "ld(4)".to_owned(),
        Shape::Strip => "abs(ld(4))-ld(6)".to_owned(),
        Shape::Circle | Shape::Ellipse => {
            "(sqrt(pow(ld(3)/ld(5),2)+pow(ld(4)/ld(6),2))-1)*min(ld(5),ld(6))".to_owned()
        }
        Shape::Diamond => "(abs(ld(3))/ld(5)+abs(ld(4))/ld(6)-1)*min(ld(5),ld(6))".to_owned(),
        Shape::Triangle => {
            "max(ld(4)-ld(6),(abs(ld(3))/ld(5)-ld(4)/(2*ld(6))-.5)*min(ld(5),ld(6)))".to_owned()
        }
        Shape::Square | Shape::Rectangle => {
            let rounding = channel(mask, |g| g.rounding, 0.0, 100.0);
            format!("st(7,min(ld(5),ld(6))*({rounding})/100);st(8,abs(ld(3))-ld(5)+ld(7));\
                st(9,abs(ld(4))-ld(6)+ld(7));sqrt(pow(max(ld(8),0),2)+pow(max(ld(9),0),2))+min(max(ld(8),ld(9)),0)-ld(7)")
        }
    };
    let alpha = if mask.inverted { "1-ld(9)" } else { "ld(9)" };
    // Coordinates and angle occupy 0–2, local coordinates and radii occupy 3–6.
    // Rectangle distance and the common feather calculation reuse 7–9.
    format!("(st(0,((X+.5)/W-({x})/100)*{xs:.8});st(1,((Y+.5)/H-({y})/100)*{ys:.8});\
        st(2,({rotation})*PI/180);st(3,ld(0)*cos(ld(2))+ld(1)*sin(ld(2)));st(4,-ld(0)*sin(ld(2))+ld(1)*cos(ld(2)));\
        st(5,({w})/200);st(6,({h})/200);st(8,({distance})-({expansion})/100);st(7,({feather})/100);\
        st(9,if(gt(ld(7),0),clip(.5-ld(8)/ld(7),0,1),lte(ld(8),0)));({alpha})*({opacity})/100)")
}

pub fn graph(masks: &[Mask], width: u32, height: u32, fps: u32, duration: f64) -> Option<String> {
    let mut active = masks.iter().filter(|mask| mask.enabled);
    let first = active.next()?;
    let animated = masks
        .iter()
        .any(|mask| mask.enabled && !mask.keys.is_empty());
    let longest = width.max(height) as f64;
    let shortest = width.min(height) as f64;
    let size = if animated { 320.0 } else { 640.0 };
    let dim = |value: u32| (size * value as f64 / longest).round().max(2.0) as u32;
    let expr = |mask: &Mask| sample(mask, width as f64 / shortest, height as f64 / shortest);
    let first_value = expr(first);
    let mut value = if matches!(first.operation, Operation::Subtract) {
        format!("(1-{first_value})")
    } else {
        first_value
    };
    for next in active {
        let expr = expr(next);
        value = match next.operation {
            Operation::Intersect => format!("min({value},{expr})"),
            Operation::Add => format!("max({value},{expr})"),
            Operation::Subtract => format!("({value})*(1-{expr})"),
        };
    }
    let frames = ((duration * fps as f64).ceil() as u64).max(1);
    let source = format!(
        "nullsrc=s={}x{}:r={fps},format=gray",
        dim(width),
        dim(height)
    );
    let sequence = if animated {
        format!("trim=end_frame={frames},geq=lum='255*({value})'")
    } else {
        format!(
            "trim=end_frame=1,geq=lum='255*({value})',tpad=stop_mode=clone:stop={}",
            frames - 1
        )
    };
    Some(format!(
        "{source},{sequence},setrange=full,scale={width}:{height}:flags=bilinear,setsar=1"
    ))
}
