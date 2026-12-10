import { useState } from "react";
import { Select } from "./select";
import { trimModes, type TrimMode } from "./editor-tools";
import { TrimViewers } from "./trim-viewers";
import type { Project } from "./model";

export function TrimControls({ project, selection, apply }: {
  project: Project;
  selection: ReadonlySet<string>;
  apply: (mode: TrimMode, frames: number) => void;
}) {
  const count = selection.size;
  const [mode, setMode] = useState<TrimMode>("ripple-tail");
  const [frames, setFrames] = useState("1");
  const [notice, setNotice] = useState("");

  return <form className="editor-form" onSubmit={(event) => {
    event.preventDefault();
    try { apply(mode, Number(frames)); } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }}>
    <label className="field"><span>Trim operation</span>
      <Select aria-label="Trim operation" value={mode} onChange={(value) => { setMode(value as TrimMode); setNotice(""); }}>
        {Object.entries(trimModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </label>
    <TrimViewers project={project} selection={selection} mode={mode} frames={Number(frames)} />
    <label className="field"><span>Offset (frames)</span>
      <input type="number" step={1} required value={frames} onChange={(event) => setFrames(event.target.value)} />
    </label>
    <div className="job-actions">
      <button type="button" onClick={() => setFrames(String((Number(frames) || 0) - 1))}>−1 frame</button>
      <button type="button" onClick={() => setFrames("0")}>Reset offset</button>
      <button type="button" onClick={() => setFrames(String((Number(frames) || 0) + 1))}>+1 frame</button>
    </div>
    {notice && <p className="error" role="alert">{notice}</p>}
    <button className="primary" type="submit" disabled={!count || !Number(frames)}>Trim {count} {count === 1 ? "clip" : "clips"}</button>
  </form>;
}

export function KeyframeTransfer({ count, copied, copy, apply }: {
  count: number;
  copied: number;
  copy: () => void;
  apply: (offset: number, timeScale: number, copied: boolean) => void;
}) {
  const [offset, setOffset] = useState("0");
  const [scale, setScale] = useState("100");
  const [notice, setNotice] = useState("");
  const invalid = !Number.isSafeInteger(Number(offset)) || Number(scale) < 1 || Number(scale) > 1000;
  function submit(fromClipboard: boolean) {
    try { apply(Number(offset), Number(scale) / 100, fromClipboard); } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }
  return <div className="editor-form">
    <button type="button" disabled={!count} onClick={copy}>Copy selected clip’s transform keyframes</button>
    {copied > 0 && <small>{copied} copied keyframes</small>}
    <label className="field"><span>Offset (frames)</span>
      <input type="number" step={1} value={offset} onChange={(event) => setOffset(event.target.value)} />
    </label>
    <label className="field"><span>Time scale (%)</span>
      <input type="number" step={1} min={1} max={1000} value={scale} onChange={(event) => setScale(event.target.value)} />
    </label>
    {notice && <p className="error" role="alert">{notice}</p>}
    <button type="button" disabled={invalid || !count} onClick={() => submit(false)}>Retime selected keyframes</button>
    <button type="button" className="primary" disabled={invalid || !copied} onClick={() => submit(true)}>Paste on selected clips</button>
  </div>;
}
