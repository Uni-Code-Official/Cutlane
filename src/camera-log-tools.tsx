import { useState } from "react";
import { cameraLogCube, cameraProfiles, detectedCameraProfile, type CameraLevels, type CameraProfile } from "./camera-log";
import { readCube, type FrameInput } from "./frame-effects";
import type { Asset } from "./model";
import { Select } from "./select";

export function CameraLogTools({ asset, apply }: { asset?: Asset; apply: (input: FrameInput) => void }) {
  const color = asset?.inputColor;
  const [profile, setProfile] = useState<CameraProfile | "">(detectedCameraProfile(color) ?? "");
  const [levels, setLevels] = useState<CameraLevels>(color?.fullRange ? "full" : "limited");
  const [error, setError] = useState("");
  return <div className="editor-form">
    {color?.cameraLog && <p role="status">Detected {color.cameraLog}{color.cameraGamut ? ` · ${color.cameraGamut}` : ""}</p>}
    <label className="field"><span>Camera log and gamut</span>
      <Select aria-label="Camera log and gamut" value={profile} onChange={(value) => setProfile(value as CameraProfile | "")}>
        <option value="">Choose the recorded profile</option>
        {cameraProfiles.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </Select>
    </label>
    <label className="field"><span>Source levels</span>
      <Select aria-label="Source levels" value={levels} onChange={(value) => setLevels(value as CameraLevels)}>
        <option value="limited">Video levels</option><option value="full">Full range</option>
      </Select>
    </label>
    <button type="button" className="primary" disabled={!profile} onClick={() => {
      if (!profile) return;
      apply({ lut: cameraLogCube(profile, levels), amount: 1,
        options: { lutName: cameraProfiles.find(({ id }) => id === profile)!.label } });
    }}>Convert to Rec.709</button>
    <label className="field"><span>Import a camera conversion LUT (.cube)</span><input type="file" accept=".cube"
      onChange={async (event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;
        try {
          if (file.size > 3_000_000) throw new Error("Choose a cube file under 3 MB.");
          apply({ lut: readCube(await file.text()), amount: 1, options: { lutName: file.name } });
        } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
      }} /></label>
    {error && <p role="alert">{error}</p>}
  </div>;
}
