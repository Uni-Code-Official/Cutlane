use serde::Deserialize;

#[derive(Deserialize)]
pub(crate) struct Silhouette {
    color: String,
    layers: Vec<Layer>,
    drift: Option<f64>,
    bevel: Option<bool>,
}

#[derive(Deserialize)]
struct Layer {
    x: f64,
    y: f64,
    spread: f64,
    opacity: f64,
}

impl Silhouette {
    pub(crate) fn filter(&self) -> String {
        if self.bevel == Some(true) {
            let plate = "alpha(X,Y)/255";
            let light = format!("(.79*max(0,({plate})-alpha(X-.013*W,Y-.021*H)/255))");
            let dark = format!("(.76*max(0,({plate})-alpha(X+.013*W,Y+.021*H)/255))");
            let tone = |color, high, low| format!("clip({color}(X,Y)*(1-{light})*(1-{dark})+{high}*{light}+{low}*{dark},0,255)");
            return format!("geq=r='{}':g='{}':b='{}':a='alpha(X,Y)'",
                tone("r",255,20),tone("g",241,23),tone("b",207,42));
        }
        let swing = format!("(1+{}*sin(T*5))",self.drift.unwrap_or(0.0));
        let layers = self.layers.iter().map(|layer| {
            let x = format!("(X-W*{}*{swing})",layer.x);
            let y = format!("(Y-H*{}*{swing})",layer.y);
            let clear = |a: &str,b: &str| format!("if(between({a},0,W-1)*between({b},0,H-1),alpha({a},{b})/255,0)");
            let middle = clear(&x,&y);
            let alpha = if layer.spread > 0.0 {
                let xs = format!("W*{}",layer.spread);
                let ys = format!("H*{}",layer.spread);
                let wings = [(format!("{x}-{xs}"),y.clone()),(format!("{x}+{xs}"),y.clone()),
                    (x.clone(),format!("{y}-{ys}")),(x.clone(),format!("{y}+{ys}"))].into_iter()
                    .map(|(a,b)| clear(&a,&b)).collect::<Vec<_>>().join("+");
                format!("(.38*({middle})+.155*({wings}))")
            } else { middle };
            format!("*(1-{}*({alpha}))",layer.opacity)
        }).collect::<String>();
        let init = format!("st(0,alpha(X,Y)/255);st(1,1-1{layers});st(2,ld(0)+(1-ld(0))*ld(1))");
        let plane = |name,index:usize| {
            let pigment = u8::from_str_radix(&self.color[index*2+1..index*2+3],16).unwrap_or(0);
            format!("{init};({name}(X,Y)*ld(0)+{pigment}*(1-ld(0))*ld(1))/max(ld(2),.00001)")
        };
        format!("geq=r='{}':g='{}':b='{}':a='{init};255*ld(2)'",plane("r",0),plane("g",1),plane("b",2))
    }
}
