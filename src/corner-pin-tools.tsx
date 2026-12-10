import { useState } from "react";
import { cornerPinAt, validQuad, type Quad } from "./corner-pin";
import type { Clip } from "./model";
import { Select } from "./select";

const labels = ["Top left", "Top right", "Bottom left", "Bottom right"];
export function CornerPinTools({ clip, at, plates, busy, notice, save, track, clear }: {
  clip: Clip; at: number; plates: Clip[]; busy: boolean; notice: string;
  save: (corners: Quad) => void; track: (corners: Quad, plate: Clip) => void; clear: () => void;
}) {
  const [values, setValues] = useState(() => cornerPinAt(clip.cornerPin ?? [], at).map((point) => point.map((value) => (100 * value).toFixed(2))));
  const [plateId, setPlate] = useState(plates[0]?.id ?? "");
  const corners = values.map((point) => point.map((value) => value.trim() ? Number(value) / 100 : NaN)) as Quad;
  const valid = validQuad(corners);
  const plate = plates.find(({ id }) => id === plateId);
  return <form className="editor-form" onSubmit={(event) => { event.preventDefault(); if (valid && !busy) save(corners); }}>
    <p className="minor-copy">Set the four destination corners as percentages from the upper-left of the frame.</p>
    {labels.map((label, i) => <fieldset key={label}><legend>{label}</legend>
      {(["X", "Y"] as const).map((axis, j) => <label className="field" key={axis}><span>{axis} (%)</span>
        <input aria-label={`${label} ${axis}`} type="number" min={-50} max={150} step="any" value={values[i][j]} required
          onChange={(event) => setValues(values.map((point, row) => row === i
            ? point.map((value, column) => column === j ? event.currentTarget.value : value) : point))} />
      </label>)}
    </fieldset>)}
    <label className="field"><span>Tracking footage</span><Select aria-label="Tracking footage" value={plateId} onChange={setPlate}>
      <option value="">Select footage</option>{plates.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </Select></label>
    {!valid && <p className="error" role="alert">Place four corners in order around a convex shape.</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="property-tools">
      <button className="primary" type="submit" disabled={!valid || busy}>Set corners at playhead</button>
      <button type="button" disabled={!valid || !plate || busy} onClick={() => plate && track(corners, plate)}>Track four corners</button>
      {clip.cornerPin?.length ? <button type="button" disabled={busy} onClick={clear}>Remove corner pin</button> : null}
    </div>
  </form>;
}
