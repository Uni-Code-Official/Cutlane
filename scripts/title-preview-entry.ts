import { frameClock, frameType, paintFrameEffects, resetMemory, type FrameInput } from "../src/frame-effects";
import { paintAdvancedTitle } from "../src/title-canvas";
import { titleAnimation } from "../src/title-motion";
import type { TitleAnimation } from "../src/title-motion";
import type { Clip } from "../src/model";
import { cutProgram, effectProgram, paintProgram, programCutWeight, programUsesAudio } from "../src/preset-programs";

type FrameRecipe = { raster: true };
type ProgramRecipe = { program: true; cut?: boolean; duration: number };
type TextRecipe = {
  sample: string; size: number; duration: number; color: string; x?: number; y?: number;
  visual: { animation: TitleAnimation; font?: "mono" };
};

const source = JSON.parse(document.getElementById("title-recipes")!.textContent!) as Record<string, TextRecipe | ProgramRecipe | FrameRecipe>;
const canvas = document.createElement("canvas");
canvas.width = 160;
canvas.height = 90;
const ctx = canvas.getContext("2d")!;
const output: Record<string,string[]> = {};
async function paint() {
const plate = document.querySelector<HTMLImageElement>("#preset-plate");
if (plate) await plate.decode();
for (const [id, recipe] of Object.entries(source)) {
  if ("raster" in recipe) {
    if (!plate) throw new Error("Missing preset preview footage");
    const mode=frameType(id);
    const memory=resetMemory();
    const maps=new Map<string,ImageData>();
    const inputs:Record<string,FrameInput> = { [id]:{ amount:.73 } };
    const {width:w,height:h}=canvas;
    const sample=[5,11,17,25];
    const frames=[];
    for (let i=0;i<26;i++) {
      const p=frameClock([id],i/30,30)*30;
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(plate,0,0,w,h);
      const secondary=ctx.getImageData(0,0,w,h);
      if (mode !== "lightwrap" && mode !== "merge") {
        const center=w*(.43+.07*Math.sin(p*.15));
        for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
          const index=(y*w+x)*4;
          const tone=255*Math.max(0,1-Math.hypot((x-center)/w,(y-h/2)/h)*1.45);
          secondary.data[index]=secondary.data[index+1]=secondary.data[index+2]=tone;
        }
      } else {
        inputs[id].blend="screen";
        ctx.save(); ctx.filter="hue-rotate(26deg) saturate(1.5)";
        ctx.drawImage(plate,-w*.2,0,w*1.3,h*1.3); ctx.restore();
        secondary.data.set(ctx.getImageData(0,0,w,h).data);
      }
      maps.set(id,secondary);
      ctx.clearRect(0,0,w,h);
      ctx.save();
      if (["premul","unpremul","extend","despill","lightwrap"].includes(mode ?? "")) {
        const edge=ctx.createRadialGradient(w*.5,h*.52,h*.18,w*.5,h*.52,h*.57);
        edge.addColorStop(0,"white");edge.addColorStop(1,"transparent");
        ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
        ctx.globalCompositeOperation="source-in";
      }
      const zoom=.065+.005*p;
      ctx.drawImage(plate,(-.042-.0021*p)*w,-.027*h,w*(1+zoom),h*(1+zoom));
      ctx.restore();
      paintFrameEffects(ctx,[id],inputs,maps,i/30,memory,30);
      if (sample.includes(i)) frames.push(canvas.toDataURL("image/png").split(",")[1]);
    }
    output[id]=frames;
    continue;
  }
  if ("program" in recipe) {
    const graphic = recipe.cut ? cutProgram(id) : effectProgram(id);
    if (!graphic) throw new Error(`Cannot render preset ${id}`);
    output[id] = (recipe.cut ? [0,.30,.60,1] : [.22,.43,.63,.84]).map((phase) => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const magnitude = .43 + .43 * Math.sin(phase * Math.PI);
      const audio = programUsesAudio(graphic) ? {
        bands: Array.from({ length:12 }, (_, i) => magnitude * Math.abs(Math.sin((i + phase * 2) * .62)) * (1 - i / 22)),
        waveform: Array.from({ length:24 }, (_,i) => magnitude * Math.sin(i * .85 + phase * 7) * Math.sin(i * .11)),
        energy:magnitude, kick:magnitude, snare:magnitude, hat:magnitude, transient:magnitude,
      } : undefined;
      paintProgram(ctx,graphic,phase*recipe.duration,30,recipe.cut ? programCutWeight(phase) : 1,audio);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    continue;
  }
  const profile = titleAnimation(recipe.visual.animation.id)!;
  const clip: Clip = { id, trackId:"titles", label:id, text:recipe.sample, start:0, source:0, length:recipe.duration, rate:1,
    x:recipe.x ?? 0, y:recipe.y ?? 0, scale:100, rotation:0, opacity:100, volume:100, fit:"contain", look:"none", effects:[],
    fadeIn:0, fadeOut:0, keys:[], fontSize:recipe.size, color:recipe.color, textVisual:recipe.visual };
  if (id === "x115") clip.keys = [
    { at:0, x:-21, y:6, scale:80 },
    { at:.62, x:-3, y:-6, scale:95 },
    { at:1.42, x:17, y:-18, scale:116 },
  ];
  const units = profile.unit === "line" ? recipe.sample.split("\n").length
    : profile.unit === "word" ? recipe.sample.trim().split(/\s+/).length
    : profile.unit === "letter" ? recipe.sample.replace(/\s/g,"").length : 1;
  const motionLength = Math.min(recipe.duration-.5,profile.seconds+profile.stagger*(units-1));
  const amount = [0, .26, .57, .83];
  const time = amount.map((p) => {
    if (profile.speech) {
      if (id === "ta057") return (recipe.duration / 5) * (1.95 + p * .22);
      return recipe.duration * p;
    }
    if (profile.phase === "exit") return recipe.duration - motionLength + p*motionLength;
    if (profile.phase === "loop") return .05 + p*Math.min(id === "ta074" ? 2 : profile.seconds*.87,recipe.duration-.6);
    return p*motionLength;
  });
  output[id] = time.map((at) => {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    paintAdvancedTitle(ctx,clip,at,{previous:"Make every frame count.",beats:[0,.30,.68,1.1,1.45,1.76,2.23,2.96]});
    return canvas.toDataURL("image/png").split(",")[1];
  });
}
const pre = document.createElement("pre");
pre.id = "title-frames";
pre.textContent = JSON.stringify(output);
document.body.append(pre);

}
void paint().catch((error) => {
  const failure = document.createElement("pre");
  failure.id = "preset-preview-error"; failure.textContent = String(error);
  document.body.append(failure);
});
