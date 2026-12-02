use serde::Deserialize;

#[derive(Deserialize)]
pub(crate) struct Geometry {
    x: String,
    y: String,
    shade: Option<String>,
    paint: Option<Paint>,
    samples: Option<Vec<[f64; 2]>>,
}

#[derive(Deserialize)]
struct Paint {
    rgb: [String; 3],
    alpha: String,
}

fn normalize(source: &str, time: &str, sample: f64) -> String {
    let mut output=String::new();
    let mut word=String::new();
    let flush=|output:&mut String, word:&mut String| {
        match word.as_str() {
            "u" => output.push_str("(X/W)"),
            "v" => output.push_str("(Y/H)"),
            "t" => { output.push('('); output.push_str(time); output.push(')'); }
            "q" => { output.push('('); output.push_str(&sample.to_string()); output.push(')'); }
            _ => output.push_str(word),
        }
        word.clear();
    };
    for character in source.chars() {
        if character.is_ascii_alphabetic() {
            word.push(character);
        } else {
            flush(&mut output,&mut word);
            output.push(character);
        }
    }
    flush(&mut output,&mut word);
    output
}

impl Geometry {
    pub(crate) fn camera(pan: [f64; 2], degrees: f64) -> Self {
        let [dx, dy] = pan;
        let turn = format!("{degrees}*PI/180");
        Self {
            x: format!("clip(.5+(u-.5)*cos({turn})+(v-.5)*sin({turn})+({dx}),0,.9999)"),
            y: format!("clip(.5+(v-.5)*cos({turn})-(u-.5)*sin({turn})+({dy}),0,.9999)"),
            shade: None,
            paint: None,
            samples: None,
        }
    }

    pub(crate) fn filter(&self, time: &str, strength: &str) -> String {
        let expression = strength;
        let strength = if expression.len() > 70 { "ld(8)" } else { expression };
        let tap_control = if expression.len() > 70 { format!("st(8,{expression});") } else { String::new() };
        let taps = self.samples.as_deref().unwrap_or(&[[1.0, 1.0]]);
        let positions = taps.iter().map(|&[sample, weight]| {
            let x = normalize(&self.x, time, sample);
            let y = normalize(&self.y, time, sample);
            let coords = format!("{tap_control}st(0,X+(({x})*W-X)*({strength}));st(1,Y+(({y})*H-Y)*({strength}))");
            (coords, weight)
        }).collect::<Vec<_>>();
        let sample = |channel: &str| {
            let read = if channel == "alpha" {
                "if(between(ld(0),0,W-1)*between(ld(1),0,H-1),alpha(ld(0),ld(1)),0)".to_owned()
            } else {
                format!("{channel}(ld(0),ld(1))")
            };
            positions.iter().map(|(coords, weight)| format!("({coords};{read})*{weight}"))
                .collect::<Vec<_>>().join("+")
        };
        let lighting=self.shade.as_ref().map_or_else(String::new,|value|
            format!("*(1+(({})-1)*({strength}))",normalize(value,time,1.0)));
        let color=|channel, index: usize| {
            let image=format!("clip(({}){lighting},0,255)",sample(channel));
            match &self.paint {
                Some(paint) => {
                    let mix=normalize(&paint.alpha,time,1.0);
                    let texel=normalize(&paint.rgb[index],time,1.0);
                    format!("{tap_control}st(2,clip(({mix})*({strength}),0,1));({image})*(1-ld(2))+255*clip({texel},0,1)*ld(2)")
                }
                None => image,
            }
        };
        let alpha=sample("alpha");
        format!("geq=r='{}':g='{}':b='{}':a='{alpha}'",color("r",0),color("g",1),color("b",2))
    }
}
