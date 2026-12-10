import { useState } from "react";
import { clamp, poseAt, type Clip, type Key, type KeyChannel } from "./model";
import { Select } from "./select";

export const motionRecipes = ["Pop", "Slide", "Bounce", "Spin", "Zoom", "Fade", "Wiggle"] as const;
const modes = ["In", "Out", "Loop", "Ping-pong", "Reverse"] as const;
const easings = ["Linear", "Ease in", "Ease out", "Ease in/out", "Back", "Elastic", "Bounce", "Spring"] as const;
type MotionRecipe = typeof motionRecipes[number];
type MotionMode = typeof modes[number];
type MotionEasing = typeof easings[number];
export type MotionRecipeOptions = { recipe: MotionRecipe; mode: MotionMode; easing: MotionEasing; strength: number; speed: number };

const recipeAxes: Record<MotionRecipe, readonly KeyChannel[]> = {
  Pop: ["scale", "opacity"], Slide: ["x", "opacity"], Bounce: ["y"], Spin: ["rotation"], Zoom: ["scale"],
  Fade: ["opacity"], Wiggle: ["x", "rotation"],
};
const bounds: Record<KeyChannel, [number, number]> = {
  x: [-150, 150], y: [-150, 150], scale: [5, 400], opacity: [0, 100], rotation: [-720, 720],
};

function ease(phase: number, easing: MotionEasing): number {
  switch (easing) {
    case "Ease in": return phase ** 3;
    case "Ease out": return 1 - (1 - phase) ** 3;
    case "Ease in/out": return phase * phase * (3 - 2 * phase);
    case "Back": return 1 + (phase - 1) ** 2 * (2.7 * (phase - 1) + 1.7);
    case "Elastic": return phase === 1 ? 1 : 1 - Math.cos(phase * Math.PI * 5) * (1 - phase) ** 3;
    case "Bounce": return 1 - Math.abs(Math.cos(phase * Math.PI * 2.45)) * (1 - phase) ** 2;
    case "Spring": return 1 - Math.cos(phase * Math.PI * 3.5) * (1 - phase) ** 2.6;
    default: return phase;
  }
}

export function applyMotionRecipe(clip: Clip, options: MotionRecipeOptions): Clip {
  const axes = recipeAxes[options.recipe];
  const pose = poseAt(clip, 0);
  const strength = options.strength / 100;
  const period = Math.min(clip.length, 1.1 / options.speed);
  const cycle = options.mode === "Loop" || options.mode === "Ping-pong" || options.mode === "Reverse";
  const first = options.mode === "Out" ? Math.max(0, clip.length - period) : 0;
  const length = cycle ? clip.length : period;
  const steps = Math.min(1800, Math.max(2, Math.ceil(length / period * 24)));
  const keys = new Map<number, Key>();
  for (const item of clip.keys) {
    const key = { ...item, curves: item.curves ? { ...item.curves } : undefined };
    for (const axis of axes) {
      delete key[axis];
      if (key.curves) delete key.curves[axis];
    }
    if (Object.entries(key).some(([name, value]) =>
      name !== "at" && name !== "curves" && typeof value === "number")) keys.set(key.at, key);
  }
  const samples = Array.from({ length: steps + 1 }, (_, index) => length * index / steps);
  if (options.recipe === "Spin" && (options.mode === "Loop" || options.mode === "Reverse")) {
    for (let boundary = period; boundary <= length + 0.000001; boundary += period) {
      samples.push(boundary - 0.00001, Math.min(boundary, length));
    }
  }
  for (const offset of samples) {
    const at = Number((first + offset).toFixed(6));
    const key = { ...keys.get(at), at };
    const u = offset / period;
    const turns = u - Math.floor(u);
    const phase = options.mode === "Ping-pong" ? 1 - Math.abs(1 - u % 2) : options.mode === "Reverse" ? 1 - turns
      : cycle ? turns : options.mode === "Out" ? 1 - offset / length : offset / length;
    const motion = ease(phase, options.easing);
    const travel = cycle ? Math.sin(motion * Math.PI * 2) : 1 - motion;
    const change: Partial<Record<KeyChannel, number>> = {};
    switch (options.recipe) {
      case "Pop": change.scale = -32 * travel; change.opacity = cycle ? 0 : -100 * travel; break;
      case "Slide": change.x = -35 * travel; change.opacity = cycle ? 0 : -100 * travel; break;
      case "Bounce": change.y = -19 * (cycle ? Math.abs(travel) : Math.sin(motion * Math.PI * 3) * (1 - motion)); break;
      case "Spin": change.rotation = cycle ? 360 * phase : -180 * travel; break;
      case "Zoom": change.scale = 35 * travel; break;
      case "Fade": change.opacity = -100 * (cycle ? (1 - travel) / 2 : travel); break;
      case "Wiggle": change.x = 7 * Math.sin(motion * Math.PI * (cycle ? 2 : 5)) * (cycle ? 1 : 1 - motion); change.rotation = change.x * 1.4; break;
    }
    for (const axis of axes) {
      const origin = axis === "rotation" && options.recipe === "Spin" && cycle ? pose.rotation % 360 : pose[axis];
      key[axis] = clamp(origin + (change[axis] ?? 0) * strength, ...bounds[axis]);
    }
    keys.set(at, key);
  }
  return { ...clip, keys: [...keys.values()].sort((a, b) => a.at - b.at) };
}

export function MotionRecipes({ apply, disabled, first }: {
  apply: (options: MotionRecipeOptions) => void; disabled: boolean; first?: MotionRecipe;
}) {
  const [options, setOptions] = useState<MotionRecipeOptions>({
    recipe: first ?? "Pop", mode: "In", easing: "Ease out", strength: 100, speed: 1,
  });
  const select = <Key extends "recipe" | "mode" | "easing">(key: Key, label: string, values: readonly MotionRecipeOptions[Key][]) =>
    <label className="field"><span>{label}</span>
      <Select aria-label={label} value={options[key]} onChange={(value) => setOptions((old) => ({ ...old, [key]: value }))}>
        {values.map((value) => <option key={value}>{value}</option>)}
      </Select>
    </label>;
  return <div className="editor-form">
    {select("recipe", "Animation preset", motionRecipes)}
    {select("mode", "Animation mode", modes)}
    {select("easing", "Animation easing", easings)}
    <label className="field"><span>Strength · {options.strength}%</span>
      <input type="range" aria-label="Animation strength" min={0} max={175} value={options.strength} onChange={(event) =>
        setOptions({ ...options, strength: event.currentTarget.valueAsNumber })} />
    </label>
    <label className="field"><span>Speed · {options.speed.toFixed(2)}×</span>
      <input type="range" aria-label="Animation speed" min={0.25} max={4} step={0.05} value={options.speed} onChange={(event) =>
        setOptions({ ...options, speed: event.currentTarget.valueAsNumber })} />
    </label>
    <button type="button" className="primary wide" disabled={disabled} onClick={() => apply(options)}>Apply editable keyframes</button>
  </div>;
}
