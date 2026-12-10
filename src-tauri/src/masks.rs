use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Deserialize, Serialize)]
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
#[derive(Clone, Deserialize, Serialize)]
pub struct Key {
    at: f64,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    curves: BTreeMap<String, [f64; 2]>,
    #[serde(flatten)]
    geometry: Geometry,
}
#[derive(Clone, Deserialize, Serialize)]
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
    Custom,
}
#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Operation {
    Intersect,
    Add,
    Subtract,
}

#[derive(Clone, Deserialize, Serialize)]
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
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    points: Vec<[f64; 2]>,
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

pub fn bezier_segment(clock: &str, from: f64, to: f64, a: f64, b: f64, [first, second]: [f64; 2]) -> String {
    let t = format!("clip(({clock}-{from:.9})/{:.9},0,1)", to - from);
    let (first, second) = (first.clamp(0.0, 1.0), second.clamp(0.0, 1.0));
    format!("({a:.6}+({:.8})*(3*pow(1-{t},2)*{t}*{first:.8}+3*(1-{t})*pow({t},2)*{second:.8}+pow({t},3)))", b - a)
}

fn channel(mask: &Mask, channel: &str, read: fn(&Geometry) -> f64, min: f64, max: f64) -> String {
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
                key.curves.get(channel).map_or_else(|| segment(mask.interpolation.as_deref(), "T", at, key.at, value, next),
                    |handles| bezier_segment("T", at, key.at, value, next, *handles)),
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

fn polygon_distance(points: &[[f64; 2]]) -> String {
    let mut steps = vec!["st(7,1e6)".to_owned(), "st(9,0)".to_owned()];
    for (&[x, y], &[next_x, next_y]) in points.iter().zip(points.iter().cycle().skip(1)) {
        let u = format!("(ld(3)-({x:.7})*ld(5))");
        let v = format!("(ld(4)-({y:.7})*ld(6))");
        let dx = format!("({:.7}*ld(5))", next_x - x);
        let dy = format!("({:.7}*ld(6))", next_y - y);
        steps.push(format!(
            "st(0,clip(({u}*{dx}+{v}*{dy})/max(1e-20,{dx}*{dx}+{dy}*{dy}),0,1));\
             st(7,min(ld(7),pow({u}-ld(0)*{dx},2)+pow({v}-ld(0)*{dy},2)))"
        ));
        if y != next_y {
            steps.push(format!(
                "st(9,ld(9)+if(lt({v},0)-lt({v},{dy}),lt({u},{dx}*{v}/{dy}),0))"
            ));
        }
    }
    steps.push("(1-2*mod(ld(9),2))*sqrt(ld(7))".into());
    steps.join(";")
}

impl Mask {
    fn renders(&self) -> bool {
        self.enabled
            && (!matches!(self.shape, Shape::Custom) || (3..=48).contains(&self.points.len()))
    }
}

fn sample(mask: &Mask, xs: f64, ys: f64) -> String {
    let x = channel(mask, "x", |g| g.x, -100.0, 200.0);
    let y = channel(mask, "y", |g| g.y, -100.0, 200.0);
    let w = channel(mask, "width", |g| g.width, 1.0, 200.0);
    let h = if matches!(mask.shape, Shape::Circle | Shape::Square) {
        w.clone()
    } else {
        channel(mask, "height", |g| g.height, 1.0, 200.0)
    };
    let rotation = channel(mask, "rotation", |g| g.rotation, -360.0, 360.0);
    let feather = channel(mask, "feather", |g| g.feather, 0.0, 100.0);
    let expansion = channel(mask, "expansion", |g| g.expansion, -100.0, 100.0);
    let opacity = channel(mask, "opacity", |g| g.opacity, 0.0, 100.0);
    let distance = match mask.shape {
        Shape::Custom => polygon_distance(&mask.points),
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
            let rounding = channel(mask, "rounding", |g| g.rounding, 0.0, 100.0);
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

pub fn expanding(mask: &Mask, duration: f64) -> Mask {
    let mut expanding = mask.clone();
    let mut start = mask.geometry.clone();
    start.width = 1.0;
    start.height = 1.0;
    let mut end = mask.geometry.clone();
    end.width = 200.0;
    end.height = 200.0;
    expanding.geometry = start;
    expanding.keys = vec![
        Key { at:duration*0.64, geometry:mask.geometry.clone(), curves: BTreeMap::new() },
        Key { at:duration, geometry:end, curves: BTreeMap::new() },
    ];
    expanding.interpolation = Some("smooth".into());
    expanding
}

pub fn graph(masks: &[Mask], width: u32, height: u32, fps: u32, duration: f64) -> Option<String> {
    let mut active = masks.iter().filter(|mask| mask.renders());
    let first = active.next()?;
    let animated = masks
        .iter()
        .any(|mask| mask.renders() && !mask.keys.is_empty());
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
