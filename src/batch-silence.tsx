import { useState } from "react";
import * as io from "./desktop";
import { clamp, sliceClip, uid, type Project } from "./model";

export type AudioEdge = { clipId: string; head: number; tail: number };
export type AudioEdgeTarget = { clipId: string; assetId: string; source: number; seconds: number };

export function audioEdgeTargets(project: Project, selected: ReadonlySet<string>, missing: ReadonlySet<string>): AudioEdgeTarget[] {
  const locked = new Set(project.tracks.filter((track) => track.locked).map((track) => track.id));
  const cutMembers = new Set(project.clips.flatMap((clip) => clip.transition ? [clip.id, clip.transition.from] : []));
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  return project.clips.flatMap((clip) => {
    if (selected.size && !selected.has(clip.id) || locked.has(clip.trackId) || cutMembers.has(clip.id) || clip.compound) return [];
    const asset = assets.get(clip.assetId ?? "");
    if (!asset?.audio || missing.has(asset.path)) return [];
    const seconds = Math.min(clip.length * clip.rate, asset.duration - clip.source);
    if (!(seconds >= .05 && seconds <= 1800)) return [];
    return [{ clipId: clip.id, assetId: asset.id, source: clip.source, seconds }];
  });
}

export function trimQuietEdges(project: Project, report: AudioEdge[], padding: number) {
  const clipEdges = new Map(report.map((entry) => [entry.clipId, entry]));
  let changed = 0;
  const clips = project.clips.map((clip) => {
    const edge = clipEdges.get(clip.id);
    if (!edge) return clip;
    const trim = (source: number) => Math.floor(Math.max(0, source / clip.rate - padding) * project.fps) / project.fps;
    const head = trim(edge.head), tail = trim(edge.tail);
    if (head + tail === 0 || clip.length - head - tail < 1 / project.fps) return clip;
    changed++;
    return sliceClip(clip, head, clip.length - head - tail);
  });
  return { changed, project: changed ? { ...project, clips } : project };
}

export function BatchSilence({ project, selected, missing, activeJob, apply }: {
  project: Project; selected: ReadonlySet<string>; missing: ReadonlySet<string>; activeJob: boolean;
  apply: (project: Project) => void;
}) {
  const [threshold, setThreshold] = useState(-40);
  const [minimum, setMinimum] = useState(.25);
  const [padding, setPadding] = useState(60);
  const [running, setRunning] = useState<string>();
  const [report, setReport] = useState<{ project: Project; edges: AudioEdge[] }>();
  const [error, setError] = useState("");
  const targets = audioEdgeTargets(project, selected, missing);
  const result = report?.project === project ? trimQuietEdges(project, report.edges, padding / 1000) : undefined;

  async function scan() {
    const id = uid();
    const assetIds = new Set(targets.map((target) => target.assetId));
    const assets = project.assets.filter(({ id }) => assetIds.has(id)).map((asset) => ({ ...asset, signal: undefined, peaks: undefined, beats: undefined }));
    setRunning(id);
    setError("");
    setReport(undefined);
    try {
      const edges = await io.scanAudioEdges(id, assets, targets, threshold, minimum);
      setReport({ project, edges });
    } catch (error) { setError(String(error)); }
    finally { setRunning(undefined); }
  }

  return <div className="editor-form">
    <p className="minor-copy">Scan {targets.length} {selected.size ? "selected" : "timeline"} clips. Locked tracks, clips with transitions and fully silent clips are skipped.</p>
    <label className="field"><span>Silence threshold (dBFS)</span>
      <input type="number" min={-70} max={-10} value={Number.isNaN(threshold) ? "" : threshold} disabled={!!running}
        onChange={(event) => { setThreshold(event.currentTarget.valueAsNumber); setReport(undefined); }} />
    </label>
    <label className="field"><span>Minimum silence (seconds)</span>
      <input type="number" min={.05} max={2} step={.05} value={Number.isNaN(minimum) ? "" : minimum} disabled={!!running}
        onChange={(event) => { setMinimum(event.currentTarget.valueAsNumber); setReport(undefined); }} />
    </label>
    <label className="field"><span>Keep at each edge (ms)</span>
      <input type="number" min={0} max={500} step={10} value={padding} onChange={(event) => setPadding(clamp(event.currentTarget.valueAsNumber || 0, 0, 500))} />
    </label>
    <button type="button" disabled={!targets.length || !!running || activeJob || !(threshold >= -70 && threshold <= -10) || !(minimum >= .05 && minimum <= 2)}
      onClick={() => void scan()}>{running ? "Analyzing audio…" : "Find silent edges"}</button>
    {running && <button type="button" onClick={() => void io.cancelJob(running)}>Cancel analysis</button>}
    {result && <button type="button" className="primary" disabled={!result.changed} onClick={() => apply(result.project)}>
      {result.changed ? `Trim ${result.changed} ${result.changed === 1 ? "clip" : "clips"}` : "No edges to trim"}
    </button>}
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
