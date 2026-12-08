import { useMemo, useState } from "react";
import { timecode, type Marker, type Project, type ReviewStatus } from "./model";
import { Select } from "./select";
import { checkCaptions, formatCaptions, parseSubtitles, subtitleImportLimit } from "./subtitles";
import type { Caption } from "./plugin-schema";

export function SubtitleCheck({ project, jump }: { project: Project; jump: (at: number) => void }) {
  const [reference, setReference] = useState<Caption[]>([]);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const issues = useMemo(() => checkCaptions(project, reference), [project, reference]);
  return <div className="editor-form">
    <label className="field"><span>Reference SRT or WebVTT (optional, at timeline timecodes)</span>
      <input type="file" accept=".srt,.vtt" onChange={async (event) => {
        const file = event.currentTarget.files?.[0];
        if (!file) return;
        try {
          if (file.size > subtitleImportLimit) throw new Error("Caption file exceeds 256 KB.");
          setReference(parseSubtitles(await file.text()));
          setName(file.name);
          setNotice("");
        } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
      }} />
    </label>
    {name && <button type="button" onClick={() => { setReference([]); setName(""); }}>{name} · Remove reference</button>}
    {notice && <p className="error" role="alert">{notice}</p>}
    {!issues.length && <p role="status">No caption issues detected.</p>}
    {issues.length > 0 && <div className="review-issues">
      {issues.map(({ kind, at, detail }, i) => <button type="button" key={i} onClick={() => jump(at)}>
        <time>{timecode(at, project.fps)}</time><b>{kind}</b><span>{detail}</span>
      </button>)}
    </div>}
  </div>;
}

export function ReviewMarkers({ project, status, setStatus, jump, toggle }: {
  project: Project;
  status: ReviewStatus;
  setStatus: (status: ReviewStatus) => void;
  jump: (marker: Marker) => void;
  toggle: (marker: Marker) => void;
}) {
  const markers = [...(project.markers ?? [])].filter((marker) => !!marker.comment).sort((a, b) => a.at - b.at);
  return <div className="editor-form">
    <label className="field"><span>Project review status</span>
      <Select aria-label="Project review status" value={status} onChange={(value) => setStatus(value as ReviewStatus)}>
        <option value="draft">Draft</option>
        <option value="inReview">In review</option>
        <option value="approved">Approved</option>
      </Select>
    </label>
    <div className="review-issues">
      {!markers.length && <p>Add a marker with a comment to start reviewing.</p>}
      {markers.map((marker) => <article key={marker.id}>
        <button type="button" onClick={() => jump(marker)}>
          <time>{timecode(marker.at, project.fps)}</time><b>{marker.name}</b><span>{marker.comment}</span>
        </button>
        <button type="button" onClick={() => toggle(marker)}>{marker.resolved ? "Reopen" : "Resolve"}</button>
      </article>)}
    </div>
  </div>;
}

export function CaptionFormatting({ project, selection, apply }: {
  project: Project;
  selection: ReadonlySet<string>;
  apply: (project: Project) => void;
}) {
  const [length, setLength] = useState("42");
  const [speed, setSpeed] = useState("20");
  const [onlySelected, setOnlySelected] = useState(false);
  const result = useMemo(() => {
    try { return formatCaptions(project, +length, +speed, onlySelected ? selection : undefined); }
    catch { return undefined; }
  }, [project, length, speed, onlySelected, selection]);
  return <div className="editor-form">
    <label className="field"><span>Maximum characters per line</span>
      <input type="number" min={12} max={100} value={length} onChange={(event) => setLength(event.target.value)} />
    </label>
    <label className="field"><span>Maximum characters per second</span>
      <input type="number" min={5} max={35} value={speed} onChange={(event) => setSpeed(event.target.value)} />
    </label>
    {selection.size > 0 && <label className="field-check"><input type="checkbox" checked={onlySelected}
      onChange={(event) => setOnlySelected(event.target.checked)} /> Selected captions only</label>}
    {result && <p role="status">{result.count} of {result.total} captions will change.
      {!!result.tooFast && ` ${result.tooFast} still exceed the reading-speed limit. Their tracks need more space.`}
      {!!result.longWords && ` ${result.longWords} contain timed words longer than the line limit.`}</p>}
    <button className="primary wide" type="button" disabled={!result?.count} onClick={() => result && apply(result.project)}>Format captions</button>
  </div>;
}
