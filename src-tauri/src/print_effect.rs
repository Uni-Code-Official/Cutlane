use serde::Deserialize;

#[derive(Deserialize)]
pub(crate) struct Print {
    cells: f64,
    marks: String,
    paper: String,
    inks: Vec<Ink>,
    levels: Option<u32>,
    outline: Option<bool>,
}

#[derive(Deserialize)]
struct Ink {
    angle: f64,
    source: [f64; 3],
    color: Option<String>,
}

fn component(hex: &str, channel: usize) -> f64 {
    u8::from_str_radix(&hex[1+channel*2..3+channel*2],16).unwrap_or(255) as f64 / 255.0
}

impl Print {
    pub(crate) fn filter(&self, strength: &str) -> String {
        let spaces = self.inks.iter().map(|ink| {
            let (s,c) = ink.angle.to_radians().sin_cos();
            let x = format!("((X/W)*{c:.8}-(Y/H)*{s:.8}*.5625)*{}",self.cells);
            let y = format!("((X/W)*{s:.8}+(Y/H)*{c:.8}*.5625)*{}",self.cells);
            let jitter = |bin| format!(".4*(mod(sin((floor(ld(0))+{bin})*81.91+floor(ld(1))*127.1)*43758.5453,1)-.5)");
            let (dx,dy) = if self.marks == "stipple" { (jitter(0),jitter(17)) } else { ("0".into(),"0".into()) };
            let rank = match self.marks.as_str() {
                "grooves" => "2*abs(mod(ld(1)+.16*sin(ld(0)*.67),1)-.5)".to_owned(),
                "cross" => ".24+1.48*min(abs(ld(2)),abs(ld(3)))".to_owned(),
                "brush" => "clip(hypot(ld(2)*.65,ld(3)*2.4)*1.5+.08*sin(ld(0)*11+ld(1)*5),0,1)".to_owned(),
                _ => "clip(2*(ld(2)*ld(2)+ld(3)*ld(3)),0,1)".to_owned(),
            };
            let [r,g,b] = ink.source;
            let density = format!("1-({r}*r(X,Y)+{g}*g(X,Y)+{b}*b(X,Y))/255");
            format!("st(0,{x});st(1,{y});st(2,mod(ld(0),1)-.5-({dx}));st(3,mod(ld(1),1)-.5-({dy}));clip(({density}-({rank}))*34,0,1)")
        }).collect::<Vec<_>>();
        let sample = |plane, index| {
            let original = format!("{plane}(X,Y)");
            let pigment = self.levels.map(|n| format!("round(({original})*{}/255)/{}",n-1,n-1))
                .unwrap_or_else(|| format!("({original})/255"));
            let paper = component(&self.paper,index);
            let curve = self.inks.iter().zip(&spaces).map(|(ink,mask)| {
                let tone = ink.color.as_deref().map(|color| component(color,index).to_string()).unwrap_or_else(|| pigment.clone());
                format!("*(1-({mask})*(1-({tone})))")
            }).collect::<String>();
            let edge = if self.outline == Some(true) {
                format!("*(1-.79*clip((4*{original}-{plane}(X-1,Y)-{plane}(X+1,Y)-{plane}(X,Y-1)-{plane}(X,Y+1)-13)*.014,0,1))")
            } else { String::new() };
            format!("clip(({original})*(1-({strength}))+255*{paper}{curve}{edge}*({strength}),0,255)")
        };
        format!("geq=r='{}':g='{}':b='{}':a='alpha(X,Y)'",sample("r",0),sample("g",1),sample("b",2))
    }
}
