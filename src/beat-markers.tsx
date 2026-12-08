import { useMemo, useState } from "react";
import { clamp, endOf, roundTime, timecode, type Asset, type Clip, type Marker } from "./model";
import { Select } from "./select";

export function estimateTempo(onsets: number[]) {
  const steps = onsets.slice(1).map((at, index) => at - onsets[index]).filter((gap) => gap >= .24 && gap <= 1.6);
  if (steps.length < 3) return;
  let best = { bpm: 0, weight: 0 };
  for (let bpm = 55; bpm <= 200; bpm++) {
    const period = 60 / bpm;
    const weight = steps.reduce((sum, step) => {
      const beats = Math.round(step / period);
      const distance = Math.abs(step - beats * period);
      return sum + (beats >= 1 && beats <= 3 ? Math.max(0, 1 - distance / .09) / beats : 0);
    }, 0);
    if (weight > best.weight) best = { bpm, weight };
  }
  if (best.weight >= steps.length * .38) return best.bpm;
}

export function buildBeatMarkers(clip: Clip, asset: Asset, fps: number, bpm: number, meter: number, phase: number): Omit<Marker, "id">[] {
  if (!Number.isFinite(bpm) || bpm < 30 || bpm > 300 || !meter || !Number.isFinite(phase)) return [];
  const period = 60 / bpm;
  const onset = asset.beats?.find((at) => at >= clip.source && at < clip.source + clip.length * clip.rate) ?? clip.source;
  const downbeat = clip.start + (onset - clip.source) / clip.rate + phase;
  const first = Math.ceil((clip.start - downbeat) / period - .00001);
  const last = Math.floor((endOf(clip) - downbeat - 1 / fps) / period + .00001);
  if (last - first > 3600) return [];
  const markers: Omit<Marker, "id">[] = [];
  for (let i = first; i <= last; i++) {
    const step = i - first;
    const beat = step % meter;
    const bar = Math.floor(step / meter) + 1;
    markers.push({
      at: Math.max(clip.start, roundTime(downbeat + i * period, fps)),
      kind: beat ? "beat" : "bar",
      name: beat ? `Beat ${bar}.${beat + 1}` : `Bar ${bar}`,
      color: beat ? "#6faffc" : "#c796f4",
    });
  }
  return markers;
}

export function BeatMarkers({ clip, asset, fps, apply }: {
  clip: Clip; asset: Asset; fps: number; apply: (marks: Omit<Marker, "id">[]) => void;
}) {
  const detected = useMemo(() => estimateTempo((asset.beats ?? [])
    .filter((at) => at >= clip.source && at < clip.source + clip.length * clip.rate)), [asset.beats, clip]);
  const [bpm, setBpm] = useState(() => detected ? clamp(detected * clip.rate, 30, 300).toFixed(1) : "120");
  const [meter, setMeter] = useState(4);
  const [phase, setPhase] = useState("0");
  const marks = buildBeatMarkers(clip, asset, fps, Number(bpm), meter, Number(phase) / 1000);
  return <div className="editor-form">
    <label className="field"><span>Beats per minute</span>
      <input type="number" min={30} max={300} step={.1} value={bpm} onChange={(event) => setBpm(event.target.value)} />
    </label>
    <label className="field"><span>Beats per bar</span>
      <Select aria-label="Beats per bar" value={String(meter)} onChange={(value) => setMeter(Number(value))}>
        {[2, 3, 4, 5, 6, 7].map((count) => <option value={count} key={count}>{count}</option>)}
      </Select>
    </label>
    <label className="field"><span>Grid offset (ms)</span>
      <input type="number" step={10} value={phase} onChange={(event) => setPhase(event.target.value)} />
    </label>
    <p className="minor-copy">{detected ? "Tempo estimated from audio. Adjust the tempo and offset to match your recording."
      : "Set the tempo manually. Cutlane uses the first detected onset as the grid origin when available."}</p>
    <p role="status">{marks.length ? `${marks.length} markers from ${timecode(marks[0].at, fps)}.` : "No beat markers for these settings."}</p>
    <button className="primary" disabled={!marks.length} onClick={() => apply(marks)}>Add beat and bar markers</button>
  </div>;
}
