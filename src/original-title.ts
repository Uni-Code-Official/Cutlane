import type { CanvasContext } from "./title-canvas";
import { fraction, glyphSurface, maskSamples, paintMaterial, paintMesh, paintSolidText, random, titleSurface, unit } from "./title-materials";

type Glyph = { text: string; x: number; y: number; width: number; row: number };
type Paint = {
  x?: number; y?: number; sx?: number; sy?: number; turn?: number; skew?: number; alpha?: number;
  color?: string; text?: string; blur?: number; glow?: string; stroke?: number; outlineOnly?: boolean;
};

type Layout = {
  ctx: CanvasContext; id: number; glyphs: Glyph[]; size: number; ink: string; px: number;
  time: number; age: number; progress: number; width: number; height: number;
  left: number; right: number; top: number; bottom: number; text: string;
  numeric: (key: string) => number; option: (key: string) => string;
  draw: (glyph: Glyph, pose?: Paint) => void;
};

function badge(ctx: CanvasContext, x: number, y: number, width: number, height: number, color: string, radius = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, width), Math.max(0, height), radius);
  ctx.fill();
}

function polygon(ctx: CanvasContext, points: number[][], color: string) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function paintOriginalTitle(frame: Layout) {
  const { ctx, id, glyphs, size, ink, px, time, age, progress: p, text, width, height, left, right, top, bottom,
    numeric: n, option: s, draw } = frame;
  const all = (pose?: Paint) => glyphs.forEach((glyph) => draw(glyph, pose));
  const mark = (value: string, x: number, y: number, pose?: Paint) =>
    draw({ text: value, x, y, width: ctx.measureText(value).width, row: 0 }, pose);
  const w = Math.max(size, 2 * Math.max(Math.abs(left), Math.abs(right)) + size * .7);
  const h = Math.max(size, 2 * Math.max(Math.abs(top), Math.abs(bottom)) + size * .37);
  const points = () => glyphSurface(ctx, glyphs, w, h);

  switch (id) {
    case 12:
    case 198: {
      const x = width * n("targetX") / 100, y = height * n("targetY") / 100;
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, size * .031);
      const cap = x < 0 ? left - size * .08 : right + size * .08;
      ctx.beginPath();
      ctx.moveTo(cap, 0);
      ctx.lineTo(x * .49 + cap * .51, 0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, size * .13, 0, Math.PI * 2);
      ctx.stroke();
      badge(ctx, left - size * .23, top - size * .12, right-left + size * .46, bottom-top + size * .24, "#201c2cee", size * .12);
      if (id === 198) {
        draw(glyphs[0], { color: "#aeead2" });
        glyphs.slice(1).forEach((glyph) => draw(glyph, { sx: .8, sy: .8 }));
      } else all();
      return;
    }
    case 25: {
      const anchor = left - size * .15;
      const length = right-left + size * .3;
      badge(ctx, anchor - size * .23, top-size*.18, length + size * .46, bottom-top + size * .36, "#102335", size * .09);
      for (let tick = 0; tick <= 4; tick++) {
        const x = anchor + length * tick / 4;
        badge(ctx, x, -size * .32, 1, size * .13, "#7d9cae");
      }
      badge(ctx, anchor, -size * .27, length, Math.max(1, size * .025), "#668297");
      draw(glyphs[0], { sx: .7, sy: .7, color: "#cbefdd" });
      glyphs.slice(1).forEach((glyph, i) => draw(glyph, { sx: .66, sy: .66, color: i === 0 ? ink : "#85dbbf" }));
      return;
    }
    case 26: {
      const x = width * n("targetX") / 100, y = height * n("targetY") / 100;
      polygon(ctx, [[x-size*.14,y-size*.20],[x+size*.14,y-size*.20],[x,y]], "#ffad82");
      ctx.beginPath(); ctx.arc(x,y-size*.23,size*.15,0,2*Math.PI); ctx.fillStyle="#ffad82"; ctx.fill();
      badge(ctx, left-size*.18, top, right-left+size*.36, bottom-top, "#173747", size*.12);
      all();
      return;
    }
    case 27: {
      const surface = points(), angle = n("pitch") * Math.PI / 180;
      ctx.fillStyle = "#31434f";
      ctx.beginPath();
      ctx.moveTo(-w*.53,-h*.49); ctx.lineTo(w*.53,-h*.40);
      ctx.lineTo(w*.42,h*.52); ctx.lineTo(-w*.42,h*.43); ctx.closePath(); ctx.fill();
      paintMesh(ctx,surface,8,4,(u,v) => ({x:(u-.5)*w*(1 + (v-.5)*Math.sin(angle)*.5),
        y:(v-.5)*h*Math.cos(angle)+(u-.5)*h*.14,z:v}));
      return;
    }
    case 29: {
      const fill=s("fill");
      badge(ctx,left-size*.31,top-size*.10,right-left+size*.62,bottom-top+size*.2,fill,size*.34);
      polygon(ctx,[[left, bottom],[left+size*.24,bottom],[left-size*.06,bottom+size*.31]],fill);
      all({color:"#282133"});
      return;
    }
    case 42: {
      const color=s("fill"), xa=left-size*.44, xb=right+size*.44;
      polygon(ctx,[[xa-size*.26,top-size*.03],[xb+size*.25,top-size*.03],[xb,bottom],[xa,bottom]],"#322744");
      polygon(ctx,[[xa,top],[xb,top],[xb-size*.08,bottom-size*.06],[xa+size*.08,bottom-size*.06]],color);
      glyphs.forEach((glyph,i)=>draw(glyph,{sx:i===0?1:.71,sy:i===0?1:.71,color:i===0?"#fff3e3":"#e8dafe"}));
      return;
    }
    case 47: {
      ctx.strokeStyle = "#ecd4ac";
      ctx.lineWidth = Math.max(1, size*.03);
      ctx.strokeRect(left-size*.23,top-size*.23,right-left+size*.46,bottom-top+size*.46);
      glyphs.forEach((glyph,index)=>draw(glyph,index===0 ? {sx:1.13,sy:1.13} :
        {sx:index===1?.54:.43,sy:index===1?.54:.43,color:index===1?"#f1cba3":"#b5dce1"}));
      return;
    }
    case 69:
    case 74:
    case 105: {
      const count=Math.max(1,glyphs.length-1);
      glyphs.forEach((glyph,index)=>{
        const spread=index/count;
        const clock=unit((p-spread*.56)/.44);
        if (id===69) {
          const blur=(1-clock)*n("blur")*px;
          draw(glyph,{blur,alpha:.22+.78*clock});
        } else if (id===74) {
          draw(glyph,{x:glyph.x*(n("spacing")/100-1)*(1-p),alpha:.25+.75*p});
        } else {
          const ring=Math.sin(Math.PI*clock)*(1-clock);
          draw(glyph,{y:-n("height")*px*ring,sx:1+ring*.19,sy:1+ring*.32});
        }
      });
      return;
    }
    case 79:
    case 119: {
      const bend=n("bend")*size*.018;
      const path=(x:number)=> Math.sin(x / w * 5 + .28)*bend;
      if (id===79) {
        ctx.beginPath(); ctx.moveTo(left,path(left)+size*.54);
        for (let i=1;i<=48*p;i++) {
          const x=left+(right-left)*i/48;
          ctx.lineTo(x,path(x)+size*.54);
        }
        ctx.lineWidth=Math.max(1, size*.019); ctx.strokeStyle="#f4bd84";ctx.stroke();
      }
      glyphs.forEach((glyph,index)=>{
        const x=glyph.x, y=path(x), turn=Math.atan((path(x+1)-y));
        if (id===119) {
          for(let depth=6;depth>0;depth--) draw(glyph,{y:y+depth*size*.038,x:depth*size*.024,turn,color:"#665571"});
        }
        draw(glyph,{y,turn,alpha:id===79?unit((p-index/Math.max(1,glyphs.length)) * glyphs.length):1});
      });
      return;
    }
    case 93: {
      const [first,second]=glyphs;
      ctx.save();
      ctx.beginPath();ctx.rect(-width,-size*.69,width*2,size*1.38);ctx.clip();
      mark(first.text,0,-p*size*1.50);
      if (second) mark(second.text,0,(1-p)*size*1.50);
      ctx.restore();
      return;
    }
    case 115: {
      const side = Math.max(size * .18, 4 * px);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(px, size * .035);
      ctx.beginPath();
      ctx.moveTo(-side, 0);
      ctx.lineTo(-side * .63, 0);
      ctx.moveTo(side * .63, 0);
      ctx.lineTo(side, 0);
      ctx.moveTo(0, -side);
      ctx.lineTo(0, -side * .63);
      ctx.moveTo(0, side * .63);
      ctx.lineTo(0, side * 3.4);
      ctx.stroke();
      all({ y: size * 1.2 });
      return;
    }
    case 116: {
      const depth=n("depth")*px;
      for(let layer=12;layer>0;layer--) all({x:depth*.44*layer/12,y:depth*.68*layer/12,color:layer<4?"#99707a":"#513d56"});
      all();
      return;
    }
    case 120: case 121: case 122: case 123: case 124: case 125:
    case 126: case 127: case 132: case 133: case 137: {
      const surface=points();
      const matte=surface.getContext("2d")!;
      matte.setTransform(1,0,0,1,0,0);
      matte.globalCompositeOperation="source-in";
      const sheen=matte.createLinearGradient(0,0,surface.width*.16,surface.height);
      sheen.addColorStop(0,ink);
      sheen.addColorStop(.52,id===137?"#91ebfb":"#d0b9d3");
      sheen.addColorStop(1,id===137?"#286993":"#5e526d");
      matte.fillStyle=sheen; matte.fillRect(0,0,surface.width,surface.height);
      paintSolidText(ctx,surface,w,h,id,n("angle"),id===121?p:time);
      return;
    }
    case 128: {
      const depth=n("depth")*px;
      glyphs.forEach((glyph,index)=>{
        const level=(index%3)-1;
        draw(glyph,{x:Math.sin(time*2.5)*depth*level,y:level*size*.15,sx:1+level*.16,sy:1+level*.16,alpha:.82+.11*level});
      });
      return;
    }
    case 131: {
      const mirror=points(), raster=mirror.getContext("2d")!;
      raster.setTransform(1,0,0,1,0,0);
      const reflection=raster.createLinearGradient(0,0,0,mirror.height);
      reflection.addColorStop(0,"#ffffff00");reflection.addColorStop(1,`#ffffff${Math.round(n("opacity")*2.55).toString(16).padStart(2,"0")}`);
      raster.globalCompositeOperation="destination-in";
      raster.fillStyle=reflection;raster.fillRect(0,0,mirror.width,mirror.height);
      all();
      ctx.save();ctx.scale(1,-1);ctx.drawImage(mirror,-w/2,-h*.86,w,h*.57);ctx.restore();
      return;
    }
    case 134: {
      all({color:"#cf4a63",stroke:size*.14,outlineOnly:true,glow:"#ff675f",alpha:.6});
      all({color:ink,stroke:size*.043,outlineOnly:true,glow:"#ff8d86"});
      all({color:"#fff8e2",stroke:size*.017,outlineOnly:true});
      return;
    }
    case 135: case 144: case 145: case 150: {
      if (id === 135) {
        for (let z=6;z>0;z--) all({x:size*.026*z,y:size*.027*z,color:"#6091b1",alpha:.58});
      }
      if (id === 150) {
        glyphs.forEach((glyph,index) => draw(glyph,{y:Math.sin(time*5+index*.9)*size*.08, color:"#8bdbfb", stroke:size*.033}));
      } else {
        all({color:id===145?"#dbebf0":ink,stroke:size*.045});
      }
      all({y:-size*.024,color:"#f6faff",stroke:size*.018,outlineOnly:true});
      return;
    }
    case 138:
    case 139:
    case 176:
    case 177:
    case 178:
    case 181: {
      const columns=Math.round(n("density") * (id===138?2.35:1));
      const spacing=w/columns, rows=Math.max(5,Math.round(h/spacing));
      const pixels=maskSamples(points(),columns,rows);
      ctx.save();
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.font=`700 ${Math.max(1,spacing*.96)}px monospace`;
      for (const cell of pixels) {
        const spawn=1-p;
        const x=cell.x*w+(id===138?(random(cell.index+19)-.5)*width*.59*spawn:0);
        const y=cell.y*h+(id===138?(random(cell.index+43)-.5)*height*.61*spawn:0);
        ctx.fillStyle=ink;
        if (id===177 || id===178) {
          const ascii=".:;~=+*#@";
          const digit=id===178 ? String(cell.index%2) : ascii[Math.min(ascii.length-1,Math.round(cell.alpha*(ascii.length-1)))];
          ctx.fillText(digit,x,y);
        } else if (id===138 || id===181) {
          const radius=spacing*(id===138?.30:.37)*(.66+cell.alpha*.34);
          ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
        } else if (id===139) {
          const k=spacing*.44, depth=spacing*(.32+.13*Math.sin(time+cell.index));
          polygon(ctx,[[x-k,y-k],[x,y-k-depth],[x+k,y-k],[x,y]],"#f2d9b6");
          polygon(ctx,[[x,y],[x+k,y-k],[x+k,y+k-depth],[x,y+k]],"#8b6b83");
          polygon(ctx,[[x-k,y-k],[x,y],[x,y+k],[x-k,y+k-depth]],ink);
        } else {
          ctx.fillRect(x-spacing*.5,y-spacing*.5,spacing+.1,spacing+.1);
        }
      }
      ctx.restore();
      return;
    }
    case 140:
    case 187: {
      all({stroke:size*.026,outlineOnly:true});
      const surface=points(), raster=surface.getContext("2d")!;
      raster.setTransform(1,0,0,1,0,0);
      const step=Math.max(2,surface.height / 11);
      raster.globalCompositeOperation="source-in";
      raster.fillStyle="#82e9fc";
      const grid=titleSurface(surface.width,surface.height), brush=grid.getContext("2d")!;
      brush.strokeStyle="#8ce6e9a0";brush.lineWidth=1;
      for(let x=-surface.height;x<surface.width+surface.height;x+=step) {
        brush.beginPath();brush.moveTo(x,0);brush.lineTo(x+surface.height,surface.height);brush.stroke();
        brush.beginPath();brush.moveTo(x,surface.height);brush.lineTo(x+surface.height,0);brush.stroke();
      }
      raster.globalCompositeOperation="destination-in";
      raster.drawImage(grid,0,0);
      ctx.drawImage(surface,-w/2,-h/2,w,h);
      if (id===187) {
        ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1,size*.019);
        ctx.strokeRect(left-size*.22,top-size*.08,right-left+size*.44,bottom-top+size*.16);
        const ticks=Math.max(1,Math.floor(w/size));
        for(let i=0;i<=ticks;i++) badge(ctx,left+(right-left)*i/ticks,bottom+size*.086,1,size*.14,ink);
      }
      return;
    }
    case 173:
    case 174:
    case 175:
    case 184: {
      const strips=id===184?12:id===174?28:20;
      const strip=h/strips;
      all({blur:id===173?px*1.7:0,color:id===174?"#254d3d":"#42394f"});
      for(let i=0;i<strips;i++) {
        const jitter=(random(i+Math.floor(time*29)*63)-.5)*size*(id===184?.56:.12);
        if(id===184 && random(i+Math.floor(time*10))<.22) continue;
        ctx.save();ctx.beginPath();ctx.rect(-width,-h/2+i*strip,width*2,strip*(id===174?.72:1.001));ctx.clip();
        if(id===173) { all({x:jitter-size*.035,color:"#ed5177",alpha:.63});all({x:jitter+size*.062,color:"#7ae8ff",alpha:.63}); }
        if(id===175) {
          const move=(t:number)=> Math.sin(t*13+i*.36)*size*.48 + Math.cos(t*3.8+i)*size*.19;
          const velocity=move(time)-move(Math.max(0,time-1/30));
          for(let j=9;j>0;j--) all({x:move(time)-j*velocity,y:j*size*.011,alpha:.17,color:j%3===0?"#5caee5":"#d27ba8"});
          all({x:move(time)});ctx.restore();continue;
        }
        all({x:jitter,sx:id===174?1-.16*((i/strips-.5)**2):1,glow:id===174?"#83feb6":undefined});
        ctx.restore();
      }
      return;
    }
    case 182: {
      const wheel="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      const height=size*1.03;
      glyphs.forEach((glyph,index)=>{
        const local=unit(p*1.35-index/Math.max(1,glyphs.length)*.35);
        const spin=local<1?fraction(local*6):1;
        const value=local<1 ? wheel[(Math.floor(local*27)+index*17)%wheel.length] : glyph.text;
        const x=glyph.x-glyph.width*.48;
        badge(ctx,x,glyph.y-height*.49,glyph.width*.96,height,"#2b2433",size*.046);
        draw(glyph,{text:value,sy:Math.max(.02,Math.abs(Math.cos(spin*Math.PI))),color:ink});
        badge(ctx,x,glyph.y,glyph.width*.96,Math.max(1,size*.029),"#131019");
      });
      return;
    }
    case 200: {
      const value=Math.max(0, Math.floor(time*30));
      const hours=Math.floor(value / 108000), minutes=Math.floor(value / 1800) % 60, seconds=Math.floor(value / 30) % 60;
      const clock=[hours,minutes,seconds].map((part)=>String(part).padStart(2,"0")).join(":");
      badge(ctx,left-size*.21,top-size*.14,right-left+size*.42,bottom-top+size*.28,"#172a3c",size*.12);
      mark(text.split("\n")[0],0,-size*.56,{sx:.72,sy:.72,color:"#9ce9d6"});
      mark(`${clock} · ${String(value).padStart(4,"0")}f`,0,size*.51,{sx:.78,sy:.78});
      return;
    }
  }

  const base = points(), adjustedBevel = Number.isFinite(n("depth")) ? n("depth") * px : size * .085;
  if (!paintMaterial(ctx, base, w, h, id, ink, time, adjustedBevel)) {
    throw new Error(`Original text preset x${String(id).padStart(3,"0")} has no renderer.`);
  }
  if (id === 151 || id === 152 || id === 153) {
    const dust = id === 153 ? "#dbb583" : id === 152 ? "#c8dbe080" : "#ffbd58";
    ctx.save();
    ctx.fillStyle = dust;
    const drift = id === 153 ? 1 : -1;
    for (let i=0;i<35;i++) {
      const phase = fraction(age*(.22+random(i)*.51)+random(i+63));
      const x = left+(right-left)*random(i+13)+Math.sin(phase*4+i)*size*.16;
      const y = drift*phase*size*.93+(id === 153 ? bottom : top);
      const radius = size*(id===152?.074:.025) * (.47+random(i+154)) * (1-phase);
      ctx.beginPath();ctx.arc(x,y,Math.max(.04,radius),0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
}
