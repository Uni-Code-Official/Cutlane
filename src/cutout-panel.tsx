import { Eraser, Pipette, RotateCcw, ScanLine } from "lucide-react";
import { defaultChroma } from "./chroma";
import type { Asset, Clip, Job } from "./model";

export function CutoutPanel({ clip, asset, job, ready, desktop, start, restore, patch, jobs, pickingColor, toggleColorPicker }: {
  clip: Clip;
  asset: Asset;
  job?: Job;
  ready: boolean;
  desktop: boolean;
  start: () => void;
  restore: () => void;
  patch: (change: Partial<Clip>) => void;
  jobs: () => void;
  pickingColor: boolean;
  toggleColorPicker: () => void;
}) {
  const key = clip.chromaKey ?? defaultChroma;
  const running = job?.state === "running";
  const original = !!asset.originalAssetId;

  return (
    <div className="cutout-controls">
      <div className="section-label">Automatic cutout</div>
      {original ? (
        <button className="wide" onClick={restore}>
          <RotateCcw size={15} /> Restore original media
        </button>
      ) : (
        <button className="wide" disabled={!desktop || !ready || running} onClick={start}>
          <ScanLine size={15} /> {running ? "Removing background…" : "Remove background"}
        </button>
      )}
      {!desktop && <small>Automatic cutout is available in the Windows app.</small>}
      {desktop && !original && !job && <small>The first use downloads a 27 MB cutout engine. Processing runs on this PC.</small>}
      {running && (
        <div className="cutout-progress" role="status">
          <span>{job.detail ?? "Working"} <strong>{Math.floor(job.progress * 100)}%</strong></span>
          <progress aria-label="Background removal progress" value={job.progress} max={1} />
          <button className="subtle" onClick={jobs}>View background job</button>
        </div>
      )}
      {job?.state === "failed" && <p className="error" role="status">{job.detail}</p>}
      <div className="section-label">Chroma key</div>
      <button type="button" className="wide" aria-pressed={!!clip.chromaKey}
        onClick={() => patch({ chromaKey: clip.chromaKey ? undefined : defaultChroma })}>
        <Eraser size={15} /> {clip.chromaKey ? "Disable chroma key" : "Enable chroma key"}
      </button>
      {clip.chromaKey && (
        <>
          <div className="field">
            <label htmlFor={`key-color-${clip.id}`}>Color to remove</label>
            <div className="chroma-pick">
              <input id={`key-color-${clip.id}`} type="color" value={key.color}
                onChange={(event) => patch({ chromaKey: { ...key, color: event.currentTarget.value } })} />
              <button
                className={`icon-button ${pickingColor ? "on" : ""}`}
                type="button"
                title={pickingColor ? "Cancel color picking (Esc)" : "Pick color from preview"}
                aria-label={pickingColor ? "Cancel color picking" : "Pick color from preview"}
                aria-pressed={pickingColor}
                onClick={toggleColorPicker}
              >
                <Pipette size={15} />
              </button>
            </div>
          </div>
          {(["tolerance", "feather"] as const).map((id) => (
            <label className="chroma-adjust" key={id}>
              <span>{id === "tolerance" ? "Tolerance" : "Edge softness"} <output>{key[id]}%</output></span>
              <input type="range" aria-label={id === "tolerance" ? "Tolerance" : "Edge softness"}
                min={id === "tolerance" ? 1 : 0} max={100} value={key[id]}
                onChange={(event) => patch({ chromaKey: { ...key, [id]: +event.currentTarget.value } })} />
            </label>
          ))}
        </>
      )}
    </div>
  );
}
