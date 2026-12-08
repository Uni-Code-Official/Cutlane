import records from "./preset-cuts.json";
import type { Geometry } from "./spatial-effect";
import { audioStrength, type ProgramAudio } from "./timeline-signal";

type Mask = { mode: "mask"; shape: string; amount: number; soft: number };
type Slide = { mode: "slide"; x: number; y: number; push: boolean; smooth: boolean };
type Dip = { mode: "dip"; color: string; hold: number };
type Blend = { mode: "blend"; curve: string };
export type LumaCut = { mode: "luma"; reverse: boolean; soft: number; span: number; blend: number; source?: string };
type Edit = { mode: "edit"; action: "jump" | "lead" | "tail" | "bridge" | "freeze" | "beat" | "match" | "smash" | "time" | "action" | "eyeline" };
type Mix = { mode: "mix"; formula: "additive" | "channels" };
type PoseKey = [number, number, number, number, number, number, number];
type Transform = { mode: "transform"; curve: string; enter: number[][]; exit: number[][] };
type Grade = {
  mode: "grade"; curve: string; power: number; switch: string;
  look: {
    gain?: number; lift?: number; sat?: number; gamma?: number; contrast?: number; levels?: number;
    invert?: number; solarize?: number; threshold?: number; tint?: number[]; wash?: string; washStrength?: number;
  };
};
type Field = {
  mode: "field"; effect?: string; rate: number; power: number; fade: string;
  blur?: number[]; pan?: number[]; spin?: number;
  surfaces?: Geometry[];
  print?: string;
  scene?: string;
  audio?: string;
};
type Cut = Mask | Slide | Dip | Blend | LumaCut | Edit | Mix | Transform | Grade | Field;

const cuts = records as Record<string, Cut & { name: string }>;
export function hasWhoosh(kind: string) {
  const profile = cuts[kind];
  return profile?.mode === "slide" || !!profile?.name.startsWith("Whip");
}
export const cutVisual = (id?: string) => id ? cuts[id] : undefined;
export function cutScene(id?: string) {
  const cut = cutVisual(id);
  return cut?.mode === "field" ? cut.scene : undefined;
}
export function cutEdit(id?: string) {
  const cut = cutVisual(id);
  return cut?.mode === "edit" ? cut.action : undefined;
}

export function isEditorialCut(id?: string) {
  const action = cutEdit(id);
  return action !== undefined && ["match","smash","time","action","eyeline"].includes(action);
}

export function mixWeights(cut: Cut | undefined, progress: number, outgoing = false) {
  if (cut?.mode !== "mix") return;
  if (cut.formula === "additive") {
    const weight = (outgoing ? 1-progress : progress) ** .66;
    return [weight,weight,weight];
  }
  return [-1,0,1].map((shift) => {
    const weight = clamp(progress + shift * .26 * Math.sin(Math.PI*progress));
    return outgoing ? 1-weight : weight;
  });
}
export const smoothstep = (p: number) => p * p * (3 - 2 * p);

export function fieldOpacity(cut: Field, progress: number) {
  if (cut.fade === "faces") return Number(progress > 0);
  return cut.fade === "cut" ? Number(progress >= .5)
    : smoothstep(cut.fade === "late" ? clamp((progress - .38)/.6) : progress);
}

export function cutField(cut: Cut | undefined, progress: number, outgoing = false, audio?: ProgramAudio) {
  if (cut?.mode !== "field" || progress <= 0 || progress >= 1) return undefined;
  const direction = outgoing ? 1 : -1;
  const degrees = (cut.spin ?? 0) * direction;
  const turn = `${degrees}*PI/180`;
  const [dx, dy] = (cut.pan ?? [0, 0]).map((value) => value * direction);
  const camera: Geometry | undefined = cut.pan || cut.spin ? {
    x: `clip(.5+(u-.5)*cos(${turn})+(v-.5)*sin(${turn})+(${dx}),0,.9999)`,
    y: `clip(.5+(v-.5)*cos(${turn})-(u-.5)*sin(${turn})+(${dy}),0,.9999)`,
  } : undefined;
  return {
    id: cut.effect, time: progress * cut.rate, strength: Math.sin(Math.PI * progress) ** cut.power * audioStrength(cut.audio,audio),
    blur: cut.blur, camera, cameraId: `${dx}-${dy}-${degrees}`,
    surface: cut.surfaces?.[outgoing ? 0 : 1], progress,
    print:cut.print,
  };
}

export function gradeOpacity(cut: Grade, p: number) {
  if (cut.switch === "cut") return Number(p >= .5);
  return smoothstep(cut.switch === "late" ? clamp((p - .38) / .6) : p);
}

export function cutGrade(cut: Cut | undefined, p: number) {
  if (cut?.mode !== "grade" || p <= 0 || p >= 1) return undefined;
  const wave = Math.sin(Math.PI * p);
  let weight = wave;
  switch (cut.curve) {
    case "flash": weight = Number(p >= .44 && p <= .66); break;
    case "strobe": weight *= .16 + .84 * Math.abs(Math.cos(3 * Math.PI * (p - .1))) ** 7; break;
    case "flicker": weight *= .27 + .73 * Math.cos(2.3 * Math.PI * p) ** 2; break;
    case "pulse": weight *= .4 + .6 * Math.sin(2 * Math.PI * p) ** 2; break;
    case "attack": weight = 1 - Math.abs(p - .48) * (p < .48 ? 2.25 : 2); break;
  }
  const amount = clamp(weight) ** cut.power;
  if (amount < .0001) return undefined;
  const { look } = cut;
  const channels = [0, 1, 2].map((channel) => {
    const plate = look.wash ? parseInt(look.wash.slice(channel * 2, channel * 2 + 2), 16) / 255 : 0;
    const wash = (look.washStrength ?? 0) * amount;
    const contrast = 1 + (look.contrast ?? 0) * amount;
    const gamma = 2 ** ((look.gamma ?? 0) * amount);
    const brightness = 2 ** ((look.gain ?? 0) * amount);
    const lift = (look.lift ?? 0) * amount;
    const tint = 1 + ((look.tint?.[channel] ?? 1) - 1) * amount;
    return Array.from({ length: 129 }, (_, i) => {
      let value = clamp(clamp((i / 128 - .5) * contrast + .5) ** gamma * brightness + lift);
      if (look.levels) value += (Math.round(value * (look.levels - 1)) / (look.levels - 1) - value) * amount;
      if (look.threshold != null) value += (Number(value >= look.threshold) - value) * amount;
      if (look.solarize != null && value >= 1 - (1 - look.solarize) * amount) value += (1 - 2 * value) * amount;
      if (look.invert) value += (1 - 2 * value) * look.invert * amount;
      return clamp(value * tint * (1 - wash) + plate * wash).toFixed(4);
    }).join(" ");
  });
  return { saturation: 1 - (look.sat ?? 0) * amount, channels };
}

export function slideOffset(cut: Slide, progress: number, outgoing = false) {
  const p = cut.smooth ? smoothstep(progress) : progress;
  const distance = outgoing ? -p : 1 - p;
  return [cut.x * distance * 100, cut.y * distance * 100];
}

export function transformPose(
  cut: Cut | undefined, progress: number, outgoing = false,
): PoseKey {
  const identity: PoseKey = [0, 1, 1, 0, 0, 0, 1];
  if (cut?.mode !== "transform") return identity;
  const keys = (outgoing ? cut.exit : cut.enter) as PoseKey[];
  if (keys.length === 0) return identity;
  const j = keys.findIndex(([time]) => time > progress);
  if (j < 0) return keys[keys.length - 1];
  if (j === 0) return keys[0];
  const [from, to] = [keys[j - 1], keys[j]];
  const p = (progress - from[0]) / (to[0] - from[0]);
  const ease = cut.curve === "smooth" ? smoothstep(p) : p;
  return from.map((value, i) => value + (to[i] - value) * ease) as PoseKey;
}

const fract = (value: number) => value - Math.floor(value);
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function rank({ shape, amount }: Mask, u: number, v: number, progress: number) {
  const x = 2 * u - 1;
  const y = 2 * v - 1;
  switch (shape) {
    case "angle": return (u + v * amount) / (1 + amount);
    case "clock": return fract(Math.atan2(x, -y) / (Math.PI * 2));
    case "radial": return Math.hypot(x, y) / Math.SQRT2;
    case "slats": return fract(v * amount);
    case "slats-vertical": return fract(u * amount);
    case "check": return ((Math.floor(u * amount) + Math.floor(v * amount)) % 2 + fract(v * amount)) / 2;
    case "grid": return (Math.floor(u * amount) + Math.floor(v * amount) + fract(u * amount)) / (2 * amount - 1);
    case "noise": return ((Math.floor(u * amount) * 73 + Math.floor(v * amount) * 151
      + Math.floor(u * amount) * Math.floor(v * amount) * 61) % 251) / 250;
    case "star": return Math.hypot(x,y) / (1.3 + .36 * Math.cos(amount * Math.atan2(x, -y)));
    case "heart": {
      const angle = Math.atan2(-y, x);
      const length = .98 + .32 * Math.sin(angle) + .23 * Math.cos(2 * angle);
      return Math.hypot(x,y) / length;
    }
    case "torn": return (u + amount * (1 + .64 * Math.sin(v * 57) + .36 * Math.sin(v * 219))) / (1 + 2 * amount);
    case "shred": return (v + .31 * (Math.floor(u * amount) % 3) / 2) / 1.31;
    case "split": return Math.abs(x);
    case "center-y": return Math.abs(y);
    case "edge": return 1 - Math.min(Math.abs(x), Math.abs(y));
    case "polygon": {
      const sector = 2 * Math.PI / amount;
      const relative = fract(Math.atan2(y, x) / sector + .5) * sector - sector / 2;
      return Math.hypot(x, y) * Math.cos(relative) / Math.SQRT2;
    }
    case "dots": return Math.hypot(2 * fract(u * amount) - 1, 2 * fract(v * amount) - 1) / Math.SQRT2;
    case "brush": return (u + amount * (1 + .21 * Math.sin(v * 300) + .08 * Math.sin(v * 1190)
      - .66 * (Math.floor(v * 5) * 3 % 5) / 4)) / (1 + 2 * amount);
    case "curtain": return (Math.abs(x) + amount * (1 + .68 * Math.sin(v * Math.PI)
      + .2 * Math.sin(v * 3 * Math.PI))) / (1 + 2 * amount);
    case "diamond": return (Math.abs(x) + Math.abs(y)) / 2;
    case "outside": return 1 - Math.hypot(x, y) / Math.SQRT2;
    case "rotating": {
      const angle = progress * Math.PI / 2;
      return (Math.abs(x * Math.cos(angle) + y * Math.sin(angle))
        + Math.abs(y * Math.cos(angle) - x * Math.sin(angle))) / 2;
    }
    case "blob": {
      const angle = Math.atan2(y, x);
      return Math.hypot(x, y) / (1.5 + amount * (.66 * Math.sin(3 * angle) + .34 * Math.cos(5 * angle)));
    }
    case "liquid": return (v + amount * (1 + .7 * Math.sin(u * 12 + progress * 9)
      + .3 * Math.cos(u * 31 - progress * 6))) / (1 + 2 * amount);
    case "ink": return Math.min(Math.hypot(u - .18, v - .35), Math.hypot(u - .65, v - .15) + .08,
      Math.hypot(u - .79, v - .73) + .14) * (1 + .12 * Math.sin(u * 81) * Math.sin(v * 67)) / amount;
    default: return u;
  }
}

// Quantize the small preview mask to one timeline frame. Export evaluates the same
// geometry at output resolution.
const masks = new Map<string, string>();
export function cutMask(id: string, cut: Mask, progress: number) {
  const step = Math.round(progress * 120);
  const key = `${id}/${step}`;
  const cached = masks.get(key);
  if (cached) return cached;
  const detail = cut.shape === "noise" ? cut.amount : 0;
  const w = Math.max(96, detail);
  const h = Math.max(cut.shape === "brush" ? 160 : 54, detail);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const image = context.createImageData(w, h);
  const p = step / 120;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const value = rank(cut, i / w, j / h, p);
      const alpha = cut.soft ? clamp((p * (1 + cut.soft) - value) / cut.soft) : Number(value <= p);
      image.data[(j * w + i) * 4 + 3] = p === 0 ? 0 : Math.round(alpha * 255);
    }
  }
  context.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  if (masks.size >= 90) masks.delete(masks.keys().next().value!);
  masks.set(key, url);
  return url;
}
