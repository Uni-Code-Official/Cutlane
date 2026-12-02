type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Plate = HTMLCanvasElement | OffscreenCanvas | HTMLImageElement;
type CutControl = { key:string; label:string; default:number|string; min?:number; max?:number; step?:number };
const controls:Record<string,CutControl> = {
  "flash-dip": {key:"color",label:"Flash color",default:"#ffffff"},
  "radial-through": {key:"amount",label:"Outgoing scale (%)",default:300,min:130,max:450},
  "spin-blur": {key:"angle",label:"Angle (°)",default:90,min:-240,max:240},
  "glitch-switch": {key:"amount",label:"Intensity (%)",default:75,min:0,max:100},
  "double-doors": {key:"count",label:"Doors",default:2,min:2,max:6},
  "pixelate": {key:"size",label:"Block size (px)",default:64,min:8,max:196},
  "zoom-punch": {key:"amount",label:"Outgoing scale (%)",default:160,min:110,max:300},
  "slice-slide": {key:"count",label:"Slices",default:6,min:2,max:24},
  "tri-shatter": {key:"count",label:"Shard count",default:48,min:8,max:160},
};
export const cutStyleControl=(mode?:string)=>mode ? controls[mode] : undefined;
const unit=(n:number)=>Math.max(0,Math.min(1,n));
const rand=(n:number)=>{const x=Math.sin(n*23.191+89.78)*43758.5453;return x-Math.floor(x);};
const ease=(p:number)=>unit(p)**2*(3-2*unit(p));
type Settings = Record<string,number|string>|undefined;

function draw(ctx:Context,image:Plate,w:number,h:number,scale:number,angle=0,opacity=1) {
  ctx.save();ctx.globalAlpha=unit(opacity);ctx.translate(w/2,h/2);ctx.rotate(angle);
  ctx.drawImage(image,-w*scale/2,-h*scale/2,w*scale,h*scale);ctx.restore();
}

export function createCutStylePainter() {
  const paper=document.createElement("canvas");
  const buffer=paper.getContext("2d")!;
  return (ctx:Context,mode:string,p:number,first:Plate,second:Plate,width:number,height:number,options:Settings,time:number,fps:number)=>{
    const spec=controls[mode];
    if(!spec) return false;
    const choice=options?.[spec.key];
    const setting=typeof choice==="number" && Number.isFinite(choice) ? Math.min(spec.max!,Math.max(spec.min!,choice)) : Number(spec.default);
    const w=width,h=height,q=ease(p),wave=Math.sin(Math.PI*p);
    if(mode==="flash-dip") {
      draw(ctx,p<.34?first:second,w,h,1);
      ctx.save();ctx.fillStyle=typeof choice==="string" && /^#[0-9a-f]{6}$/i.test(choice) ? choice : "#ffffff";
      ctx.globalAlpha=p<.34?ease(p/.34):(1-(p-.34)/.66)**1.9;ctx.fillRect(0,0,w,h);ctx.restore();
    } else if(mode==="radial-through" || mode==="spin-blur" || mode==="zoom-punch") {
      const spin=mode==="spin-blur";
      const scale=spin?1+.45*q:1+(setting/100-1)*q;
      const incoming=mode==="radial-through"? .30+.70*q:mode==="zoom-punch"?1.2-.20*q:.70+.3*q;
      const angle=spin?setting*Math.PI/180:0;
      draw(ctx,first,w,h,scale,angle*q);
      const blur=wave**2;
      if(spin) ctx.filter="blur("+(blur*w*.025)+"px)";
      else for(let i=1;i<=6;i++) draw(ctx,first,w,h,scale*(1-.10*i*blur),0,blur*.105);
      draw(ctx,second,w,h,incoming,-angle*(1-q),ease((p-.30)/.56));
      ctx.filter="none";
    } else if(mode==="glitch-switch") {
      const source=p<.5?first:second,num=12,tick=Math.floor(time*fps/2);
      const strength=wave*setting/100;
      draw(ctx,source,w,h,1);
      for(let i=0;i<num;i++){
        const h1=h/num,x=(rand(tick*59+i*21)-.5)*w*.25*strength;
        ctx.drawImage(source,0,h1*i,w,h1,x,h1*i,w,h1+1);
      }
      ctx.save();ctx.globalAlpha=strength*.48;ctx.globalCompositeOperation="screen";
      ctx.filter="grayscale(1) sepia(1) saturate(12) hue-rotate(-44deg)";
      ctx.drawImage(source,w*strength*.022,0,w,h);
      ctx.filter="grayscale(1) sepia(1) saturate(8) hue-rotate(151deg)";
      ctx.drawImage(source,-w*strength*.022,0,w,h);
      ctx.filter="none";ctx.globalAlpha=strength*.24;ctx.fillStyle="#c3e8ff";
      for(let i=0;i<25;i++) ctx.fillRect(w*rand(i+tick*2),h*rand(i+tick*17),w*.033,1+h*.011*rand(i+3));
      ctx.restore();
    } else if(mode==="double-doors") {
      draw(ctx,second,w,h,1);
      const doors=Math.round(setting),span=w/doors;
      for(let door=0;door<doors;door++){
        const hinge=door%2,co=Math.max(.001,Math.cos(q*Math.PI/2)), si=Math.sin(q*Math.PI/2);
        for(let i=0;i<32;i++){
          const u=i/32,v=(i+1)/32;
          const pos=(a:number)=>hinge+(a-hinge)*co/(1+Math.abs(a-hinge)*si*.65);
          const x=pos(u),s=1/(1+Math.abs(u-hinge)*si*.62);
          ctx.filter="brightness("+(1-si*.32)+")";
          ctx.drawImage(first,door*span+u*span,0,span/32+1,h,door*span+x*span,(1-s)*h/2,Math.max(1,(pos(v)-x)*span+1),h*s);
        }
      }
      ctx.filter="none";
    } else if(mode==="pixelate") {
      const px=Math.max(1,setting*w/1920*wave);
      paper.width=Math.max(1,Math.round(w/px));paper.height=Math.max(1,Math.round(h/px));
      buffer.drawImage(p<.5?first:second,0,0,paper.width,paper.height);
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(paper,0,0,w,h);ctx.restore();
    } else if(mode==="slice-slide") {
      draw(ctx,second,w,h,1);
      const count=Math.round(setting),sw=w/count;
      for(let i=0;i<count;i++) {
        const delay=.24*rand(i+17);
        const shift=ease((p-delay)/(1-delay))*h*(i%2?-1:1);
        ctx.drawImage(first,i*sw,0,sw,h,i*sw,shift,sw+1,h);
      }
    } else if(mode==="tri-shatter") {
      draw(ctx,second,w,h,1);
      const columns=Math.max(2,Math.round(Math.sqrt(setting*.85))),rows=Math.max(2,Math.ceil(setting/(2*columns)));
      const sw=w/columns,sh=h/rows;
      for(let row=0;row<rows;row++) for(let column=0;column<columns;column++) for(let tri=0;tri<2;tri++) {
        const x=sw*column,y=sh*row,t=(row*columns+column)*2+tri;
        const age=ease((p-.26*rand(t))/(.74+.26*(1-rand(t))));
        if(age>=.995) continue;
        ctx.save();ctx.translate(x+(rand(t+11)-.5)*w*age*.84,y+h*age**2*(.44+rand(t+53)));
        ctx.rotate(age*(rand(t+51)-.5)*3);
        ctx.scale(1+age*.77,1+age*.77);
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(sw,sh);ctx.lineTo(tri?0:sw,tri?sh:0);ctx.closePath();ctx.clip();
        ctx.globalAlpha=unit((1-age)*3);
        ctx.drawImage(first,-x,-y,w,h);ctx.restore();
      }
    }
    return true;
  };
}
