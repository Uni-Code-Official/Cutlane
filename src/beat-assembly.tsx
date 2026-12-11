import { useState } from "react";
import { emptyProject, newClip, timecode, uid, type Asset, type Clip, type Sequence } from "./model";
import { Select } from "./select";

export function planBeatAssembly(music: Asset, footage: Asset[], fps: number, beatsPerShot: number, maxShots: number) {
  const musicFrames = Math.floor(music.duration * fps + 1e-7);
  const beatFrames = [...new Set((music.beats ?? []).filter(Number.isFinite).map((seconds) => Math.round(seconds * fps)))]
    .filter((frame) => frame > 0 && frame <= musicFrames).sort((a, b) => a - b);
  const cuts = [0];
  const step = Math.max(1, Math.trunc(beatsPerShot));
  for (let at = step - 1; at < beatFrames.length && cuts.length <= maxShots; at += step) {
    if (beatFrames[at] - cuts.at(-1)! >= Math.ceil(.28 * fps)) cuts.push(beatFrames[at]);
  }
  const sources = footage.map((asset) => ({ asset, frames: Math.floor(asset.duration * fps + 1e-7), cursor: 0, usedAt: -1 }));
  const shots: { asset: Asset; start: number; source: number; length: number }[] = [];
  for (let index = 1; index < cuts.length; index++) {
    const length = cuts[index] - cuts[index - 1];
    const eligible = sources.filter((source) => source.frames >= length).sort((a, b) => a.usedAt - b.usedAt);
    const next = eligible[0];
    if (!next) break;
    const offset = next.cursor + length <= next.frames ? next.cursor : 0;
    shots.push({ asset: next.asset, start: cuts[index - 1] / fps, source: offset / fps, length: length / fps });
    next.cursor = offset + length;
    next.usedAt = index;
  }
  return { shots, requested: cuts.length - 1, duration: shots.length ? cuts[shots.length] / fps : 0 };
}

export function buildBeatSequence(music: Asset, plan: ReturnType<typeof planBeatAssembly>): Sequence {
  if (!plan.shots.length) throw new Error("Choose music with detected beats and footage long enough for a shot.");
  const { tracks } = emptyProject();
  const video = tracks.find(({ kind }) => kind === "video")!;
  const audio = tracks.find(({ kind }) => kind === "audio")!;
  const clips: Clip[] = plan.shots.map(({ asset, start, source, length }) => ({
    ...newClip(video, start, asset), source, length, volume: 0,
  }));
  clips.push({ ...newClip(audio, 0, music), source: 0, length: plan.duration, audioRole: "music" });
  return { id: uid(), name: "Beat assembly", tracks, clips };
}

export function BeatAssembly({ assets, fps, create }: { assets: Asset[]; fps: number; create: (sequence: Sequence) => void }) {
  const musicChoices = assets.filter((asset) => asset.kind === "audio" && asset.beats?.length);
  const footage = assets.filter((asset) => asset.kind === "video" && asset.duration >= .28);
  const [musicId, setMusicId] = useState(musicChoices[0]?.id ?? "");
  const [selected, setSelected] = useState(() => new Set(footage.map(({ id }) => id)));
  const [beats, setBeats] = useState(2);
  const [maximum, setMaximum] = useState(16);
  const music = musicChoices.find(({ id }) => id === musicId);
  const plan = music && planBeatAssembly(music, footage.filter(({ id }) => selected.has(id)), fps, beats, maximum);
  return <div className="editor-form">
    <label className="field">Music with detected beats<Select aria-label="Assembly music" value={musicId} onChange={setMusicId}>
      <option value="">Choose music</option>
      {musicChoices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </Select></label>
    {!musicChoices.length && <p>Import an audio file with a clear beat in the desktop editor.</p>}
    <div className="speech-settings">
      <label>Beats per shot<Select aria-label="Beats per shot" value={String(beats)} onChange={(value) => setBeats(Number(value))}>
        {[1, 2, 4, 8].map((value) => <option key={value} value={String(value)}>{value}</option>)}
      </Select></label>
      <label>Maximum shots<input type="number" min={2} max={100} value={maximum} onChange={(event) =>
        setMaximum(Math.max(2, Math.min(100, Math.trunc(+event.currentTarget.value))))} /></label>
    </div>
    <div className="speech-results" aria-label="B-roll sources">{footage.map(({ id, name }) => <label key={id} className="field-check">
      <input type="checkbox" checked={selected.has(id)} onChange={(event) => {
        const checked = event.currentTarget.checked;
        setSelected((items) => { const next = new Set(items); if (checked) next.add(id); else next.delete(id); return next; });
      }} />{name}
    </label>)}</div>
    {!footage.length && <p>Import footage for the B-roll track.</p>}
    {plan && <>
      <small role="status">{plan.shots.length} shots · {timecode(plan.duration, fps)}</small>
      {plan.shots.length < plan.requested && <p>Longer footage or fewer beats per shot would cover more of the music.</p>}
      {!!plan.shots.length && <ol className="speech-results">{plan.shots.map(({ asset, start }) =>
        <li key={start}><time>{timecode(start, fps)}</time> · {asset.name}</li>)}</ol>}
    </>}
    <button type="button" className="primary" disabled={!music || !plan?.shots.length}
      onClick={() => { if (music && plan?.shots.length) create(buildBeatSequence(music, plan)); }}>Create beat-cut timeline</button>
  </div>;
}
