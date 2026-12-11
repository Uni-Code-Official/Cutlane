import { useRef, useState } from "react";
import { envelopeBounds, readEnvelope, type AudioEnvelope } from "./audio-mix";
import { geometryKeys, maskAt, type Geometry, type Mask } from "./mask";
import { clamp, roundTime, type Clip } from "./model";
import { Select } from "./select";
import type { CurveHandles } from "./transform-curves";

const maskBounds: Record<keyof Geometry, [string, number, number]> = {
  x: ["Mask X (%)", -100, 200], y: ["Mask Y (%)", -100, 200], width: ["Mask width (%)", 1, 200],
  height: ["Mask height (%)", 1, 200], rotation: ["Mask rotation (°)", -360, 360], feather: ["Mask feather (%)", 0, 100],
  expansion: ["Mask expansion (%)", -100, 100], rounding: ["Mask rounding (%)", 0, 100], opacity: ["Mask opacity (%)", 0, 100],
};

export function AutomationCurves({ clip, mask, audio, fps, playhead, seek, change }: {
  clip: Clip; mask?: Mask; audio: boolean; fps: number; playhead: number; seek: (at: number) => void; change: (patch: Partial<Clip>) => void;
}) {
  const options = [
    ...(audio ? (["gain", "pan"] as const).map((key) => ({ key, ...envelopeBounds[key] })) : []),
    ...(mask ? geometryKeys.map((key) => ({ key, label: maskBounds[key][0], min: maskBounds[key][1], max: maskBounds[key][2] })) : []),
  ];
  const [channel, setChannel] = useState<string>();
  const [requested, setRequested] = useState<number>();
  const draggingAt = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  if (!options.length) return null;
  const option = options.find(({ key }) => key === channel) ?? options[0];
  const key = option.key;
  const isAudio = key === "gain" || key === "pan";
  const envelope = isAudio ? clip.audioAutomation?.[key] ?? [] : [];
  const points = isAudio ? envelope : (mask?.keys ?? []).map((item) => ({ at: item.at, value: item[key], curve: item.curves?.[key] }));
  const selected = points.find(({ at }) => at === requested) ?? points.at(-1);
  const valueAt = (at: number) => isAudio ? readEnvelope(envelope, at, envelopeBounds[key].fallback) : maskAt(mask!, at)[key];
  const x = (at: number) => 15 + 370 * at / Math.max(1 / fps, clip.length);
  const y = (value: number) => 145 - 135 * (value - option.min) / (option.max - option.min);
  const curve = Array.from({ length: 145 }, (_, i) => {
    const at = clip.length * i / 144;
    return `${x(at)},${y(valueAt(at))}`;
  }).join(" ");
  function update(at: number, value: number, curve?: CurveHandles, remove = false, replaceAt?: number) {
    const remain = (item: { at: number }) =>
      Math.abs(item.at - at) > .000001 && (replaceAt === undefined || Math.abs(item.at - replaceAt) > .000001);
    if (isAudio) {
      const items = envelope.filter(remain);
      if (!remove) items.push({ at, value, curve });
      change({ audioAutomation: { ...clip.audioAutomation, [key as AudioEnvelope]: items.sort((a, b) => a.at - b.at).slice(0, 64) } });
    } else if (mask) {
      const keys = mask.keys.filter(remain);
      if (!remove) {
        const curves = { ...mask.keys.find((item) => !remain(item))?.curves };
        if (curve) curves[key] = curve;
        else delete curves[key];
        keys.push({ ...maskAt(mask, at), at, [key]: value, curves });
      }
      change({ masks: clip.masks?.map((item) => item.id === mask.id ? { ...mask, keys: keys.sort((a, b) => a.at - b.at) } : item) });
    }
    setRequested(remove ? undefined : at);
  }
  return <details className="export-options"><summary>Mask and audio curves</summary>
    <div className="editor-form keyframe-graph">
      <Select aria-label="Automation graph parameter" value={key} onChange={(value) => { setChannel(value); setRequested(undefined); }}>
        {options.map(({ key, label }) => <option value={key} key={key}>{label}</option>)}
      </Select>
      <svg
        ref={svgRef}
        className="interactive-curve-svg"
        role="img"
        aria-label={`${option.label} curve — drag points directly`}
        viewBox="0 0 400 160"
        onPointerMove={(event) => {
          if (draggingAt.current === null || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const rect = svgRef.current?.getBoundingClientRect();
          if (!rect || rect.width <= 0 || rect.height <= 0) return;
          const sx = ((event.clientX - rect.left) / rect.width) * 400;
          const sy = ((event.clientY - rect.top) / rect.height) * 160;
          const nextAt = clamp(roundTime(((sx - 15) / 370) * clip.length, fps), 0, clip.length);
          const nextValue = Number(clamp(option.min + ((145 - sy) / 135) * (option.max - option.min), option.min, option.max).toFixed(2));
          const origin = draggingAt.current;
          const originPoint = points.find((item) => Math.abs(item.at - origin) < 0.000001);
          draggingAt.current = nextAt;
          update(nextAt, nextValue, originPoint?.curve, false, origin);
          seek(clip.start + nextAt);
        }}
        onPointerUp={() => { draggingAt.current = null; }}
        onPointerCancel={() => { draggingAt.current = null; }}
      >
        <polyline className="graph-curve" points={curve} />
        {points.map((item) => <circle className={`${item === selected ? "graph-point selected" : "graph-point"} is-draggable`} key={item.at}
          cx={x(item.at)} cy={y(item.value)} r="6" onPointerDown={(event) => {
            event.stopPropagation();
            setRequested(item.at);
            seek(clip.start + item.at);
            draggingAt.current = item.at;
            svgRef.current?.setPointerCapture(event.pointerId);
          }} />)}
      </svg>
      <button type="button" onClick={() => {
        const at = clamp(roundTime(playhead - clip.start, fps), 0, clip.length);
        const existing = points.find((point) => Math.abs(point.at - at) < .000001);
        if (existing) setRequested(existing.at);
        else update(at, valueAt(at));
      }}>Add automation key at playhead</button>
      {selected && <form className="editor-form" key={`${key}/${selected.at}/${selected.value}/${selected.curve}`} onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const curve: CurveHandles | undefined = form.has("ease") ? [Number(form.get("a")) / 100, Number(form.get("b")) / 100] : undefined;
        update(selected.at, clamp(Number(form.get("value")), option.min, option.max), curve);
      }}>
        <Select aria-label="Automation key time" value={String(selected.at)} onChange={(value) => {
          setRequested(Number(value)); seek(clip.start + Number(value));
        }}>{points.map(({ at }) => <option key={at} value={String(at)}>{at.toFixed(3)} s</option>)}</Select>
        <label className="field"><span>Value</span><input name="value" type="number" step="any" required min={option.min} max={option.max} defaultValue={selected.value} /></label>
        <label className="field-check"><input name="ease" type="checkbox" defaultChecked={!!selected.curve} /> Bézier easing into this key</label>
        <label className="field"><span>Outgoing handle (%)</span><input name="a" type="number" min={0} max={100} required defaultValue={(selected.curve?.[0] ?? 0) * 100} /></label>
        <label className="field"><span>Incoming handle (%)</span><input name="b" type="number" min={0} max={100} required defaultValue={(selected.curve?.[1] ?? 1) * 100} /></label>
        <div className="property-tools"><button type="submit">Apply automation key</button>
          <button type="button" onClick={() => update(selected.at, selected.value, undefined, true)}>Remove key</button></div>
      </form>}
    </div>
  </details>;
}
