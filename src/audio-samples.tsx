import { useEffect, useRef, useState } from "react";
import { sliceClip, uid, type Asset, type Clip } from "./model";
import { Select } from "./select";
import { mediaUrl } from "./desktop";

export const mixSampleRate = 48_000;

export function audioSampleEdit(clip: Clip, first: number, last: number, split: boolean) {
  const limit = Math.round(clip.length * mixSampleRate);
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || first >= last ||
      last > limit || split && (first === 0 || first >= limit)) throw new Error("Choose sample positions inside the audio clip.");
  if (clip.linkId) throw new Error("Unlink this audio from its picture before editing individual samples.");
  const start = first / mixSampleRate;
  if (!split) return [sliceClip(clip, start, (last - first) / mixSampleRate)];
  return [sliceClip(clip, 0, start), { ...sliceClip(clip, start, clip.length - start), id: uid() }];
}

export function fadeCurve(amount: number, mode?: Clip["audioFadeCurve"]) {
  const value = Math.max(0, Math.min(1, amount));
  return mode === "equalPower" ? Math.sin(value * Math.PI / 2)
    : mode === "smooth" ? (1 - Math.cos(value * Math.PI)) / 2 : value;
}

export function SampleAudioTools({ clip, asset, audioOnly, edit, patch }: {
  clip: Clip; asset: Asset; audioOnly: boolean; edit: (start: number, end: number, split: boolean) => void; patch: (delta: Partial<Clip>) => void;
}) {
  const total = Math.round(clip.length * mixSampleRate);
  const [first, setFirst] = useState(0), [last, setLast] = useState(total);
  const player = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number>(0);
  const lastScrub = useRef<number>(0);
  const source = mediaUrl(asset.proxy ?? asset.optimized ?? asset.path);
  useEffect(() => () => window.clearTimeout(stopAt.current), []);
  function scrub(sample: number) {
    setFirst(sample);
    const audio = player.current;
    const now = performance.now();
    if (!audio || audio.readyState < 1 || now - lastScrub.current < 70) return;
    lastScrub.current = now;
    audio.currentTime = Math.min(audio.duration, clip.source + sample / mixSampleRate * clip.rate);
    audio.playbackRate = Math.max(.25, Math.min(4, clip.rate));
    void audio.play().catch(() => {});
    window.clearTimeout(stopAt.current);
    stopAt.current = window.setTimeout(() => audio.pause(), 110);
  }
  return <details className="export-options" onToggle={(event) => { if (!event.currentTarget.open) player.current?.pause(); }}>
    <summary>Sample edits and fade curve</summary>
    <label className="field"><span>Fade curve</span><Select aria-label="Audio fade curve" value={clip.audioFadeCurve ?? "linear"} onChange={(value) =>
      patch({ audioFadeCurve: value as Clip["audioFadeCurve"] })}>
      <option value="linear">Linear</option><option value="equalPower">Equal power</option><option value="smooth">Smooth</option>
    </Select></label>
    {audioOnly && <>
      <p className="minor-copy">Positions are relative to the start of the clip at 48,000 samples per second.</p>
      {source && <>
        <audio ref={player} src={source} preload="metadata" />
        <label className="field"><span>Scrub source audio</span><input aria-label="Scrub source audio" type="range" min={0} max={Math.max(0, total - 1)}
          step={1} value={Number.isFinite(first) ? Math.min(first, total - 1) : 0}
          onChange={(event) => scrub(event.currentTarget.valueAsNumber)} /></label>
      </>}
      <label className="field"><span>Start sample</span><input aria-label="Start sample" type="number" min={0} max={total}
        step={1} value={first} onChange={(event) => setFirst(event.currentTarget.valueAsNumber)} /></label>
      <label className="field"><span>End sample</span><input aria-label="End sample" type="number" min={0} max={total}
        step={1} value={last} onChange={(event) => setLast(event.currentTarget.valueAsNumber)} /></label>
      <div className="property-tools">
        <button type="button" disabled={!!clip.linkId || !(first >= 0 && first < last && last <= total)}
          onClick={() => edit(first, last, false)}>Trim to samples</button>
        <button type="button" disabled={!!clip.linkId || !(first > 0 && first < total)}
          onClick={() => edit(first, total, true)}>Split at start sample</button>
      </div>
    </>}
  </details>;
}
