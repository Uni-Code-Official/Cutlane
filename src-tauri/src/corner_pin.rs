use serde::{Deserialize, Serialize};

type Quad = [[f64; 2]; 4];

#[derive(Deserialize, Serialize)]
pub struct CornerKey { at: f64, corners: Quad }

pub fn valid(keys: &[CornerKey], length: f64) -> bool {
    keys.len() <= 1000 && keys.windows(2).all(|pair| pair[0].at < pair[1].at) && keys.iter().all(|key| {
        let corners = [key.corners[0], key.corners[1], key.corners[3], key.corners[2]];
        (0.0..=length + 1e-6).contains(&key.at) && corners.iter().flatten().all(|value| (-0.5..=1.5).contains(value)) &&
            (0..4).all(|i| {
                let [[x, y], [bx, by], [cx, cy]] = [corners[i], corners[(i + 1) % 4], corners[(i + 2) % 4]];
                (bx - x) * (cy - by) - (by - y) * (cx - bx) > 0.00005
            })
    })
}

fn select_segment(parts: &[(f64, String)], clock: &str) -> String {
    if parts.len() == 1 { return parts[0].1.clone(); }
    let middle = parts.len() / 2;
    format!("if(lt({clock},{:.8}),{},{})", parts[middle - 1].0,
        select_segment(&parts[..middle], clock), select_segment(&parts[middle..], clock))
}

// The LGPL Windows media tools include geq but omit the perspective filter.
pub fn warp_filter(corners: &[String; 8]) -> String {
    let a = "ld(2)";
    let b = "ld(4)";
    let c = "ld(0)";
    let d = "ld(3)";
    let e = "ld(5)";
    let f = "ld(1)";
    let g = "ld(6)";
    let h = "ld(7)";
    let x = "((X+0.5)/W)";
    let y = "((Y+0.5)/H)";
    let dx1 = "(ld(2)-ld(6))";
    let dx2 = "(ld(4)-ld(6))";
    let dy1 = "(ld(3)-ld(7))";
    let dy2 = "(ld(5)-ld(7))";
    let sx = "(ld(0)-ld(2)-ld(4)+ld(6))";
    let sy = "(ld(1)-ld(3)-ld(5)+ld(7))";
    let determinant = format!("({dx1}*{dy2}-{dx2}*{dy1})");
    // Each filter slice keeps its own expression registers. Cache the homography once
    // per frame in each expression and keep the remaining slot for the denominator.
    let mut frame: Vec<String> = corners.iter().enumerate().map(|(i, point)| format!("st({i},{point})")).collect();
    frame.push(format!("st(8,({sx}*{dy2}-{dx2}*{sy})/{determinant})"));
    frame.push(format!("st(7,({dx1}*{sy}-{sx}*{dy1})/{determinant})"));
    frame.push("st(6,ld(8))".into());
    frame.push(format!("st(2,{a}*(1+{g})-{c})"));
    frame.push(format!("st(3,{d}*(1+{g})-{f})"));
    frame.push(format!("st(4,{b}*(1+{h})-{c})"));
    frame.push(format!("st(5,{e}*(1+{h})-{f})"));
    frame.push("st(9,N+1)".into());
    let frame = frame.join(";");
    let inverse_w = format!("({d}*{h}-{e}*{g})*{x}+({b}*{g}-{a}*{h})*{y}+{a}*{e}-{b}*{d}");
    let u = format!("((({e}-{f}*{h})*{x}+({c}*{h}-{b})*{y}+{b}*{f}-{c}*{e})/ld(8))");
    let v = format!("((({f}*{g}-{d})*{x}+({a}-{c}*{g})*{y}+{c}*{d}-{a}*{f})/ld(8))");
    let map = |channel: &str, outside: u8| format!(
        "if(eq(ld(9),N+1),0,{frame});st(8,{inverse_w});if(gt(abs(ld(8)),1e-10),if(between({u},0,1)*between({v},0,1),{channel}({u}*W-0.5,{v}*H-0.5),{outside}),{outside})"
    );
    format!("geq=lum='{}':cb='{}':cr='{}':a='{}'", map("lum", 16), map("cb", 128), map("cr", 128), map("alpha", 0))
}

pub fn append(keys: &[CornerKey], width: u32, height: u32, fps: u32, pads: bool, filters: &mut Vec<String>) {
    let Some(first) = keys.first() else { return; };
    let clock = format!("(N/{fps})");
    let options = std::array::from_fn(|i| {
        let (corner, axis) = (i / 2, i % 2);
        let mut parts = vec![(first.at, format!("{:.8}", first.corners[corner][axis]))];
        for pair in keys.windows(2) {
            let (from, to) = (&pair[0], &pair[1]);
            let value = from.corners[corner][axis];
            let rate = (to.corners[corner][axis] - value) / (to.at - from.at);
            parts.push((to.at, format!("({value:.8})+({rate:.8})*({clock}-{:.8})", from.at)));
        }
        parts.push((f64::INFINITY, format!("{:.8}", keys.last().unwrap().corners[corner][axis])));
        select_segment(&parts, &clock)
    });
    filters.push("format=yuva444p".into());
    if pads { filters.push(format!("pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black@0")); }
    filters.push(warp_filter(&options));
}
