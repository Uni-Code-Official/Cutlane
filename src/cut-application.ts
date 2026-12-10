import { clamp, cutPairs, endOf, renderClips, roundTime, sliceClip, transitionAt, type CutTransition, type Project } from "./model";
import { hasWhoosh, isEditorialCut, cutEdit } from "./preset-cut-preview";
import { splitAudioDuration, type BatchCutStyle } from "./editor-tools";
import { initialMatte } from "./transition-matte-controls";

export function applyCutPreset(project: Project, id: string, kind: CutTransition["kind"] | "remove", duration?: number) {
  const incoming = project.clips.find((item) => item.id === id);
  const outgoingId = cutPairs(project).get(id);
  const outgoing = project.clips.find((item) => item.id === outgoingId);
  if (!incoming || !outgoing) {
    throw new Error("Choose a cut between adjacent unlocked picture clips.");
  }
  const previous = transitionAt(incoming, outgoing);
  const edit = kind === "remove" ? undefined : cutEdit(kind);
  const mediaIn = project.assets.find((asset) => asset.id === incoming.assetId);
  const mediaOut = project.assets.find((asset) => asset.id === outgoing.assetId);
  const headroom = mediaIn?.audio && incoming.volume > 0 ? incoming.source / incoming.rate : 0;
  const tailroom = mediaOut?.audio && outgoing.volume > 0 ? (mediaOut.duration - outgoing.source) / outgoing.rate - outgoing.length : 0;
  const splitDuration = edit === "lead" || edit === "tail" || edit === "bridge"
    ? splitAudioDuration(edit, headroom, tailroom, project.fps, outgoing, incoming,
      duration ?? (previous?.kind === kind ? previous.duration : undefined) ?? (edit === "bridge" ? .72 : .44))
    : undefined;
  if (splitDuration === 0) {
    throw new Error("Trim the source footage to leave an audio handle at this cut.");
  }
  if (edit === "jump" && (mediaIn?.kind !== "video" || incoming.assetId !== outgoing.assetId)) {
    throw new Error("Place two segments of the same video together for a jump cut.");
  }
  const legacy = !!previous && !previous.centered;
  const editorial = isEditorialCut(kind);
  const step = editorial || legacy ? 1 / project.fps : 2 / project.fps;
  const max = Math.floor(
    Math.min(incoming.length / 2, outgoing.length / 2, 5) / step,
  ) * step;
  if (kind !== "remove" && !editorial && max < step) {
    throw new Error("These clips are too short for a transition.");
  }
  const length = kind === "remove"
    ? 0
    : splitDuration ?? (editorial ? step
      : clamp(Math.round((duration ?? previous?.duration ?? 0.6) / step) * step, step, max));
  if (previous?.kind === kind && Math.abs(previous.duration - length) < 0.0001) return { project, at: endOf(outgoing) };
  const shift = legacy ? endOf(outgoing) - (edit ? 0 : length) - incoming.start : 0;
  const cutAt = endOf(outgoing);
  let adjust = 0;
  let sourceJump = 0;
  if (edit === "beat") {
    const tracks = renderClips(project);
    const frame = 1 / project.fps;
    const allowed = tracks.flatMap(({ clip, track, from, to }) => {
      const asset = project.assets.find((item) => clip.assetId === item.id);
      if (!asset?.audio || track.muted || clip.volume <= 0) return [];
      return (asset.beats ?? []).map((beat) => roundTime(clip.start + (beat - clip.source)/clip.rate,project.fps))
        .filter((beat) => beat >= from && beat < to && Math.abs(beat-cutAt) <= (duration ?? .46));
    }).filter((beat) => {
      const delta = beat - cutAt;
      const need = incoming.source + delta * incoming.rate;
      return outgoing.length + delta >= frame && incoming.length - delta >= frame
        && (!mediaOut || mediaOut.kind === "image" || outgoing.source+(outgoing.length+delta)*outgoing.rate <= mediaOut.duration)
        && (mediaIn?.kind === "image" || need >= 0);
    });
    const beat = allowed.sort((a,b) => Math.abs(a-cutAt)-Math.abs(b-cutAt))[0];
    if (beat === undefined) { throw new Error("No detected beat with enough source footage near this cut."); }
    adjust = beat - cutAt;
  }
  if (edit === "jump" && mediaIn) {
    sourceJump = Math.max(0,outgoing.source + outgoing.length * outgoing.rate - incoming.source + length * incoming.rate);
    if (mediaIn.duration - incoming.source - sourceJump < incoming.rate/project.fps) {
      throw new Error("The incoming clip needs unused source frames for the jump.");
    }
  }
  const next = {
    ...project,
    clips: project.clips.map((clip) => {
      if (adjust && clip.id === outgoing.id) {
        return adjust < 0 ? sliceClip(clip,0,clip.length+adjust) : { ...clip, length:clip.length+adjust };
      }
      if (clip.id === incoming.id) {
        const adjusted = adjust > 0 ? sliceClip(clip,adjust,clip.length-adjust) : adjust < 0 ? {
          ...clip, length:clip.length-adjust, source:mediaIn?.kind === "image" ? clip.source : clip.source + adjust*clip.rate,
          keys:clip.keys.map((key)=>({ ...key,at:key.at-adjust })),
        } : clip;
        const source = adjusted.source + sourceJump;
        return {
          ...adjusted,
          start: clip.start + shift + adjust,
          source,
          length: sourceJump > 0 && mediaIn ? Math.min(adjusted.length,(mediaIn.duration-source)/clip.rate) : adjusted.length,
          transition: kind === "remove"
            ? undefined
            : { ...initialMatte(kind,outgoing,clip), ...(previous?.kind === kind ? previous : {}),
                from: outgoing.id, kind, duration: length, centered: !!edit || !legacy,
                whoosh: previous?.kind === kind ? previous.whoosh : hasWhoosh(kind) || undefined },
        };
      }
      if (shift && clip.trackId === incoming.trackId && clip.start > incoming.start)
        return { ...clip, start: clip.start + shift };
      return clip;
    }),
  };
  return { project: next, at: Math.max(0, cutAt + adjust - (legacy && !edit ? length / 2 : 0)) };
}

export function applyCutPresets(project: Project, selected: ReadonlySet<string>, styles: BatchCutStyle[]) {
  let next = project;
  let count = 0;
  let skipped = 0;
  if (!styles.length) return { project, count, skipped };
  const cuts = [...cutPairs(project)].filter(([to, from]) => selected.has(to) && selected.has(from));
  for (const [id] of cuts) {
    const style = styles[Math.floor(Math.random() * styles.length)];
    try {
      const result = applyCutPreset(next, id, style.kind, style.duration);
      count += Number(result.project !== next);
      next = result.project;
    } catch { skipped++; }
  }
  return { project: next, count, skipped };
}
