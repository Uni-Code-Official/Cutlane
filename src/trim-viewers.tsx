import { useEffect, useMemo, useState } from "react";
import { advancedTrim, type TrimMode } from "./editor-tools";
import { makeFrameReader } from "./frame-reader";
import { endOf, timecode, type Clip, type Project } from "./model";

export function trimViewerPair(project: Project, selection: ReadonlySet<string>, mode: TrimMode) {
  const visualTracks = new Set(project.tracks.filter((track) => track.kind === "video" && !track.locked)
    .map((track) => track.id));
  const clip = project.clips.find((item) => selection.has(item.id) && item.assetId && visualTracks.has(item.trackId));
  if (!clip) return;
  const lane = project.clips.filter((item) => item.trackId === clip.trackId && item.assetId)
    .sort((a, b) => a.start - b.start);
  const index = lane.indexOf(clip);
  if (mode === "slip") return { outgoing: clip, incoming: clip, slip: true };
  if (mode === "ripple-tail") return { outgoing: clip, incoming: lane[index + 1], slip: false };
  return { outgoing: lane[index - 1], incoming: clip, slip: false };
}

export function TrimViewers({ project, selection, mode, frames }: {
  project: Project; selection: ReadonlySet<string>; mode: TrimMode; frames: number;
}) {
  const [pictures, setPictures] = useState<(string | undefined)[]>([]);
  const preview = useMemo(() => {
    const original = trimViewerPair(project, selection, mode);
    if (!original) return;
    try {
      const next = frames && Number.isSafeInteger(frames) ? advancedTrim(project, selection, mode, frames) : project;
      const byId = new Map(next.clips.map((clip) => [clip.id, clip]));
      return { ...original, outgoing: original.outgoing && byId.get(original.outgoing.id),
        incoming: original.incoming && byId.get(original.incoming.id), error: "" };
    } catch (error) {
      return { ...original, error: error instanceof Error ? error.message : String(error) };
    }
  }, [project, selection, frames, mode]);

  useEffect(() => {
    setPictures([]);
    if (!preview) return;
    let disposed = false;
    const readers: ReturnType<typeof makeFrameReader>[] = [];
    const timer = window.setTimeout(async () => {
      const render = async (clip: Clip | undefined, last: boolean) => {
        const media = project.assets.find((asset) => asset.id === clip?.assetId);
        if (!media || !clip || media.kind === "audio") return undefined;
        const reader = makeFrameReader({ ...media, path: media.optimized || media.proxy || media.path },
          project.assets, project.width, project.height, project.fps, 360);
        readers.push(reader);
        try {
          await reader.paint(clip, last ? Math.max(0, clip.length - 1 / project.fps) : 0);
          return reader.picture.toDataURL("image/jpeg", .78);
        } finally { reader.dispose(); }
      };
      const result = await Promise.allSettled([render(preview.outgoing, !preview.slip), render(preview.incoming, preview.slip)]);
      if (!disposed) setPictures(result.map((item) => item.status === "fulfilled" ? item.value : undefined));
    }, 120);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      readers.forEach((reader) => reader.dispose());
    };
  }, [preview, project]);

  if (!preview) return null;
  return <>
    <div className="trim-viewer-pair">
      {[preview.outgoing, preview.incoming].map((clip, index) => {
        const last = preview.slip ? index === 1 : index === 0;
        const edge = preview.slip ? last ? "Slip out" : "Slip in" : last ? "Outgoing" : "Incoming";
        return <figure key={edge}>
          {pictures[index] ? <img src={pictures[index]} alt={`${edge} frame of ${clip?.label}`} /> : <div className="trim-empty"
            role="img" aria-label={clip ? "Frame preview unavailable" : "No adjacent clip"} />}
          <figcaption><strong>{edge}</strong> {clip && <span>{clip.label} · {timecode(last
            ? endOf(clip) - 1 / project.fps : clip.start, project.fps)}</span>}</figcaption>
        </figure>;
      })}
    </div>
    {preview.error && <p role="status">{preview.error}</p>}
  </>;
}
