import { createTrack, emptyProject, newClip, type Clip, type Project } from "./model";
import { captionClips, subtitleImportLimit } from "./subtitles";
import type { Caption } from "./plugin-schema";

export const callToActionTitles = {
  subscribe: { text: "Subscribe", color: "#FF675F", from: { scale: 70 }, enter: { scale: 100 } },
  follow: { text: "Follow", color: "#77DDFF", from: { x: -12 }, enter: { x: 0 } },
  like: { text: "Like", color: "#FFC86C", from: { rotation: -12, scale: 80 }, enter: { rotation: 0, scale: 100 } },
  bio: { text: "Link in bio", color: "#B4F2A5", from: { y: 22 }, enter: { y: 12 } },
} satisfies Record<string, { text: string; color: string; from: Partial<Clip>; enter: Partial<Clip> }>;

export function callToAction(id: keyof typeof callToActionTitles): Partial<Clip> {
  const recipe = callToActionTitles[id];
  return {
    label: recipe.text, text: recipe.text, color: recipe.color, fontSize: 8,
    textBox: true, y: 12, length: 4, opacity: 0, ...recipe.from,
    interpolation: "smooth",
    keys: [{ at: .5, opacity: 100, ...recipe.enter }, { at: 3.55, opacity: 100 }, { at: 3.97, opacity: 0 }],
  };
}

export function emphasizeCaptions(project: Project, selection: ReadonlySet<string>, palette: string) {
  const locked = new Set(project.tracks.filter(({ locked }) => locked).map(({ id }) => id));
  const eligible = captionClips(project).filter(({ trackId }) => !locked.has(trackId));
  const selected = eligible.filter(({ id }) => selection.has(id));
  const targets = new Set((selection.size ? selected : eligible).map(({ id }) => id));
  if (!targets.size) throw new Error("Select an unlocked caption or clear the selection to style all captions.");
  return {
    ...project,
    clips: project.clips.map((clip) => targets.has(clip.id) ? {
      ...clip,
      textVisual: { ...clip.textVisual, animation: { id: "ta055", parameters: { palette } } },
    } : clip),
  };
}

export function readTitleCsv(value: string): Caption[] {
  if (value.length > subtitleImportLimit) throw new Error("CSV exceeds 256 KB.");
  const source = value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  // Each match consumes one CSV field, including its separator when present.
  const field = /(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/gy;
  while (field.lastIndex < source.length) {
    const match = field.exec(source);
    if (!match) throw new Error("Invalid CSV quoting. Escape quotes inside a field by doubling them.");
    row.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    if (match[3] !== ",") {
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
    }
  }
  if (row.length) {
    row.push("");
    rows.push(row);
  }
  const header = rows.shift()?.map((cell) => cell.trim().toLowerCase()) ?? [];
  if (header.length !== 3 || new Set(header).size !== 3 || !["start", "end", "text"].every((name) => header.includes(name)))
    throw new Error("CSV needs start, end and text columns.");
  if (!rows.length || rows.length > 2000) throw new Error("Import 1–2,000 CSV rows at a time.");
  const startIndex = header.indexOf("start");
  const endIndex = header.indexOf("end");
  const textIndex = header.indexOf("text");
  return rows.map((cells, index) => {
    const start = Number(cells[startIndex]);
    const end = Number(cells[endIndex]);
    const text = cells[textIndex]?.trim();
    if (cells.length !== header.length || !cells[startIndex]?.trim() || !cells[endIndex]?.trim() ||
        !(start >= 0 && end > start && end <= 86400) || !text || text.length > 1000)
      throw new Error(`CSV data row ${index + 1} needs valid start and end seconds and up to 1,000 text characters.`);
    return { start, end, text };
  }).sort((a, b) => a.start - b.start);
}

export function tutorialProject(): Project {
  const project = { ...emptyProject(), name: "Learn Cutlane" };
  const track = createTrack("text");
  track.name = "Practice titles";
  const first = { ...newClip(track, 0), ...callToAction("follow"), label: "Practice title", text: "Your first edit" };
  const end = { ...newClip(track, 4), ...callToAction("subscribe"), label: "End screen", text: "Made in Cutlane" };
  return { ...project, tracks: [track, ...project.tracks], clips: [first, end] };
}
