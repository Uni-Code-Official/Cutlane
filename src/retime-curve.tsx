import { useState } from "react";
import { type Clip } from "./model";
import { type RetimeInterpolation, type SpeedControls } from "./speed-ramps";
import { Select } from "./select";

const labels = ["Start weight", "First Bézier handle", "Second Bézier handle", "End weight"];
export function RetimeCurve({ clip, apply }: { clip: Clip; apply: (controls: SpeedControls, interpolation: RetimeInterpolation) => void }) {
  const [controls, setControls] = useState<SpeedControls>(clip.retimeCurve?.controls ?? [1.5, 0.4, 0.4, 1.5]);
  const [interpolation, setInterpolation] = useState<RetimeInterpolation>(clip.retimeCurve?.interpolation ?? "frameBlend");
  const points = controls.map((value, index) => `${12 + index * 92},${122 - (value - .25) * 29}`);
  return <div className="editor-form">
    <svg viewBox="0 0 300 134" width="100%" height="124" role="img" aria-label="Bézier speed curve from start to end">
      <path d="M12 122H288M12 97H288M12 68H288M12 39H288" stroke="currentColor" strokeOpacity=".17" fill="none" />
      <path d={`M${points[0]}L${points[1]}M${points[2]}L${points[3]}`} stroke="currentColor" opacity=".45" fill="none" />
      <path d={`M${points[0]}C${points.slice(1).join(" ")}`} stroke="currentColor" strokeWidth="2.5" fill="none" />
      {points.map((point, index) => {
        const [x, y] = point.split(",");
        return <circle key={index} cx={x} cy={y} r="3.5" fill="currentColor" />;
      })}
    </svg>
    {labels.map((label, index) => <label className="field title-motion-slider" key={label}><span>{label}</span>
      <input type="range" aria-label={label} min={.25} max={4} step={.05} value={controls[index]}
        onChange={(event) => {
          const next: SpeedControls = [...controls];
          next[index] = event.currentTarget.valueAsNumber;
          setControls(next);
        }} /><output>{controls[index].toFixed(2)}</output></label>)}
    <label className="field"><span>Slow-motion export</span>
      <Select aria-label="Slow-motion export" value={interpolation} onChange={(value) => setInterpolation(value as RetimeInterpolation)}>
        <option value="standard">Repeat frames</option><option value="frameBlend">Frame blend</option><option value="opticalFlow">Optical flow</option>
      </Select></label>
    <p className="minor-copy">The curve redistributes speed across the clip while keeping its length and source range. Applying it regenerates the editable speed segments.</p>
    <button type="button" className="primary" onClick={() => apply(controls, interpolation)}>Apply Bézier retime</button>
  </div>;
}
