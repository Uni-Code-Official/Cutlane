import { createTrack, durationOf, newClip, uid, type Asset, type Clip, type Project, type Track } from "./model";
import { timecodeSeconds } from "./multicam";

export const interchangeFormats = { edl: "CMX 3600 EDL", fcpxml: "Final Cut Pro XML", otio: "OpenTimelineIO" } as const;
export type InterchangeFormat = keyof typeof interchangeFormats;
type Item = { name: string; path?: string; start: number; length: number; source: number; fullLength?: number };
type Lane = { kind: "video" | "audio"; name: string; clips: Item[] };
type EditList = { name: string; lanes: Lane[] };

const rational = (seconds: number, fps: number) => ({ OTIO_SCHEMA: "RationalTime.1", value: Math.round(seconds * fps), rate: fps });
const range = (start: number, duration: number, fps: number) =>
  ({ OTIO_SCHEMA: "TimeRange.1", start_time: rational(start, fps), duration: rational(duration, fps) });
const filePath = (path: string) => path.replace(/^file:\/\/localhost(?=\/)/i, "file://").replace(/^file:\/\/\/(?=[A-Z]:\/)/i, "").replace(/^file:\/\//i, "");
const decodePath = (path: string) => {
  try { return decodeURIComponent(filePath(path)); } catch { return filePath(path); }
};
const fileUrl = (path: string) => path.startsWith("file:") ? path
  : `file://${path.startsWith("/") ? "" : "/"}${path.replace(/\\/g, "/").split("/").map((part) => encodeURIComponent(part).replace(/%3A/g, ":")).join("/")}`;
const equivalentPath = (path: string) => decodePath(path).replace(/\\/g, "/").toLowerCase();
const escapeXml = (value: string) => value.replace(/[<>&"']/g, (ch) =>
  ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[ch]!);

function editList(project: Project): EditList {
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const lanes = project.tracks.flatMap((track): Lane[] => {
    if ((track.kind !== "video" && track.kind !== "audio") || track.hidden || track.muted && track.kind === "audio") return [];
    const clips = project.clips.filter((clip) => clip.trackId === track.id).sort((a, b) => a.start - b.start)
      .flatMap((clip) => {
        const asset = assets.get(clip.assetId ?? "");
        return asset ? [{ name: clip.label, path: asset.path, start: clip.start, length: clip.length,
          source: clip.source, fullLength: asset.duration }] : [];
      });
    return clips.length ? [{ name: track.name, kind: track.kind, clips }] : [];
  });
  return { name: project.name, lanes };
}

export function writeInterchange(project: Project, format: InterchangeFormat) {
  const { name, lanes } = editList(project);
  const fps = project.fps;
  if (!lanes.length) throw new Error("There are no media edits to interchange.");
  if (format === "edl") {
    const track = lanes.find((lane) => lane.kind === "video") ?? lanes[0];
    const tc = (at: number) => {
      const frames = Math.max(0, Math.round(at * fps)), seconds = Math.floor(frames / fps);
      return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60, frames % fps].map((n) => String(n).padStart(2, "0")).join(":");
    };
    return `TITLE: ${name.replace(/[\r\n]/g, " ")}\nFCM: NON-DROP FRAME\n* FRAME RATE: ${fps}\n\n` +
      track.clips.map((clip, index) => {
        const event = String(index + 1).padStart(3, "0");
        return `${event}  AX       ${track.kind === "video" ? "V" : "A"}     C        ${tc(clip.source)} ${tc(clip.source + clip.length)} ${tc(clip.start)} ${tc(clip.start + clip.length)}\n* FROM CLIP NAME: ${clip.name.replace(/[\r\n]/g, " ")}\n* SOURCE FILE: ${clip.path?.replace(/[\r\n]/g, "") ?? ""}\n`;
      }).join("\n");
  }
  if (format === "fcpxml") {
    const duration = durationOf(project);
    const seconds = (value: number) => `${Math.round(value * fps)}/${fps}s`;
    const paths = new Map<string, { id: string; item: Item; kind: Lane["kind"] }>();
    for (const lane of lanes) for (const item of lane.clips) {
      if (item.path && !paths.has(item.path)) paths.set(item.path, { id: `r${paths.size + 2}`, item, kind: lane.kind });
    }
    const resources = [...paths].map(([path, { id, item, kind }]) =>
      `<asset id="${id}" name="${escapeXml(item.name)}" start="0s" duration="${seconds(item.fullLength ?? item.source + item.length)}" ${kind === "video" ? 'hasVideo="1" format="r1"' : 'hasAudio="1"'}><media-rep kind="original-media" src="${escapeXml(fileUrl(path))}"/></asset>`).join("\n");
    const clips = lanes.flatMap((lane, index) => lane.clips.map((clip) =>
      `<asset-clip name="${escapeXml(clip.name)}" ref="${paths.get(clip.path!)!.id}" lane="${lane.kind === "audio" ? -index - 1 : lanes.length - index}" offset="${seconds(clip.start)}" start="${seconds(clip.source)}" duration="${seconds(clip.length)}"/>`)).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.10"><resources><format id="r1" frameDuration="1/${fps}s" width="${project.width}" height="${project.height}"/>\n${resources}</resources><library><event name="Cutlane"><project name="${escapeXml(name)}"><sequence format="r1" duration="${seconds(duration)}" tcStart="0s"><spine><gap name="Timeline" offset="0s" start="0s" duration="${seconds(duration)}">\n${clips}</gap></spine></sequence></project></event></library></fcpxml>\n`;
  }
  const children = lanes.map((lane) => {
    let position = 0;
    const entries = lane.clips.flatMap((clip) => {
      const gap = clip.start - position;
      if (gap < -0.00001) throw new Error("Put overlapping clips on different tracks before exporting OpenTimelineIO.");
      position = clip.start + clip.length;
      const media_reference = { OTIO_SCHEMA: "ExternalReference.1", target_url: fileUrl(clip.path!), name: clip.name,
        available_range: range(0, clip.fullLength ?? clip.source + clip.length, fps), metadata: {} };
      return [
        ...(gap > .00001 ? [{ OTIO_SCHEMA: "Gap.1", name: "", source_range: range(0, gap, fps), metadata: {} }] : []),
        { OTIO_SCHEMA: "Clip.2", name: clip.name, source_range: range(clip.source, clip.length, fps),
          media_references: { DEFAULT_MEDIA: media_reference }, active_media_reference_key: "DEFAULT_MEDIA", metadata: {}, effects: [], markers: [] },
      ];
    });
    return { OTIO_SCHEMA: "Track.1", name: lane.name, kind: lane.kind === "audio" ? "Audio" : "Video", children: entries, metadata: {}, effects: [], markers: [] };
  });
  return JSON.stringify({ OTIO_SCHEMA: "Timeline.1", name, tracks: { OTIO_SCHEMA: "Stack.1", name: "Tracks", children, metadata: {}, effects: [], markers: [] }, metadata: {} }, null, 2);
}

export function readInterchange(text: string, extension: string, fps: number): EditList {
  if (text.length > 8_000_000) throw new Error("Choose an edit list under 8 MB.");
  if (extension === "edl") {
    const title = /^TITLE:\s*(.*)$/mi.exec(text)?.[1]?.trim() || "EDL timeline";
    const rate = Number(/^\* FRAME RATE:\s*(\d+(?:\.\d+)?)$/mi.exec(text)?.[1]) || fps;
    const dropFrame = /^FCM:\s*DROP FRAME/mi.test(text);
    const lanes = new Map<string, Lane>();
    for (const block of text.split(/(?=^\s*\d{3,}\s+\S+\s+[A-Z0-9/]+\s+)/m)) {
      const event = /^\s*\d+\s+\S+\s+([A-Z0-9/]+)\s+C\s+([\d:;]+)\s+([\d:;]+)\s+([\d:;]+)\s+([\d:;]+)/m.exec(block);
      if (!event) continue;
      const [, channel, a, , c, d] = event;
      const parse = (value: string) => timecodeSeconds(dropFrame ? value.replace(/:(?=\d+$)/, ";") : value, rate);
      const source = parse(a), start = parse(c), end = parse(d);
      if (source === undefined || start === undefined || end === undefined || end <= start) continue;
      const lane = lanes.get(channel) ?? { name: `EDL ${channel}`, kind: channel.startsWith("A") ? "audio" : "video", clips: [] };
      lane.clips.push({ name: /\* FROM CLIP NAME:\s*(.+)/i.exec(block)?.[1].trim() || "EDL clip",
        path: /\* SOURCE FILE:\s*(.+)/i.exec(block)?.[1].trim(), source, start, length: end - start });
      lanes.set(channel, lane);
    }
    const result = [...lanes.values()];
    const first = result.reduce((lowest, lane) => lane.clips.reduce((min, clip) => Math.min(min, clip.start), lowest), Infinity);
    const origin = Number.isFinite(first) ? Math.floor(first / 3600) * 3600 : 0;
    if (origin) for (const lane of result) for (const clip of lane.clips) clip.start -= origin;
    return { name: title, lanes: result };
  }
  if (extension === "fcpxml") {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("The FCPXML file is invalid.");
    const sequence = doc.querySelector("project sequence");
    if (!sequence) throw new Error("The FCPXML file has no project sequence.");
    const resources = new Map([...doc.querySelectorAll("resources asset")].map((asset) => [asset.id, asset]));
    const parse = (value: string | null) => {
      const [numerator, denominator] = (value ?? "0s").replace(/s$/, "").split("/");
      return Number(numerator) / (denominator ? Number(denominator) : 1);
    };
    const lanes = new Map<number, Lane>();
    for (const edit of sequence.querySelectorAll("asset-clip")) {
      const ref = resources.get(edit.getAttribute("ref") ?? "");
      const path = ref?.querySelector("media-rep")?.getAttribute("src") ?? ref?.getAttribute("src") ?? undefined;
      const source = Math.max(0, parse(edit.getAttribute("start")) - parse(ref?.getAttribute("start") ?? null));
      const length = parse(edit.getAttribute("duration"));
      let start = parse(edit.getAttribute("offset"));
      for (let parent = edit.parentElement; parent && parent !== sequence; parent = parent.parentElement) {
        if (parent.tagName === "spine") continue;
        start += parse(parent.getAttribute("offset")) - parse(parent.getAttribute("start"));
      }
      const number = Number(edit.getAttribute("lane")) || 0;
      const lane = lanes.get(number) ?? { name: `FCPXML lane ${number}`, kind: number < 0 ? "audio" : "video", clips: [] };
      if (Number.isFinite(start) && Number.isFinite(length) && length > 0 && Number.isFinite(source)) {
        lane.clips.push({ name: edit.getAttribute("name") || ref?.getAttribute("name") || "FCPXML clip", path, source, start: Math.max(0, start), length });
        lanes.set(number, lane);
      }
    }
    return { name: sequence.parentElement?.getAttribute("name") || doc.querySelector("project")?.getAttribute("name") || "FCPXML timeline",
      lanes: [...lanes].sort(([a], [b]) => b - a).map(([, lane]) => lane) };
  }
  type OtioTime = { value?: number; rate?: number };
  type OtioClip = { OTIO_SCHEMA?: string; name?: string; source_range?: { start_time?: OtioTime; duration?: OtioTime };
    media_reference?: { target_url?: string }; active_media_reference_key?: string; media_references?: Record<string, { target_url?: string }> };
  const parsed = JSON.parse(text) as { name?: string; tracks?: { children?: { name?: string; kind?: string; children?: OtioClip[] }[] } };
  const seconds = (time?: OtioTime) => Number(time?.value) / Number(time?.rate);
  const lanes: Lane[] = (parsed.tracks?.children ?? []).map((track) => {
    let start = 0;
    const clips = (track.children ?? []).flatMap((item) => {
      const length = seconds(item.source_range?.duration), source = seconds(item.source_range?.start_time);
      if (!Number.isFinite(length) || length <= 0) return [];
      const at = start;
      start += length;
      if (!item.OTIO_SCHEMA?.startsWith("Clip.") || !Number.isFinite(source)) return [];
      const reference = item.media_references?.[item.active_media_reference_key ?? "DEFAULT_MEDIA"] ?? item.media_reference;
      return [{ name: item.name || "OTIO clip", path: reference?.target_url, start: at, length, source }];
    });
    return { name: track.name || "OTIO track", kind: track.kind === "Audio" ? "audio" : "video", clips };
  });
  return { name: parsed.name || "OpenTimelineIO timeline", lanes };
}

export function linkInterchange(edit: EditList, project: Project) {
  const tracks: Track[] = [], clips: Clip[] = [], assets: Asset[] = [];
  for (const lane of edit.lanes.slice(0, 99)) {
    const track = { ...createTrack(lane.kind), name: lane.name };
    tracks.push(track);
    for (const item of lane.clips.slice(0, 30_000)) {
      const name = decodePath(item.path ?? item.name).split(/[\\/]/).at(-1) || item.name;
      const matches = project.assets.filter((asset) => asset.name === name || asset.name === item.name);
      let asset = project.assets.find((asset) => item.path && equivalentPath(asset.path) === equivalentPath(item.path))
        ?? (matches.length === 1 ? matches[0] : undefined);
      if (!asset) {
        const path = `offline-interchange:${item.path ?? name}`;
        asset = assets.find((entry) => entry.path === path);
        if (asset) asset.duration = Math.max(asset.duration, item.source + item.length);
        else {
          asset = { id: uid(), path, name, kind: lane.kind, duration: item.source + item.length,
            width: project.width, height: project.height, audio: lane.kind === "audio" };
          assets.push(asset);
        }
      }
      clips.push({ ...newClip(track, item.start, asset), label: item.name, source: Math.max(0, item.source), length: item.length });
    }
  }
  if (!clips.length) throw new Error("The edit list contains no supported cuts.");
  return { sequence: { id: uid(), name: edit.name.slice(0, 120), tracks, clips }, assets };
}
