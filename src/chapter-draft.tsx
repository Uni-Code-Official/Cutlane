import { useMemo, useState } from "react";
import { captionClips } from "./subtitles";
import { createTrack, durationOf, endOf, newClip, renderClips, roundTime, timecode, uid,
  type CaptionWord, type Project } from "./model";

const stop = new Set("a an and are as at but by for from has have how i in is it me my of on or our so that the their them then there they this to was we were what when where which who will with you your".split(" "));
const topics = (text: string) => text.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter((word) => !stop.has(word)) ?? [];
const starter = /^(?:(?:okay|ok|so|well|um|uh|right)\b[,\s]+)+/iu;

export function timelineSpeech(project: Project): CaptionWord[] {
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const cues = new Map<string, CaptionWord>();
  for (const layer of renderClips(project)) {
    const { clip, track } = layer;
    if (track.muted || clip.volume <= 0) continue;
    const asset = assets.get(clip.assetId ?? "");
    const transcript = asset?.transcript?.length ? asset.transcript : assets.get(asset?.originalAssetId ?? "")?.transcript;
    if (!transcript?.length) continue;
    for (const cue of transcript) {
      const start = Math.max(clip.start + (cue.start - clip.source) / clip.rate, clip.start, layer.from);
      const end = Math.min(clip.start + (cue.end - clip.source) / clip.rate, endOf(clip), layer.to);
      if (end > start) cues.set(`${roundTime(start, project.fps)}/${cue.text}`, { start, end, text: cue.text });
    }
  }
  if (!cues.size) for (const item of captionClips(project))
    cues.set(item.id, { start: item.start, end: endOf(item), text: item.text! });
  return [...cues.values()].sort((a, b) => a.start - b.start);
}

export type Chapter = { at: number; name: string };
export function draftChapters(cues: CaptionWord[], interval: number, fps: number): Chapter[] {
  if (!cues.length || !Number.isFinite(interval) || interval < 5) return [];
  const draft: Chapter[] = [];
  function add(index: number, first = false) {
    const text = cues[index].text.trim().replace(starter, "").split(/[.!?।\n]/u)[0].trim();
    const words = text.split(/\s+/u).slice(0, 8);
    while (words.length > 2 && words.join(" ").length > 67) words.pop();
    const title = words.join(" ").slice(0, 67).trim();
    if (!title) return;
    draft.push({ at: first ? 0 : roundTime(cues[index].start, fps), name: title[0].toLocaleUpperCase() + title.slice(1) });
  }
  add(0, true);
  for (let i = 1; i < cues.length; i++) {
    const last = draft.at(-1)?.at ?? 0;
    const elapsed = cues[i].start - last;
    if (elapsed < interval) continue;
    const before = new Set(topics(cues.slice(Math.max(0, i - 4), i).map(({ text }) => text).join(" ")));
    const after = new Set(topics(cues.slice(i, i + 4).map(({ text }) => text).join(" ")));
    const overlap = [...after].filter((word) => before.has(word)).length / Math.max(1, Math.min(before.size, after.size));
    const pause = cues[i].start - cues[i - 1].end;
    if (pause >= 1.2 || before.size >= 4 && after.size >= 4 && overlap < .23 || elapsed >= interval * 1.7) add(i);
  }
  return draft;
}

export function insertChapters(project: Project, chapters: Chapter[], titles: boolean): Project {
  const existing = project.markers ?? [];
  const tracks = project.tracks;
  const markers = [...existing, ...chapters.filter(({ at, name }) => !existing.some((marker) =>
    Math.abs(marker.at - at) < .00001 && marker.name === name))
    .map(({ at, name }) => ({ id: uid(), at, name, color: "#d8bc80" }))].sort((a, b) => a.at - b.at);
  if (!titles) return { ...project, markers };
  const duration = durationOf(project);
  const track = { ...createTrack("text"), name: "Chapter titles" };
  const overlays = chapters.flatMap(({ at, name }, i) => {
    const length = Math.min(2.5, (chapters[i + 1]?.at ?? duration) - at);
    return length < 1 / project.fps ? [] :
      [{ ...newClip(track, at), text: name, label: name, length, fontSize: 6, y: -27, textOutline: true, visualFadeIn: .15 }];
  });
  return { ...project, markers, tracks: overlays.length ? [track, ...tracks] : tracks, clips: [...project.clips, ...overlays] };
}

export function ChapterDraft({ project, apply }: { project: Project; apply: (chapters: Chapter[], titles: boolean) => void }) {
  const [gap, setGap] = useState("45");
  const [titles, setTitles] = useState(true);
  const [overrides, setOverrides] = useState<Map<number, string>>(new Map());
  const cues = useMemo(() => timelineSpeech(project), [project]);
  const chapters = useMemo(() => draftChapters(cues, Number(gap), project.fps), [cues, gap, project.fps]);
  const edited = chapters.map((item) => ({ ...item, name: overrides.get(item.at)?.trim() ?? item.name })).filter(({ name }) => name);
  return <div className="editor-form">
    <label className="field"><span>Minimum chapter spacing (seconds)</span>
      <input type="number" min={5} max={900} value={gap} onChange={(event) => { setGap(event.target.value); setOverrides(new Map()); }} />
    </label>
    <label className="field-check"><input type="checkbox" checked={titles} onChange={(event) => setTitles(event.target.checked)} /> Add editable chapter titles</label>
    <div className="subtitle-cue-list">
      {chapters.map((chapter) => <label className="field" key={chapter.at}>
        <time>{timecode(chapter.at, project.fps)}</time>
        <input aria-label={`Chapter title at ${timecode(chapter.at, project.fps)}`} maxLength={70}
          value={overrides.get(chapter.at) ?? chapter.name} onChange={(event) =>
            setOverrides(new Map(overrides).set(chapter.at, event.target.value))} />
      </label>)}
    </div>
    {!cues.length && <p className="minor-copy">Index the source speech or add captions before generating chapters.</p>}
    <button className="primary" disabled={!edited.length} onClick={() => apply(edited, titles)}>Add {edited.length} chapters</button>
  </div>;
}
