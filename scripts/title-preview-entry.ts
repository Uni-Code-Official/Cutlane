import { paintAdvancedTitle } from "../src/title-canvas";
import { titleAnimation } from "../src/title-motion";
import type { TitleAnimation } from "../src/title-motion";
import type { Clip } from "../src/model";

const source = JSON.parse(document.getElementById("title-recipes")!.textContent!) as Record<string, {
  sample: string; size: number; duration: number; color: string; x?: number; y?: number;
  visual: { animation: TitleAnimation; font?: "mono" };
}>;
const canvas = document.createElement("canvas");
canvas.width = 160;
canvas.height = 90;
const ctx = canvas.getContext("2d")!;
const output: Record<string,string[]> = {};
for (const [id, recipe] of Object.entries(source)) {
  const profile = titleAnimation(recipe.visual.animation.id)!;
  const clip: Clip = { id, trackId:"titles", label:id, text:recipe.sample, start:0, source:0, length:recipe.duration, rate:1,
    x:recipe.x ?? 0, y:recipe.y ?? 0, scale:100, rotation:0, opacity:100, volume:100, fit:"contain", look:"none", effects:[],
    fadeIn:0, fadeOut:0, keys:[], fontSize:recipe.size, color:recipe.color, textVisual:recipe.visual };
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
