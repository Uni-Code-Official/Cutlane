import { useEffect, useRef, useState } from "react";
import * as io from "./desktop";
import { endOf, roundTime, timecode, type Clip, type Project } from "./model";
import { Select } from "./select";

export function WaveformSync({ project, selected, missing, save }: {
  project: Project;
  selected: ReadonlySet<string>;
  missing: ReadonlySet<string>;
  save: (take: Clip, start: number) => void;
}) {
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const clips = project.clips.filter((clip) => {
    const asset = assets.get(clip.assetId ?? "");
    return clip.rate === 1 && clip.length >= 2 && asset?.audio && !missing.has(asset.path);
  });
  const refs = clips.filter((clip) => selected.has(clip.id));
  const [referenceId, setReferenceId] = useState(refs.find(({ trackId }) =>
    project.tracks.some((track) => track.id === trackId && track.kind === "video"))?.id ?? refs[0]?.id ?? clips[0]?.id ?? "");
  const movable = clips.filter((clip) => !project.tracks.find(({ id }) => id === clip.trackId)?.locked &&
    !clip.transition && !project.clips.some((item) => item.transition?.from === clip.id));
  const [takeId, setTakeId] = useState(movable.find(({ id }) => id !== referenceId && selected.has(id))?.id ??
    movable.find(({ id }) => id !== referenceId)?.id ?? "");
  const [result, setResult] = useState<{ reference: Clip; take: Clip; alignment: io.AudioAlignment }>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const reference = clips.find(({ id }) => id === referenceId);
  const take = movable.find(({ id }) => id === takeId && id !== referenceId);
  const match = result && result.take === take && result.reference === reference ? result.alignment : undefined;
  const start = match && reference ? roundTime(reference.start + match.offset, project.fps) : undefined;
  const warning = start === undefined || !take ? undefined : start < 0 ? "The take would start before the timeline. Move the reference later and try again."
    : project.clips.some((clip) => clip !== take && clip.trackId === take.trackId &&
        clip.start < start + take.length - .00001 && endOf(clip) > start + .00001)
      ? "The take would overlap another clip on this track. Move it to an empty audio track first." : undefined;

  async function analyze() {
    if (!reference || !take || running) return;
    setError("");
    setResult(undefined);
    setRunning(true);
    const source = (clip: Clip): io.AudioSyncSource => ({
      path: assets.get(clip.assetId!)!.path, start: clip.source, duration: clip.length,
    });
    try {
      const alignment = await io.alignAudio(source(reference), source(take));
      if (mounted.current) setResult({ reference, take, alignment });
    } catch (error) {
      if (mounted.current) setError(String(error));
    } finally {
      if (mounted.current) setRunning(false);
    }
  }

  return <div className="editor-form">
    <label className="field"><span>Reference clip</span>
      <Select aria-label="Reference clip" value={referenceId} onChange={(id) => { setReferenceId(id); setResult(undefined); }}>
        <option value="">Choose a clip</option>
        {clips.map((clip) => <option value={clip.id} key={clip.id}>{clip.label} · {timecode(clip.start, project.fps)}</option>)}
      </Select>
    </label>
    <label className="field"><span>Clip to move</span>
      <Select aria-label="Clip to move" value={take?.id ?? ""} onChange={(id) => { setTakeId(id); setResult(undefined); }}>
        <option value="">Choose a clip</option>
        {movable.filter(({ id }) => id !== referenceId).map((clip) =>
          <option value={clip.id} key={clip.id}>{clip.label} · {timecode(clip.start, project.fps)}</option>)}
      </Select>
    </label>
    <p className="minor-copy">Uses the first two minutes of each clip’s trimmed audio. Select overlapping recordings at their original speed.</p>
    <button className="primary" disabled={running || !reference || !take} onClick={() => void analyze()}>
      {running ? "Finding match…" : "Find waveform match"}
    </button>
    {match && start !== undefined && <p role="status">{Math.round(match.correlation * 100)}% match across {match.overlap.toFixed(1)}s.
      {start >= 0 && <> New position {timecode(start, project.fps)}.</>}</p>}
    {(error || warning) && <p className="error" role="alert">{error || warning}</p>}
    {match && take && start !== undefined && <button className="primary" disabled={!!warning} onClick={() => save(take, start)}>Align clip</button>}
  </div>;
}
