import { useState } from "react";
import { interpolate } from "./mask";
import { keyChannels, type Clip, type Key } from "./model";

export function cleanKeyframes(clip: Clip, smoothing: number, tolerance: number): Key[] {
  const output = new Map<number, Key>();
  for (const channel of keyChannels) {
    const authored = clip.keys.flatMap((key) =>
      Number.isFinite(key[channel]) ? [{ at: key.at, value: key[channel]! }] : []);
    if (!authored.length) continue;
    const includesBase = authored[0].at > 0;
    const points = includesBase ? [{ at: 0, value: clip[channel] }, ...authored] : authored;
    const smooth = points.map((point, index) => {
      const left = points[index - 1], right = points[index + 1];
      if (!smoothing || !left || !right || right.at <= left.at) return point;
      const trend = left.value + (right.value - left.value) * (point.at - left.at) / (right.at - left.at);
      return { ...point, value: point.value + (trend - point.value) * smoothing };
    });
    const keep = new Set([0, smooth.length - 1]);
    if (tolerance > 0) {
      const spans = [[0, smooth.length - 1]];
      while (spans.length) {
        const [first, last] = spans.pop()!;
        const a = smooth[first], b = smooth[last];
        let largest = tolerance, middle = -1;
        const sample = (at: number, left: typeof a, right: typeof a) =>
          left.value + (right.value - left.value) * interpolate((at - left.at) / (right.at - left.at), clip.interpolation);
        for (let index = first; index < last; index++) {
          const left = smooth[index], right = smooth[index + 1];
          const positions = clip.interpolation && clip.interpolation !== "linear" ? [.25, .5, .75, 1] : [1];
          for (const fraction of positions) {
            const at = left.at + (right.at - left.at) * fraction;
            const error = Math.abs(sample(at, left, right) - sample(at, a, b));
            if (error > largest && last > first + 1) {
              largest = error;
              middle = Math.min(index + 1, last - 1);
            }
          }
        }
        if (middle >= 0) {
          keep.add(middle);
          spans.push([first, middle], [middle, last]);
        }
      }
    } else {
      smooth.forEach((_, index) => keep.add(index));
    }
    smooth.forEach((point, index) => {
      if (!keep.has(index) || (includesBase && index === 0)) return;
      const key = output.get(point.at) ?? { at: point.at };
      key[channel] = point.value;
      output.set(point.at, key);
    });
  }
  return [...output.values()].sort((a, b) => a.at - b.at);
}

export function KeyframeCleanup({ clips, apply }: {
  clips: Clip[];
  apply: (keys: ReadonlyMap<string, Key[]>) => void;
}) {
  const [smoothing, setSmoothing] = useState(0);
  const [tolerance, setTolerance] = useState(.5);
  const edits = new Map(clips.map((clip) => [clip.id, cleanKeyframes(clip, smoothing / 100, tolerance)]));
  const before = clips.reduce((total, clip) => total + clip.keys.length, 0);
  const after = [...edits.values()].reduce((total, keys) => total + keys.length, 0);
  return <div className="editor-form">
    <label className="field"><span>Smoothing strength (%)</span>
      <input type="number" min={0} max={100} value={smoothing}
        onChange={(event) => setSmoothing(Math.max(0, Math.min(100, event.target.valueAsNumber || 0)))} />
    </label>
    <label className="field"><span>Simplification tolerance</span>
      <input type="number" min={0} max={10} step={.1} value={tolerance}
        onChange={(event) => setTolerance(Math.max(0, Math.min(10, event.target.valueAsNumber || 0)))} />
    </label>
    <p className="minor-copy">Tolerance is measured in each channel’s units. Set it to zero to keep all keyframe times.</p>
    <p role="status">{before} → {after} keyframes on {clips.length} {clips.length === 1 ? "clip" : "clips"}.</p>
    <button className="primary" disabled={!before || (!smoothing && before === after)} onClick={() => apply(edits)}>Apply keyframe cleanup</button>
  </div>;
}
