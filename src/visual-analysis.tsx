import { useState } from "react";
import { splitAt } from "./editor-tools";
import { addMediaBin } from "./media-library";
import { endOf, roundTime, timecode, uid, type Asset, type Clip, type Project, type SourceCrop } from "./model";

export type ScanMode = "shots" | "borders";
export type VisualDraft = {
  clip: Clip;
  address: string;
  mode: ScanMode;
  id?: string;
  running?: boolean;
  error?: string;
  result?: { cuts: number[] | null; crop: SourceCrop | null };
};

export function splitDetectedShots(project: Project, clip: Clip, asset: Asset, boundaries: number[], saveToBin: boolean) {
  const cuts = [...new Set(boundaries.filter(Number.isFinite)
    .map((offset) => roundTime(clip.start + offset / clip.rate, project.fps)))].sort((a, b) => a - b);
  let next = project;
  let tail = clip.id;
  const parts = new Set([tail]);
  for (const at of cuts) {
    if (at <= clip.start || at >= endOf(clip)) continue;
    const split = splitAt(next, at, new Set([tail]));
    next = split.project;
    if (split.right.length) { tail = split.right[0]; parts.add(tail); }
  }
  if (next === project || !saveToBin) return { project: next, count: parts.size - 1 };
  const name = `${asset.name.slice(0, 52)} · Shots`;
  const parent = addMediaBin(next, name);
  const binId = parent.id ?? parent.project.bins?.find((bin) => bin.name === name && !bin.parentId)?.id;
  if (!binId) return { project: next, count: parts.size - 1 };
  const aliases: Asset[] = [];
  const existing = parent.project.assets.filter((item) => item.organization?.binId === binId);
  const clips = parent.project.clips.map((item) => {
    if (!parts.has(item.id)) return item;
    const range = { start: item.source, end: Math.min(asset.duration, item.source + item.length * item.rate) };
    const known = existing.find((a) => a.path === asset.path &&
      a.initialRange && Math.abs(a.initialRange.start - range.start) < 0.00001 && Math.abs(a.initialRange.end - range.end) < 0.00001);
    if (known) return { ...item, assetId: known.id, label: known.name };
    const number = existing.length + aliases.length + 1;
    const alias: Asset = { ...asset, id: uid(), name: `Shot ${String(number).padStart(2, "0")} · ${asset.name}`, sourceRanges: undefined,
      initialRange: range, organization: { binId, addedAt: Date.now() } };
    aliases.push(alias);
    return { ...item, assetId: alias.id, label: alias.name };
  });
  return { project: { ...parent.project, assets: [...parent.project.assets, ...aliases], clips }, count: parts.size - 1, binId };
}

export function VisualAnalysis({ draft, fps, disabled, scan, stop, jump, split, crop }: {
  draft: VisualDraft;
  fps: number;
  disabled: boolean;
  scan: (threshold: number) => void;
  stop: () => void;
  jump: (time: number) => void;
  split: (points: number[], saveToBin: boolean) => void;
  crop: (value: SourceCrop) => void;
}) {
  const [threshold, setThreshold] = useState(30);
  const [omitted, setOmitted] = useState(() => new Set<number>());
  const [saveToBin, setSaveToBin] = useState(true);
  const { result, running, mode, clip } = draft;
  const chosen = result?.cuts?.filter((cut) => !omitted.has(cut)) ?? [];
  return <div className="editor-form">
    <strong>{clip.label}</strong>
    {mode === "shots" && <label className="field"><span>Cut threshold · {threshold}%</span>
      <input type="range" aria-label="Scene cut threshold" min={5} max={90} value={threshold}
        onChange={(event) => setThreshold(Number(event.target.value))} />
    </label>}
    <button type="button" disabled={disabled || running} onClick={() => { setOmitted(new Set()); scan(threshold / 100); }}>
      {mode === "shots" ? "Analyze selected clip for cuts" : "Analyze selected clip for black borders"}
    </button>
    {running && <button onClick={stop}>Cancel analysis</button>}
    {draft.error && <p className="error" role="alert">{draft.error}</p>}
    {result?.cuts && (result.cuts.length ? <>
      <div className="review-issues" role="group" aria-label="Detected cuts">
        {result.cuts.map((cut) => {
          const at = roundTime(clip.start + cut / clip.rate, fps);
          return <article key={cut}>
            <button type="button" onClick={() => jump(at)}>{timecode(at, fps)}</button>
            <label className="field-check"><input type="checkbox" checked={!omitted.has(cut)} onChange={(event) => {
              const next = new Set(omitted);
              if (event.target.checked) next.delete(cut); else next.add(cut);
              setOmitted(next);
            }} /> Include cut</label>
          </article>;
        })}
      </div>
      <label className="field-check"><input type="checkbox" checked={saveToBin} onChange={(event) => setSaveToBin(event.target.checked)} /> Save shots to a media bin</label>
      <button type="button" className="primary wide" disabled={disabled || !chosen.length} onClick={() => split(chosen, saveToBin)}>
        Split at {chosen.length} {chosen.length === 1 ? "cut" : "cuts"}
      </button>
    </> : <p role="status">No scene cuts found at this threshold.</p>)}
    {result && mode === "borders" && (result.crop ? <>
      <p role="status">{(result.crop.horizontal * 100).toFixed(1)}% from each side and {(result.crop.vertical * 100).toFixed(1)}% from top and bottom.</p>
      <button type="button" className="primary wide" disabled={disabled} onClick={() => crop(result.crop!)}>Crop black borders</button>
    </> : <p role="status">No consistent black borders found.</p>)}
  </div>;
}
