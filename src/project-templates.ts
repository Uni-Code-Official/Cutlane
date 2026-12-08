import { placeTitleInSafeZone, type SocialSafeZone } from "./safe-zones";
import { createTrack, emptyProject, newClip, type Asset, type Clip, type EditRange, type Project, type Track } from "./model";

export const projectTemplates = {
  podcast: { name: "Podcast clip", width: 1080, height: 1920, title: "PODCAST HIGHLIGHT", caption: "Add a caption for the opening line",
    slots: [["Host camera", 0, 4], ["Guest camera", 4, 10], ["Closing shot", 14, 4]] },
  ad: { name: "15-second ad", width: 1080, height: 1920, title: "INTRODUCE THE PRODUCT", caption: "Add your call to action",
    slots: [["Opening hook", 0, 3], ["Product close-up", 3, 6], ["Proof or demo", 9, 4], ["End card", 13, 2]] },
  vlog: { name: "Vlog", width: 1920, height: 1080, title: "TODAY'S STORY", caption: "Where the story starts",
    slots: [["Opening montage", 0, 6], ["Main story", 6, 24], ["Closing shot", 30, 6]] },
  tutorial: { name: "Tutorial", width: 1920, height: 1080, title: "WHAT YOU'LL LEARN", caption: "Add the first instruction",
    slots: [["Intro camera", 0, 5], ["Walkthrough", 5, 20], ["Result and recap", 25, 6]] },
} as const;
export type ProjectTemplate = keyof typeof projectTemplates;

export function makeProjectTemplate(id: ProjectTemplate, fps: number, name: string, platform?: Exclude<SocialSafeZone, "social">): Project {
  const template = projectTemplates[id];
  const track = (kind: Track["kind"], name: string): Track => ({ ...createTrack(kind), name });
  const titles = track("text", "Titles and callouts"), captions = track("text", "Captions");
  const video = track("video", "Footage slots"), voice = track("audio", "Voice-over"), music = track("audio", "Music");
  const [label, start, length] = template.slots.at(-1)!;
  const placements: Clip[] = template.slots.map(([name, start, length]) => ({
    ...newClip(video, start), label: name, length, fit: "blur", templateSlot: { name },
  }));
  const cueAt = id === "ad" ? start : 0.5;
  const project: Project = {
    ...emptyProject(), name: name.trim() || template.name, width: template.width, height: template.height, fps,
    tracks: [titles, captions, video, { ...voice, audioRole: "dialogue" }, { ...music, audioRole: "music" }],
    clips: [
      { ...newClip(titles, 0), text: template.title, label: "Opening title", length: 2, y: -22, fontSize: 6, textOutline: true },
      { ...newClip(captions, cueAt), text: template.caption, label: id === "ad" ? label : "Caption placeholder",
        length: id === "ad" ? length : 2.5, y: id === "ad" ? 20 : 26, caption: true, textBox: true, fontSize: 4.5 },
      ...placements,
    ],
  };
  if (!platform) return project;
  return { ...project, width: 1080, height: 1920,
    clips: project.clips.map((clip) => placeTitleInSafeZone(clip, 1080 / 1920, platform)) };
}

export function fillTemplateSlot(slot: Clip, asset: Asset, range?: EditRange): Clip {
  if (!slot.templateSlot || (asset.kind !== "video" && asset.kind !== "image")) throw new Error("Choose video or an image for this footage slot.");
  const wanted = range ?? asset.initialRange ?? { start: 0, end: asset.duration };
  const source = asset.kind === "image" ? 0 : Math.max(0, wanted.start);
  const available = Math.min(asset.duration, wanted.end) - source;
  const rate = asset.kind === "image" ? 1 : Math.min(slot.rate, available / slot.length);
  if (rate < 0.1 || !Number.isFinite(rate)) throw new Error("Choose a longer source for this slot.");
  return { ...slot, assetId: asset.id, label: slot.templateSlot.name, source, rate };
}
