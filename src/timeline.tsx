import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Type,
  Sparkles,
  Film,
  Music2,
} from "lucide-react";
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { mediaUrl } from "./desktop";
import {
  clamp,
  durationOf,
  endOf,
  roundTime,
  sliceClip,
  timecode,
  type Asset,
  type Clip,
  type Project,
  type Track,
} from "./model";

export function Wave({ peaks }: { peaks?: number[] }) {
  if (!peaks?.length) return null;
  return (
    <div className="wave" aria-hidden="true">
      {peaks.map((peak, i) => (
        <i key={i} style={{ height: `${Math.max(3, peak * 100)}%` }} />
      ))}
    </div>
  );
}

type Gesture = {
  clip: Clip;
  x: number;
  y: number;
  mode: "move" | "head" | "tail";
  next: Clip;
  pointer: number;
  moved: boolean;
};
type Props = {
  project: Project;
  current: number;
  selected: string | null;
  pps: number;
  snap: boolean;
  seek: (time: number) => void;
  select: (id: string | null) => void;
  change: (old: Clip, next: Clip) => void;
  toggleTrack: (id: string, key: "muted" | "locked" | "hidden") => void;
  insert: (id: string, track: Track, start: number) => void;
};
const icons = { text: Type, effect: Sparkles, video: Film, audio: Music2 };

export function Timeline({
  project,
  current,
  selected,
  pps,
  snap,
  seek,
  select,
  change,
  toggleTrack,
  insert,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [ghost, setGhost] = useState<Clip | null>(null);
  const [snapAt, setSnapAt] = useState<number | null>(null);
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const duration = Math.max(30, durationOf(project) + 8);
  const width = Math.min(850_000, Math.ceil(duration * pps));
  const tick =
    pps >= 95 ? 1 : pps >= 45 ? 2 : pps >= 20 ? 5 : pps >= 8 ? 10 : 30;
  const ticks = Array.from(
    { length: Math.min(700, Math.ceil(duration / tick)) },
    (_, i) => i * tick,
  );
  const tracks = new Map(project.tracks.map((track) => [track.id, track]));
  const snapping = project.clips
    .flatMap((clip) => [clip.start, endOf(clip)])
    .concat(current, 0);

  function seekOn(event: ReactPointerEvent<HTMLElement>) {
    const root = scroller.current;
    if (!root) return;
    const bounds = root.getBoundingClientRect();
    seek(
      roundTime(
        clamp(
          (event.clientX - bounds.left + root.scrollLeft - 132) / pps,
          0,
          durationOf(project),
        ),
        project.fps,
      ),
    );
  }

  function begin(
    event: ReactPointerEvent<HTMLDivElement>,
    clip: Clip,
    track: Track,
    mode: Gesture["mode"],
  ) {
    event.stopPropagation();
    if (event.button !== 0) return;
    select(clip.id);
    if (track.locked) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      clip,
      x: event.clientX,
      y: event.clientY,
      mode,
      next: clip,
      pointer: event.pointerId,
      moved: false,
    };
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || event.pointerId !== g.pointer) return;
    const raw = (event.clientX - g.x) / pps;
    if (
      !g.moved &&
      Math.abs(event.clientX - g.x) + Math.abs(event.clientY - g.y) < 3
    )
      return;
    g.moved = true;
    const original = g.clip;
    const before = g.mode === "tail" ? endOf(original) : original.start;
    let nextTime = before + raw;
    let guide: number | null = null;
    if (snap && !event.altKey) {
      const candidates = snapping.filter((x) => Math.abs(x - before) > 0.0001);
      const edge =
        g.mode === "move" ? [nextTime, nextTime + original.length] : [nextTime];
      let closest = 8 / pps;
      let diff = 0;
      for (const t of edge)
        for (const point of candidates) {
          if (Math.abs(point - t) < closest) {
            diff = point - t;
            closest = Math.abs(diff);
            guide = point;
          }
        }
      nextTime += diff;
    }
    setSnapAt(guide);
    let delta = roundTime(nextTime - before, project.fps);
    const minimum = 1 / project.fps;
    const asset = original.assetId ? assets.get(original.assetId) : undefined;
    let preview: Clip;
    if (g.mode === "move") {
      const under = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-lane]");
      const target = under?.dataset.lane
        ? tracks.get(under.dataset.lane)
        : undefined;
      const currentLane = tracks.get(original.trackId);
      preview = {
        ...original,
        start: Math.max(0, original.start + delta),
        trackId:
          target && !target.locked && target.kind === currentLane?.kind
            ? target.id
            : original.trackId,
      };
    } else if (g.mode === "head") {
      delta = clamp(
        delta,
        -Math.min(
          original.start,
          asset && asset.kind !== "image"
            ? original.source / original.rate
            : original.start,
        ),
        original.length - minimum,
      );
      preview = sliceClip(original, delta, original.length - delta);
      preview.source = Math.max(0, preview.source);
    } else {
      const maxLength =
        asset && asset.kind !== "image"
          ? (asset.duration - original.source) / original.rate
          : 1800;
      const length = clamp(
        original.length + delta,
        minimum,
        Math.max(minimum, maxLength),
      );
      preview = sliceClip(original, 0, length);
    }
    g.next = preview;
    setGhost(preview);
  }

  function finish(event: ReactPointerEvent<HTMLDivElement>, commit: boolean) {
    const g = gesture.current;
    if (!g || g.pointer !== event.pointerId) return;
    gesture.current = null;
    if (commit && g.moved) change(g.clip, g.next);
    setGhost(null);
    setSnapAt(null);
  }

  function visualClip(clip: Clip, track: Track, floating = false) {
    const asset: Asset | undefined = clip.assetId
      ? assets.get(clip.assetId)
      : undefined;
    const poster = mediaUrl(asset?.poster);
    const tileWidth = clip.length * pps;
    const ICON = icons[track.kind];
    return (
      <div
        className={`timeline-clip ${track.kind} ${selected === clip.id ? "selected" : ""} ${floating ? "ghost" : ""}`}
        style={{ left: clip.start * pps, width: Math.max(5, tileWidth) }}
        key={floating ? "moving" : clip.id}
        role="button"
        tabIndex={floating ? -1 : 0}
        aria-label={clip.label}
        aria-pressed={selected === clip.id}
        onKeyDown={(event) => {
          if (event.key === "Enter") select(clip.id);
        }}
        onPointerDown={(event) => begin(event, clip, track, "move")}
        onPointerMove={move}
        onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)}
      >
        {!track.locked && !floating && (
          <>
            <div
              className="trim-handle start"
              onPointerDown={(event) => begin(event, clip, track, "head")}
            />
            <div
              className="trim-handle end"
              onPointerDown={(event) => begin(event, clip, track, "tail")}
            />
          </>
        )}
        {track.kind === "video" && poster && (
          <div
            className="filmstrip"
            style={{ backgroundImage: `url("${poster}")` }}
          />
        )}
        <div className="clip-label">
          <ICON size={12} />
          {clip.label}
        </div>
        {track.kind === "audio" && <Wave peaks={asset?.peaks} />}
        {clip.keys
          .filter((key) => key.at < clip.length)
          .map((key, i) => (
            <i
              key={i}
              className="timeline-key"
              style={{ left: key.at * pps }}
            />
          ))}
      </div>
    );
  }

  return (
    <div className="timeline-scroll" ref={scroller}>
      <div
        className="timeline-grid"
        style={
          {
            width: width + 132,
            "--tick": `${tick * pps}px`,
          } as React.CSSProperties
        }
      >
        <div className="timeline-row ruler-row">
          <div className="track-head ruler-head">Tracks</div>
          <div
            className="ruler"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              seekOn(event);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                seekOn(event);
            }}
          >
            {ticks.map((t) => (
              <span key={t} style={{ left: t * pps }}>
                {timecode(t, project.fps).slice(3, 8)}
              </span>
            ))}
          </div>
        </div>
        {project.tracks.map((track) => {
          const ICON = icons[track.kind];
          return (
            <div key={track.id} className="timeline-row">
              <div className="track-head">
                <ICON size={14} />
                <span>{track.name}</span>
                <button
                  title={track.muted ? "Unmute" : "Mute"}
                  aria-label={track.muted ? "Unmute track" : "Mute track"}
                  onClick={() => toggleTrack(track.id, "muted")}
                >
                  {track.muted ? <VolumeX /> : <Volume2 />}
                </button>
                <button
                  title={track.hidden ? "Show" : "Hide"}
                  aria-label={track.hidden ? "Show track" : "Hide track"}
                  onClick={() => toggleTrack(track.id, "hidden")}
                >
                  {track.hidden ? <EyeOff /> : <Eye />}
                </button>
                <button
                  title={track.locked ? "Unlock" : "Lock"}
                  aria-label={track.locked ? "Unlock track" : "Lock track"}
                  onClick={() => toggleTrack(track.id, "locked")}
                >
                  {track.locked ? <Lock /> : <Unlock />}
                </button>
              </div>
              <div
                className={`track-lane ${track.kind} ${track.hidden ? "hidden-track" : ""}`}
                data-lane={track.id}
                onPointerDown={(event) => {
                  if (event.target === event.currentTarget) {
                    select(null);
                    seekOn(event);
                  }
                }}
                onDragOver={(event) => {
                  if (!track.locked) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const id = event.dataTransfer.getData("text/cutlane-asset");
                  if (!id) return;
                  insert(
                    id,
                    track,
                    Math.max(
                      0,
                      roundTime(
                        (event.clientX -
                          event.currentTarget.getBoundingClientRect().left) /
                          pps,
                        project.fps,
                      ),
                    ),
                  );
                }}
              >
                {project.clips
                  .filter((clip) => clip.trackId === track.id)
                  .map((clip) => visualClip(clip, track))}
                {ghost?.trackId === track.id && visualClip(ghost, track, true)}
              </div>
            </div>
          );
        })}
        <div className="playhead" style={{ left: 132 + current * pps }}>
          <span>{timecode(current, project.fps)}</span>
        </div>
        {snapAt !== null && (
          <div className="snap-guide" style={{ left: 132 + snapAt * pps }} />
        )}
      </div>
    </div>
  );
}
