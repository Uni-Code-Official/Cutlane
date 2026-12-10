import { createTrack, type Clip, type LayoutCell, type Project } from "./model";

export const splitLayouts = {
  "Two-up": [[0, 0, 50, 100], [50, 0, 50, 100]],
  "Three-up": [[0, 0, 34, 100], [34, 0, 33, 100], [67, 0, 33, 100]],
  "Four-way grid": [[0, 0, 50, 50], [50, 0, 50, 50], [0, 50, 50, 50], [50, 50, 50, 50]],
  Reaction: [[68, 65, 29, 30], [0, 0, 100, 100]],
  "Talking head and B-roll": [[0, 0, 38, 100], [38, 0, 62, 100]],
} as const;

export type SplitLayout = keyof typeof splitLayouts;

export function arrangeSplitLayout(project: Project, selected: ReadonlySet<string>, name: SplitLayout): Project {
  const lanes = new Set(project.tracks.filter((track) => track.kind === "video" && !track.locked).map(({ id }) => id));
  const clips = project.clips.filter((clip) => selected.has(clip.id) && !!clip.assetId && lanes.has(clip.trackId));
  const cells = splitLayouts[name];
  if (clips.length !== cells.length)
    throw new Error(`Select ${cells.length} unlocked picture clips for ${name}.`);
  const at = Math.min(...clips.map((clip) => clip.start));
  const placed = clips.map((clip, index) => {
    const [x, y, width, height] = cells[index];
    const layoutCell: LayoutCell = { x, y, width, height };
    const track = { ...createTrack("video"), name: `${name} · ${index + 1}` };
    const item: Clip = { ...clip, start: at, trackId: track.id, layoutCell, fit: "cover",
      x: 0, y: 0, scale: 100, rotation: 0, transition: undefined, linkId: undefined,
      keys: clip.keys.flatMap(({ at, opacity, curves }) => opacity === undefined ? [] : [{ at, opacity, curves: { opacity: curves?.opacity } }]) };
    return { track, item };
  });
  const used = new Set(clips.map(({ id }) => id));
  return { ...project, tracks: [...placed.map(({ track }) => track), ...project.tracks],
    clips: [...project.clips.filter(({ id }) => !used.has(id)), ...placed.map(({ item }) => item)] };
}
