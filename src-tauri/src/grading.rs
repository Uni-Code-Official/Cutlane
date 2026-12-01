use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
pub struct Grade {
    id: String,
    pub enabled: bool,
    lift: [f64; 3],
    gamma: [f64; 3],
    gain: [f64; 3],
    exposure: f64,
    contrast: Option<f64>,
    temperature: Option<f64>,
    tint: Option<f64>,
    saturation: f64,
    hue: f64,
    curves: Curves,
}

#[derive(Deserialize, Serialize)]
struct Curves {
    all: Vec<[f64; 2]>,
    red: Vec<[f64; 2]>,
    green: Vec<[f64; 2]>,
    blue: Vec<[f64; 2]>,
}

fn curve(points: &[[f64; 2]], input: &str) -> String {
    if points.is_empty() {
        return input.to_owned();
    }
    let mut anchors = vec![[0.0, 0.0]];
    anchors.extend(
        points
            .iter()
            .take(12)
            .copied()
            .filter(|[x, y]| *x > 0.0 && *x < 1.0 && (0.0..=1.0).contains(y)),
    );
    anchors.sort_by(|a, b| a[0].total_cmp(&b[0]));
    anchors.dedup_by(|a, b| (a[0] - b[0]).abs() < 0.00001);
    anchors.push([1.0, 1.0]);
    let mut result = String::from("1");
    for pair in anchors.windows(2).rev() {
        let [[a, b], [x, y]] = [pair[0], pair[1]];
        let slope = (y - b) / (x - a);
        let segment = format!("{b:.7}+({input}-{a:.7})*{slope:.7}");
        result = if x == 1.0 {
            segment
        } else {
            format!("if(lte({input},{x:.7}),{segment},{result})")
        };
    }
    result
}

fn matrix(values: [[f64; 3]; 3]) -> String {
    let labels = [["rr", "rg", "rb"], ["gr", "gg", "gb"], ["br", "bg", "bb"]];
    let mut terms = Vec::new();
    for row in 0..3 {
        for column in 0..3 {
            terms.push(format!(
                "{}={:.7}",
                labels[row][column],
                values[row][column].clamp(-2.0, 2.0)
            ));
        }
    }
    format!("colorchannelmixer={}", terms.join(":"))
}

pub fn filters(grades: &[Grade]) -> Vec<String> {
    let mut filters = Vec::new();
    for grade in grades.iter().filter(|item| item.enabled) {
        let exposure = 2_f64.powf(grade.exposure.clamp(-4.0, 4.0));
        let contrast = grade.contrast.unwrap_or(1.0).clamp(0.25, 2.5);
        let temp = grade.temperature.unwrap_or_default().clamp(-1.0, 1.0) * 0.25;
        let tint = grade.tint.unwrap_or_default().clamp(-1.0, 1.0) * 0.2;
        let balance = [1.0 + temp, 1.0 - tint, 1.0 - temp];
        let curves = [&grade.curves.red, &grade.curves.green, &grade.curves.blue];
        let lut = (0..3).map(|index| {
            let lift = grade.lift[index].clamp(-0.5, 0.5);
            let gamma = grade.gamma[index].clamp(0.1, 3.0).recip();
            let gain = grade.gain[index].clamp(0.1, 3.0);
            let master = curve(&grade.curves.all, "ld(0)");
            let channel = curve(curves[index], "ld(1)");
            let name = ["r", "g", "b"][index];
            let exposure = exposure * balance[index];
            format!("{name}='st(0,clip(pow(clip(((val/maxval-0.5)*{contrast:.7}+0.5)*{exposure:.7}+{lift:.7},0,1),{gamma:.7})*{gain:.7},0,1));st(1,clip({master},0,1));maxval*clip({channel},0,1)'")
        }).collect::<Vec<_>>();
        filters.push("format=rgba".into());
        filters.push(format!("lutrgb={}", lut.join(":")));
        let s = grade.saturation.clamp(0.0, 2.0);
        if (s - 1.0).abs() > 0.0001 {
            let weights = [0.213, 0.715, 0.072];
            filters.push(matrix(std::array::from_fn(|row| {
                std::array::from_fn(|column| {
                    (1.0 - s) * weights[column] + if row == column { s } else { 0.0 }
                })
            })));
        }
        let angle = grade.hue.clamp(-180.0, 180.0).to_radians();
        if angle.abs() > 0.0001 {
            let (sin, cos) = angle.sin_cos();
            let base = [0.213, 0.715, 0.072];
            let offsets = [
                [-0.213, -0.715, 0.928],
                [0.143, 0.140, -0.283],
                [-0.787, 0.715, 0.072],
            ];
            filters.push(matrix(std::array::from_fn(|row| {
                std::array::from_fn(|column| {
                    base[column]
                        + cos * ((if row == column { 1.0 } else { 0.0 }) - base[column])
                        + sin * offsets[row][column]
                })
            })));
        }
    }
    filters
}
