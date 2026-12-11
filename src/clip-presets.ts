import { validPresetCurve } from "./preset-curve";
import type { Grade } from "./grade";
import { clipMotionProfile, type ClipMotion } from "./clip-motion";
import type { FrameInput } from "./frame-effects";
import { keyChannels, type Clip, type Key, type TrackKind } from "./model";
import { validTextVisual } from "./preset-text";
import { geometryKeys, shapes } from "./mask";

const storageKey = "cutlane.clip-presets.v1";
export const clipPresetLimit = 4_000_000;
export type StyleKind = Exclude<TrackKind, "audio">;
export const macroParameters = {
  opacity: { label: "Opacity", min: 0, max: 100 },
  contrast: { label: "Contrast", min: -100, max: 100 },
  saturation: { label: "Saturation", min: -100, max: 100 },
  strength: { label: "Motion strength", min: 0, max: 175 },
} as const;
export type Macro = keyof typeof macroParameters;
export type ClipStyle = Pick<Clip, "x" | "y" | "scale" | "rotation" | "opacity" | "keys" | "interpolation" |
  "visualFadeIn" | "visualFadeOut" | "zoomIn" | "zoomOut" | "motions" | "look" | "effects" | "frameInputs" |
  "grades" | "exposure" | "contrast" | "saturation" | "temperature" | "fontSize" | "color" | "textVisual" | "textBox" | "textOutline">;
export type ClipPreset = {
  version: 1;
  id: string;
  name: string;
  category: string;
  tags: string[];
  kind: StyleKind;
  duration: number;
  favorite: boolean;
  macros: Macro[];
  style: ClipStyle;
};

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const number = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && min <= value && value <= max;
const string = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const id = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value);
const color = (value: unknown) => string(value, 7) && /^#[\da-f]{6}$/i.test(value);
const optional = (value: unknown, validate: (input: unknown) => boolean) => value === undefined || validate(value);
const array = (value: unknown, max: number, validate: (item: unknown, index: number) => boolean): value is unknown[] =>
  Array.isArray(value) && value.length <= max && value.every(validate);
const interpolation = (value: unknown) => value === "linear" || value === "smooth" || value === "hold";
const scalars = (value: unknown) => isRecord(value) && Object.keys(value).length <= 120 && Object.entries(value).every(([key, input]) =>
  id(key) && key !== "constructor" && (number(input, -1e6, 1e6) || string(input, 100) || typeof input === "boolean"));
const coordinates = (value: unknown, size: number, min: number, max: number) =>
  array(value, size, (item) => number(item, min, max)) && value.length === size;

function validKeys(value: unknown, duration: number): boolean {
  return array(value, 10_000, (key) => isRecord(key) && number(key.at, 0, duration + 0.00001) &&
    keyChannels.every((channel) => optional(key[channel], (input) => number(input, -720, 720))) &&
    optional(key.curves, (curves) => isRecord(curves) && Object.entries(curves).every(([channel, handles]) =>
      keyChannels.some((name) => name === channel) && coordinates(handles, 2, 0, 1))));
}

function validMask(value: unknown): boolean {
  const geometry = (input: unknown) => isRecord(input) && geometryKeys.every((key) => number(input[key], -720, 720));
  return isRecord(value) && geometry(value) && id(value.id) &&
    shapes.some((shape) => shape.toLowerCase() === value.shape) &&
    ["add", "intersect", "subtract"].includes(String(value.operation)) &&
    typeof value.inverted === "boolean" && typeof value.enabled === "boolean" &&
    optional(value.interpolation, interpolation) && optional(value.points, (points) => array(points, 48, (point) => coordinates(point, 2, -1000, 1000))) &&
    array(value.keys, 10_000, (item) => isRecord(item) && number(item.at, 0, 86400) && geometry(item) &&
      optional(item.curves, (curves) => isRecord(curves) && Object.entries(curves).every(([channel, handles]) =>
        geometryKeys.some((key) => key === channel) && coordinates(handles, 2, 0, 1))));
}

function validFrameInput(value: unknown): boolean {
  if (!isRecord(value) || value.asset !== undefined) return false;
  for (const key of ["amount", "x", "y", "radius", "mix", "speed", "seed"])
    if (!optional(value[key], (input) => number(input, -1e6, 1e6))) return false;
  for (const key of ["mode", "channel", "blend"])
    if (!optional(value[key], (input) => string(input, 100))) return false;
  const table = (data: unknown) => array(data, 3500, (row) => array(row, 12, (point) => number(point, -1e6, 1e6)));
  return optional(value.reverse, (input) => typeof input === "boolean") && optional(value.options, scalars) &&
    optional(value.mask, validMask) && optional(value.mesh, table) && optional(value.brush, table) &&
    optional(value.track, (track) => validKeys(track, 86400)) && optional(value.lut, (cube) => {
      if (!isRecord(cube) || typeof cube.size !== "number" || !Number.isInteger(cube.size) || cube.size < 2 || cube.size > 48 ||
          !coordinates(cube.min, 3, -1e6, 1e6) || !coordinates(cube.max, 3, -1e6, 1e6)) return false;
      const min = cube.min as number[], max = cube.max as number[];
      return min.every((v, i) => max[i] > v) && coordinates(cube.data, 3*cube.size**3, -1e6, 1e6);
    });
}

export function validGrade(value: unknown): value is Grade {
  return isRecord(value) && id(value.id) && typeof value.enabled === "boolean" &&
    coordinates(value.lift, 3, -4, 4) && coordinates(value.gamma, 3, 0.01, 10) && coordinates(value.gain, 3, 0, 10) &&
    ["exposure", "saturation", "hue"].every((key) => number(value[key], -720, 720)) &&
    ["contrast", "temperature", "tint"].every((key) => optional(value[key], (input) => number(input, -10, 10))) &&
    isRecord(value.curves) && Object.values(value.curves).length === 4 &&
    ["all", "red", "blue", "green"].every((key) => array((value.curves as Record<string, unknown>)[key], 64,
      (point) => coordinates(point, 2, 0, 1)));
}

function macrosFor(kind: StyleKind, style: ClipStyle): Macro[] {
  if (kind === "effect") return [];
  return ["opacity", ...(kind === "video" ? ["contrast", "saturation"] as const : []),
    ...(style.motions?.length ? ["strength"] as const : [])];
}

export function parseClipPreset(value: unknown): ClipPreset {
  if (!isRecord(value) || value.version !== 1 || !id(value.id) || !string(value.name, 70) || !value.name.trim() ||
      !string(value.category, 40) || !array(value.tags, 12, (tag) => string(tag, 30)) ||
      (value.kind !== "video" && value.kind !== "text" && value.kind !== "effect") ||
      !number(value.duration, 0.001, 86400) || !isRecord(value.style)) throw new Error("Choose a valid Cutlane clip preset.");
  const style = value.style;
  if (!id(style.look) || !array(style.effects, 200, id) || !validKeys(style.keys, Number(value.duration)) ||
      !number(style.x, -150, 150) || !number(style.y, -150, 150) || !number(style.scale, 5, 400) ||
      !number(style.rotation, -720, 720) || !number(style.opacity, 0, 100) || !number(style.fontSize, 1, 30) || !color(style.color) ||
      !optional(style.interpolation, interpolation) || !optional(style.textVisual, validTextVisual) ||
      !["textBox", "textOutline"].every((key) => optional(style[key], (input) => typeof input === "boolean")) ||
      !["visualFadeIn", "visualFadeOut", "zoomIn", "zoomOut"].every((key) => optional(style[key], (input) => number(input, 0, 86400))) ||
      !["exposure", "contrast", "saturation", "temperature"].every((key) => optional(style[key], (input) => number(input, -100, 100))) ||
      !optional(style.grades, (grades) => array(grades, 100, validGrade)) ||
      !optional(style.frameInputs, (inputs) => isRecord(inputs) && Object.keys(inputs).length <= 200 &&
        Object.entries(inputs).every(([key, input]) => id(key) && key !== "constructor" && validFrameInput(input))) ||
      !optional(style.motions, (motions) => array(motions, 200, (motion) => isRecord(motion) && id(motion.id) &&
        /^a\d{3}$/.test(motion.id) && !!clipMotionProfile(motion.id) && motion.asset === undefined && validPresetCurve(motion.strengthKeys) &&
        ["strength", "speed", "duration", "delay", "seed"].every((key) => optional(motion[key], (input) => number(input, 0, 100000))) &&
        optional(motion.ease, (ease) => ["Default", "Linear", "In", "Out", "Smooth", "Bounce"].includes(String(ease))) &&
        optional(motion.options, scalars)))) throw new Error("The clip preset contains unsupported styling data.");
  const { x, y, scale, rotation, opacity, look, effects, keys, fontSize, color: foreground, interpolation: ease,
    visualFadeIn, visualFadeOut, zoomIn, zoomOut, motions, frameInputs, grades, exposure, contrast, saturation, temperature,
    textVisual, textBox, textOutline } = style;
  const portable = { x, y, scale, rotation, opacity, look, effects, keys, fontSize, color: foreground, interpolation: ease,
    visualFadeIn, visualFadeOut, zoomIn, zoomOut, motions, frameInputs, grades, exposure, contrast, saturation, temperature,
    textVisual, textBox, textOutline } as ClipStyle;
  const supported = macrosFor(value.kind, portable);
  const macros = Array.isArray(value.macros) ? supported.filter((macro) => (value.macros as unknown[]).includes(macro)) : [];
  return { version: 1, id: value.id, name: value.name.trim(), category: value.category.trim() || "Custom",
    kind: value.kind, tags: [...new Set((value.tags as string[]).map((tag) => tag.trim()).filter(Boolean))], duration: Number(value.duration),
    macros, style: portable, favorite: value.favorite === true };
}

export function captureClipPreset(clip: Clip, kind: StyleKind, name: string, category: string, tags: string[], macros: Macro[]) {
  const stripMotionMedia = ({ asset, ...motion }: ClipMotion) => motion;
  const stripEffectMedia = ([key, { asset, ...input }]: [string, FrameInput]) => [key, input];
  const style = { ...clip, motions: clip.motions?.map(stripMotionMedia),
    frameInputs: clip.frameInputs && Object.fromEntries(Object.entries(clip.frameInputs).map(stripEffectMedia)) };
  return parseClipPreset({ version: 1, id: crypto.randomUUID(), name, category, tags, kind, duration: clip.length, macros, style });
}

export function macroChoices(kind: StyleKind, clip: Clip) { return macrosFor(kind, clip); }

export function applyClipPreset(clip: Clip, preset: ClipPreset, overrides: Partial<Record<Macro, number>> = {}): Clip {
  const factor = clip.length / preset.duration;
  const scaleKeys = (keys: Key[]) => keys.map((key) => ({ ...key, at: key.at * factor }));
  const overridesForStyle = Object.fromEntries(preset.macros.filter((macro) => macro !== "strength" && overrides[macro] !== undefined)
    .map((macro) => [macro, overrides[macro]]));
  const strength = preset.macros.includes("strength") ? overrides.strength : undefined;
  const opacity = preset.macros.includes("opacity") ? overrides.opacity : undefined;
  const { textVisual, textOutline, textBox, fontSize, color, ...style } = preset.style;
  const scaleTime = (time?: number) => time === undefined ? undefined : time * factor;
  const motions = style.motions?.map((motion) => ({ ...motion,
    delay: scaleTime(motion.delay), duration: scaleTime(motion.duration), strength: strength ?? motion.strength }));
  const keys = scaleKeys(style.keys).map((key) => (opacity === undefined || key.opacity === undefined ? key
    : { ...key, opacity: Math.min(100, Math.max(0, key.opacity + opacity - style.opacity)) }));
  return { ...clip, ...style, ...overridesForStyle, keys, motions,
    visualFadeIn: scaleTime(style.visualFadeIn), visualFadeOut: scaleTime(style.visualFadeOut),
    zoomIn: scaleTime(style.zoomIn), zoomOut: scaleTime(style.zoomOut),
    ...(preset.kind === "text" ? { textVisual, textOutline, textBox, fontSize, color } : {}) };
}

export function loadClipPresets(): ClipPreset[] {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((item) => { try { return [parseClipPreset(item)]; } catch { return []; } });
  } catch { return []; }
}

export function storeClipPresets(presets: ClipPreset[]) { localStorage.setItem(storageKey, JSON.stringify(presets)); }
