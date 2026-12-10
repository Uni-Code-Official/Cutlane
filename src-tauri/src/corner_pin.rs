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

pub fn append(keys: &[CornerKey], width: u32, height: u32, fps: u32, pads: bool, filters: &mut Vec<String>) {
    let Some(first) = keys.first() else { return; };
    let clock = format!("max(0,(on-1)/{fps})");
    let mut options = Vec::new();
    for corner in 0..4 {
        for (axis, name, dimension) in [(0, 'x', 'W'), (1, 'y', 'H')] {
            let mut parts = vec![(first.at, format!("{:.8}", first.corners[corner][axis]))];
            for pair in keys.windows(2) {
                let (from, to) = (&pair[0], &pair[1]);
                let value = from.corners[corner][axis];
                let rate = (to.corners[corner][axis] - value) / (to.at - from.at);
                parts.push((to.at, format!("({value:.8})+({rate:.8})*({clock}-{:.8})", from.at)));
            }
            parts.push((f64::INFINITY, format!("{:.8}", keys.last().unwrap().corners[corner][axis])));
            options.push(format!("{name}{corner}='2+({dimension}-4)*({})'", select_segment(&parts, &clock)));
        }
    }
    filters.push("format=yuva444p".into());
    if pads { filters.push(format!("pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black@0")); }
    filters.push("pad=iw+4:ih+4:2:2:color=black@0".into());
    filters.push(format!("perspective=sense=destination:eval=frame:{}", options.join(":")));
    filters.push(format!("crop={width}:{height}:2:2"));
}
