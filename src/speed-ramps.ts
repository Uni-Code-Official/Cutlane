import { clamp, createTrack, endOf, newClip, sliceClip, uid, type Clip, type Project } from "./model";

export const speedRamps = ["Hero moment", "Bullet time", "Montage pulse", "Flash in / out"] as const;
export type SpeedRamp = typeof speedRamps[number];
export type RetimeInterpolation = "standard" | "frameBlend" | "opticalFlow";
export type SpeedControls = [number, number, number, number];
export type EditableRetime = { base: Clip; controls: SpeedControls; interpolation: RetimeInterpolation };

export function curveSpeed([a, b, c, d]: SpeedControls, at: number) {
  const rest = 1 - at;
  return a * rest ** 3 + 3 * b * rest ** 2 * at + 3 * c * rest * at ** 2 + d * at ** 3;
}

function makeRamp(project: Project, clip: Clip, name: string, weightAt: (at: number) => number, editable?: EditableRetime): Clip {
  const frames = Math.max(4, Math.round(clip.length * project.fps));
  const count = Math.min(24, frames);
  const time = (index: number) => clip.length * Math.round(index * frames / count) / frames;
  const parts = Array.from({ length: count }, (_, index) => {
    const at = time(index);
    const length = time(index + 1) - at;
    return { at, length, weight: weightAt((at + length / 2) / clip.length) };
  });
  const consumed = clip.length * clip.rate;
  const rate = (weight: number, factor: number) => clamp(weight * factor, .1, 10);
  let lo = 0, hi = 100;
  for (let i = 0; i < 42; i++) {
    const factor = (hi + lo) / 2;
    if (parts.reduce((sum, part) => sum + part.length * rate(part.weight, factor), 0) > consumed) hi = factor;
    else lo = factor;
  }
  const track = { ...createTrack("video"), name: editable ? name : "Speed ramp" };
  let source = clip.source;
  const children = parts.map(({ at, length, weight }, index) => {
    const speed = index === parts.length - 1 ? clamp((clip.source + consumed - source) / length, .1, 10) : rate(weight, (hi + lo) / 2);
    const segment = { ...sliceClip(clip, at, length), id: uid(), trackId: track.id, start: at, source,
      rate: speed, transition: undefined, retimeInterpolation: editable?.interpolation };
    source += length * speed;
    return segment;
  });
  const parent = project.tracks.find(({ id }) => id === clip.trackId)!;
  return { ...newClip(parent, clip.start), id: clip.id, label: `${clip.label} · ${name}`, length: clip.length,
    transition: clip.transition, retimeCurve: editable, compound: { duration: clip.length, tracks: [track], clips: children } };
}

export function canEditRetime(project: Project, clip: Clip | undefined): clip is Clip {
  if (!clip || clip.linkId || clip.motionParent || project.clips.some((item) => item.motionParent === clip.id) ||
      !project.tracks.some(({ id, kind, locked }) => id === clip.trackId && kind === "video" && !locked) || clip.length < 4 / project.fps) return false;
  if (clip.retimeCurve && clip.compound) return clip.source === 0 && Math.abs(clip.length - clip.compound.duration) < 1e-6;
  return !clip.compound && project.assets.some(({ id, kind }) => id === clip.assetId && kind === "video") && clip.rate > .1 && clip.rate < 10;
}

export function applyRetimeCurve(project: Project, clip: Clip, controls: SpeedControls, interpolation: RetimeInterpolation) {
  if (!canEditRetime(project, clip) || !controls.every((point) => point >= .25 && point <= 4)) throw new Error("Select an unlocked video clip and use speed weights between 0.25 and 4.");
  const base = clip.retimeCurve?.base ?? clip;
  const original = { ...base, id: clip.id, start: clip.start, trackId: clip.trackId, transition: clip.transition };
  const ramp = makeRamp(project, original, "Bézier retime", (at) => curveSpeed(controls, at), { base, controls, interpolation });
  return { ...project, clips: project.clips.map((item) => item.id === clip.id ? ramp : item) };
}

function rateShape(preset: SpeedRamp, time: number, beat: number) {
  const offset = (time - beat) / (time < beat ? beat : 1 - beat);
  switch (preset) {
    case "Hero moment": return 1.35 - 1.1 * Math.exp(-(offset ** 2) / .12);
    case "Bullet time": return .18 + 1.7 * Math.min(1, Math.abs(offset) ** 3 * 7);
    case "Montage pulse": return 1 + .63 * Math.cos(offset * Math.PI * 3);
    case "Flash in / out": return .7 + 1.6 * Math.abs(offset) ** 4;
  }
}

export function rampSelectedClips(project: Project, selected: ReadonlySet<string>, preset: SpeedRamp, alignBeats: boolean, playhead: number) {
  const unlocked = new Set(project.tracks.filter((track) => track.kind === "video" && !track.locked).map(({ id }) => id));
  const videos = new Set(project.assets.filter((asset) => asset.kind === "video").map(({ id }) => id));
  const eligible = (clip: Clip) => selected.has(clip.id) && !clip.linkId && !clip.compound && unlocked.has(clip.trackId) &&
    !clip.motionParent && !project.clips.some((item) => item.motionParent === clip.id) &&
    videos.has(clip.assetId ?? "") && clip.length >= 4 / project.fps && clip.rate > .1 && clip.rate < 10;
  if (!project.clips.some(eligible)) throw new Error("Select an unlocked, unlinked video of at least four frames at a speed between 0.1× and 10×.");
  const beats = (project.markers ?? []).filter(({ kind }) => kind === "beat" || kind === "bar");
  const clips = project.clips.map((clip) => {
    if (!eligible(clip)) return clip;
    const focus = playhead > clip.start && playhead < endOf(clip) ? playhead : clip.start + clip.length / 2;
    const closest = alignBeats ? beats.filter(({ at }) => at >= clip.start + clip.length * .22 && at <= clip.start + clip.length * .78)
      .reduce<number | undefined>((best, { at }) => best === undefined || Math.abs(at - focus) < Math.abs(best - focus) ? at : best, undefined) : undefined;
    const beat = closest === undefined ? .5 : (closest - clip.start) / clip.length;
    return makeRamp(project, clip, preset, (at) => rateShape(preset, at, beat));
  });
  return { ...project, clips };
}
