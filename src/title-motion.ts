import { presetCurveValue, validPresetCurve, type PresetKey } from "./preset-curve";
import type { CSSProperties } from "react";
import records from "./text-animations.json";

type Axis = "x" | "y" | "travel" | "scale" | "width" | "alpha" | "blur" | "rise" | "tilt" | "shadow" | "rgb" | "glow";
export type MotionOrder = "forward" | "reverse" | "center" | "random";
export type MotionOption = {
  key: string;
  label: string;
  type: "number" | "select" | "color" | "text";
  default: string | number;
  min?: number;
  max?: number;
  step?: number;
  values?: string[];
};
export type TitleAnimation = {
  id: string;
  strength?: number;
  strengthKeys?: PresetKey[];
  speed?: number;
  stagger?: number;
  delay?: number;
  order?: MotionOrder;
  seed?: number;
  reverse?: boolean;
  amount?: number;
  tint?: string;
  cursor?: "bar" | "block" | "underline" | "none";
  parameters?: Record<string, string | number>;
};

export type Profile = {
  name: string;
  seconds: number;
  unit: "block" | "line" | "word" | "letter";
  renderer?: "canvas";
  backdrop?: "prism" | "clear" | "frost" | "water";
  options?: MotionOption[];
  speech?: boolean;
  stagger: number;
  ease: "linear" | "in" | "out" | "smooth";
  phase: "enter" | "exit" | "loop";
  tracks: Partial<Record<Axis, number[][]>>;
  shape?: "wipe" | "baseline" | "scanlines" | "shine" | "spot";
  direction?: "horizontal" | "vertical" | "hinge";
  adjust?: { key: string; label: string; default: number; min: number; max: number; step: number };
  style?: "neon";
  color?: string;
  tint?: boolean;
  typing?: "characters" | "lines";
  cursor?: boolean;
};

const profiles = records as Record<string, Profile>;
export function titleAnimation(id?: string) {
  return id && Object.hasOwn(profiles, id) ? profiles[id] : undefined;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export function validTitleAnimation(value: unknown): value is TitleAnimation {
  if (!value || typeof value !== "object") return false;
  const motion = value as TitleAnimation;
  const profile = titleAnimation(motion.id);
  if (!profile) return false;
  const range = (input: unknown, min: number, max: number) =>
    input === undefined || (typeof input === "number" && Number.isFinite(input) && input >= min && input <= max);
  const parameters = motion.parameters;
  const validParameters = parameters === undefined || (!!parameters && typeof parameters === "object" && !Array.isArray(parameters)
    && Object.entries(parameters).every(([key, value]) => {
      const option = profile.options?.find((item) => item.key === key);
      if (!option) return false;
      if (option.type === "number") return range(value, option.min ?? 0, option.max ?? 100);
      if (typeof value !== "string") return false;
      if (option.type === "color") return /^#[0-9a-f]{6}$/i.test(value);
      if (option.type === "select") return option.values?.includes(value) === true;
      return value.length <= 200;
    }));
  return validParameters && validPresetCurve(motion.strengthKeys) && range(motion.strength, 0, 2) && range(motion.speed, .25, 4)
    && range(motion.stagger, 0, 2) && range(motion.delay, 0, 10)
    && (motion.order === undefined || ["forward", "reverse", "center", "random"].includes(motion.order))
    && range(motion.seed, 0, 65535) && (motion.seed === undefined || Number.isInteger(motion.seed))
    && (motion.reverse === undefined || typeof motion.reverse === "boolean")
    && (motion.amount === undefined || !!profile.adjust && range(motion.amount, profile.adjust.min, profile.adjust.max))
    && (motion.tint === undefined || /^#[0-9a-f]{6}$/i.test(motion.tint))
    && (motion.cursor === undefined || !!profile.cursor && ["bar", "block", "underline", "none"].includes(motion.cursor));
}

const joining = /[\p{Script=Arabic}\p{Script=Syriac}]/u;
let segmenter: Intl.Segmenter | undefined;

export function typingUnits(text: string, mode: NonNullable<Profile["typing"]>) {
  if (mode === "lines") return text.match(/[^\n]+(?:\n|$)|\n/g) ?? [];
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return (text.match(/\S+|\s+/gu) ?? []).flatMap((word) =>
    joining.test(word) ? [word] : [...segmenter!.segment(word)].map(({ segment }) => segment));
}

export function titleStrength(settings: TitleAnimation, time: number, length: number) {
  return (settings.strength ?? 1) * presetCurveValue(settings.strengthKeys, time, length);
}

export function typedTitle(text: string, settings: TitleAnimation, profile: Profile, time: number, length: number) {
  if (!profile.typing || !titleStrength(settings, time, length)) return text;
  const units = typingUnits(text, profile.typing);
  if (!units.length) return text;
  const seconds = profile.seconds / (settings.speed ?? 1);
  const delay = settings.delay ?? 0;
  const fit = Math.min(1, Math.max(0, length - .5) / (units.length * seconds + delay));
  const count = fit > 0 ? clamp(Math.floor((time - delay * fit) / (seconds * fit) + 1e-8), 0, units.length) : units.length;
  const group = Math.ceil(units.length / 200);
  const step = count === units.length ? count : Math.floor(count / group) * group;
  const cursor = profile.cursor && fit > 0 && time % .64 < .32
    ? ({ bar: "▏", block: "▮", underline: "_", none: "" }[settings.cursor ?? (profile.typing === "lines" ? "block" : "bar")])
    : "";
  const visible = units.slice(0, step).join("");
  return visible + cursor;
}

export function orderIndex(settings: TitleAnimation, index: number, count: number) {
  if (settings.order === "reverse") return count - 1 - index;
  if (settings.order !== "center" && settings.order !== "random") return index;
  const priority = (item: number) => settings.order === "center"
    ? Math.abs(2 * item - count + 1)
    : (item * 421 + item * item * 733 + (settings.seed ?? 0) * (1 + 179 * item)) % 65521;
  const rank = priority(index);
  return Array.from({ length: count }, (_, item) => item)
    .filter((item) => priority(item) < rank || (priority(item) === rank && item < index)).length;
}

export function easeTitle(phase: number, name: Profile["ease"]) {
  if (name === "in") return phase ** 3;
  if (name === "out") return 1 - (1 - phase) ** 3;
  if (name === "smooth") return phase * phase * (3 - 2 * phase);
  return phase;
}

function interpolation(track: number[][] | undefined, phase: number, rest: number) {
  if (!track?.length) return rest;
  const index = track.findIndex(([at]) => at > phase);
  if (index === 0) return track[0][1];
  if (index < 0) return track[track.length - 1][1];
  const [start, from] = track[index - 1];
  const [end, to] = track[index];
  return from + (to - from) * (phase - start) / (end - start);
}

export function titleMotionPose(settings: TitleAnimation, profile: Profile, time: number, length: number, index = 0, count = 1) {
  const seconds = profile.seconds / (settings.speed ?? 1);
  const stagger = settings.stagger ?? profile.stagger;
  const delay = settings.delay ?? 0;
  const hold = Math.max(0, length - .5);
  const total = seconds + delay + stagger * (count - 1);
  const fit = Math.min(1, hold / total);
  const unitDelay = fit * (delay + stagger * orderIndex(settings, index, count));
  const start = (profile.phase === "exit" ? length - total * fit : 0) + unitDelay;
  const age = time - start;
  const progress = profile.phase === "loop"
    ? (age >= 0 && time < hold ? (age % seconds) / seconds : 0)
    : fit > 0 ? clamp(age / (seconds * fit)) : (profile.phase === "exit" ? 0 : 1);
  const phase = easeTitle(progress, profile.ease);
  const effective = titleStrength(settings, time, length);
  const adjust = profile.adjust;
  const amount = settings.amount ?? adjust?.default;
  const axis = (name: Axis, rest = 0) => {
    const value = interpolation(profile.tracks[name], phase, rest);
    let factor = 1;
    if (adjust?.key === name && name !== "glow" && amount !== undefined) {
      if (name === "scale") {
        if (adjust.default >= 100) factor = value >= 1 ? (amount - 100) / (adjust.default - 100) : 1;
        else factor = value >= 1 ? amount / adjust.default : 1;
      } else factor = amount / adjust.default;
    }
    if (adjust?.key === "impact" && (name === "x" || name === "shadow")) factor *= (amount ?? 100) / 100;
    if (settings.reverse && (name === "travel" || (name === "y" && profile.direction === "vertical") || name === "tilt")) factor *= -1;
    return rest + (value - rest) * effective * factor;
  };
  return {
    phase, alpha: clamp(axis("alpha", 1)), scale: Math.max(.001, axis("scale", 1)),
    width: Math.max(.01, axis("width", 1)), x: axis("x"), y: axis("y"), travel: axis("travel"),
    rise: axis("rise"), blur: Math.max(0, axis("blur")), tilt: clamp(axis("tilt"), -90, 90),
    rgb: axis("rgb") * 6, glow: Math.max(0, axis("glow", 1)), shadow: Math.max(0, axis("shadow")),
  };
}

export function titleMotionStyle(settings: TitleAnimation, profile: Profile, time: number, length: number,
  color: string, index = 0, count = 1): CSSProperties {
  const pose = titleMotionPose(settings, profile, time, length, index, count);
  const tilt = pose.tilt ? `perspective(36cqh) rotateX(${pose.tilt}deg)` : "";
  const shadows = [];
  if (pose.shadow) shadows.push(`0 .15em .1em rgb(0 0 0 / ${clamp(pose.shadow)})`);
  if (pose.rgb) shadows.push(`${-pose.rgb / 10.8}cqh 0 #ff3255`, `${pose.rgb / 10.8}cqh 0 #1accec`);
  if (profile.style === "neon") {
    const halo = profile.adjust?.key === "glow" ? (settings.amount ?? 100) / 100 : 1;
    const glow = `color-mix(in srgb,${color} ${clamp(pose.glow)*100}%,transparent)`;
    shadows.push(`0 0 ${.11 * halo}em ${glow}`, `0 0 ${.28 * halo}em ${glow}`);
  }
  const strength = titleStrength(settings, time, length);
  const tilted = profile.direction === "hinge" && settings.reverse ? "top" : "bottom";
  const transform = `translate(calc(${pose.x / 10.8}cqh + ${pose.travel * 100}cqw),calc(${pose.y / 10.8}cqh + ${pose.rise * 100}%)) ${tilt} scale(${pose.scale * pose.width},${pose.scale})`;
  const effect: CSSProperties = {
    display: "block", opacity: pose.alpha, transform, transformOrigin: tilt ? `center ${tilted}` : undefined,
    filter: pose.blur > 0 ? `blur(${pose.blur / 10.8}cqh)` : undefined,
    textShadow: shadows.length ? shadows.join(",") : undefined,
  };
  if (profile.shape === "scanlines") {
    effect.maskImage = "repeating-linear-gradient(#000 0 0.24cqh,#0007 0.24cqh 0.4cqh)";
  } else if (profile.shape === "shine" && strength && pose.phase < 1) {
    const angle = settings.amount ?? profile.adjust?.default ?? 22;
    const center = pose.phase * 132 - 16;
    effect.backgroundImage = `linear-gradient(${90 + angle}deg,${color} ${center - 14}%,color-mix(in srgb,${color},white ${Math.min(100, strength * 85)}%) ${center}%,${color} ${center + 14}%)`;
    effect.backgroundClip = "text";
    effect.color = "transparent";
  }
  return effect;
}

export function titleMotionMask(settings: TitleAnimation, profile: Profile, time: number, length: number,
  x: number, y: number, font: number): CSSProperties | undefined {
  if (!titleStrength(settings, time, length)) return undefined;
  const { phase } = titleMotionPose(settings, profile, time, length);
  if (profile.shape === "baseline" && phase < 1) {
    const edge = font * .575 * (settings.amount ?? 100) / 100;
    return { clipPath: `inset(0 0 ${clamp(50 - y - edge, 0, 100)}% 0)` };
  }
  if (profile.shape === "wipe") {
    const exit = profile.phase === "exit";
    const traveling = clamp(phase * 100 + (settings.reverse ? -x : x), 0, 100);
    const edge = exit ? 100 - traveling : traveling;
    if ((exit && phase === 0) || (!exit && phase === 1)) return undefined;
    if ((exit && phase === 1) || (!exit && phase === 0)) return { opacity: 0 };
    const angle = (settings.reverse ? (exit ? 90 : 270) : (exit ? 270 : 90));
    const soft = settings.amount ?? profile.adjust?.default ?? 0;
    return { maskImage: `linear-gradient(${angle}deg,#000 ${edge - soft}%,transparent ${edge}%)` };
  }
  if (profile.shape === "spot" && phase < 1) {
    const radius = 5 + (settings.amount ?? 100) / 100 * 95 * phase;
    return { maskImage: `radial-gradient(ellipse ${radius}% ${radius * 1.5}% at ${x + 5 + 90 * phase}% ${50 + y}%,#000 75%,transparent)` };
  }
  return undefined;
}
