import { useEffect, useRef } from "react";
import { mediaUrl } from "./desktop";
import {
  effects,
  endOf,
  looks,
  opacityAt,
  poseAt,
  type Asset,
  type Clip,
  type Project,
} from "./model";

type Props = {
  project: Project;
  time: number;
  playing: boolean;
  quality: string;
  fit: boolean;
  sampleLook?: string;
  seeding: boolean;
  onSeed: (x: number, y: number) => void;
};

function Stream({
  clip,
  asset,
  offset,
  playing,
  audible,
  visible,
  proxy,
}: {
  clip: Clip;
  asset: Asset;
  offset: number;
  playing: boolean;
  audible: boolean;
  visible: boolean;
  proxy: boolean;
}) {
  const media = useRef<HTMLMediaElement | null>(null);
  const pose = poseAt(clip, offset);
  const alpha = opacityAt(clip, offset);
  const url = mediaUrl((proxy && asset.proxy) || asset.path);
  const filters = [
    looks.find((look) => look.id === clip.look)?.css,
    ...clip.effects.map((id) => effects.find((fx) => fx.id === id)?.css),
  ]
    .filter(Boolean)
    .join(" ");

  function synchronize(force = false) {
    const element = media.current;
    if (!element || !url || !Number.isFinite(element.duration)) return;
    const desired = Math.min(
      Math.max(0, element.duration - 0.001),
      Math.max(0, clip.source + offset * clip.rate),
    );
    const drift = Math.abs(element.currentTime - desired);
    if (force || drift > (playing ? 0.26 : 0.016)) {
      if (!element.seeking || force || drift > 0.6)
        element.currentTime = desired;
    }
    if (element.playbackRate !== clip.rate) element.playbackRate = clip.rate;
    element.volume = Math.max(
      0,
      Math.min(
        1,
        (clip.volume / 100) *
          (clip.fadeIn > 0 ? Math.min(1, offset / clip.fadeIn) : 1) *
          (clip.fadeOut > 0
            ? Math.min(1, (clip.length - offset) / clip.fadeOut)
            : 1),
      ),
    );
    if (playing && element.paused) void element.play().catch(() => {});
    if (!playing && !element.paused) element.pause();
  }

  useEffect(() => {
    synchronize();
  });
  const style = {
    transform: `translate(${pose.x}%, ${pose.y}%) scale(${pose.scale / 100}) rotate(${clip.rotation}deg)`,
    opacity: alpha,
    filter: filters || undefined,
    objectFit: clip.fit,
    visibility: visible ? ("visible" as const) : ("hidden" as const),
  };
  if (asset.kind === "image")
    return visible ? (
      <img
        className="viewer-layer"
        draggable={false}
        src={url}
        style={style}
        alt=""
      />
    ) : null;
  if (asset.kind === "audio")
    return audible ? (
      <audio
        src={url}
        preload="auto"
        ref={(element) => {
          media.current = element;
        }}
        onLoadedMetadata={() => synchronize(true)}
      />
    ) : null;
  return (
    <video
      className="viewer-layer"
      draggable={false}
      src={url}
      style={style}
      muted={!audible}
      playsInline
      preload="auto"
      ref={(element) => {
        media.current = element;
      }}
      onLoadedMetadata={() => synchronize(true)}
    />
  );
}

export function Viewer({
  project,
  time,
  playing,
  quality,
  fit,
  sampleLook,
  seeding,
  onSeed,
}: Props) {
  const active = new Map(
    project.tracks.map((lane) => [
      lane.id,
      project.clips
        .filter(
          (clip) =>
            clip.trackId === lane.id &&
            clip.start <= time &&
            endOf(clip) > time,
        )
        .sort((a, b) => a.start - b.start),
    ]),
  );
  const activeEffects = project.tracks
    .filter((lane) => lane.kind === "effect" && !lane.hidden)
    .flatMap((lane) =>
      (active.get(lane.id) ?? []).flatMap((clip) =>
        clip.effects.concat(clip.look),
      ),
    );
  const filter = [
    ...activeEffects.map(
      (id) =>
        effects.find((effect) => effect.id === id)?.css ??
        looks.find((look) => look.id === id)?.css,
    ),
    looks.find((look) => look.id === sampleLook)?.css,
  ]
    .filter(Boolean)
    .join(" ");
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const stack = [...project.tracks].reverse();
  return (
    <div className={`viewer-stage ${fit ? "" : "viewer-fill"}`}>
      <div
        className={`viewer-canvas ${seeding ? "targeting" : ""}`}
        style={{
          aspectRatio: project.width / project.height,
          width: fit
            ? `min(100%, calc(var(--stage-height) * ${project.width / project.height}))`
            : "100%",
        }}
        onPointerDown={(event) => {
          if (!seeding) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          onSeed(
            (event.clientX - bounds.left) / bounds.width,
            (event.clientY - bounds.top) / bounds.height,
          );
        }}
      >
        <div className="viewer-stack" style={{ filter }}>
          {stack
            .filter((lane) => lane.kind === "video" || lane.kind === "audio")
            .flatMap((lane) =>
              (active.get(lane.id) ?? []).map((clip) => {
                const asset = clip.assetId && assets.get(clip.assetId);
                if (!asset) return null;
                return (
                  <Stream
                    key={clip.id}
                    clip={clip}
                    asset={asset}
                    offset={time - clip.start}
                    playing={playing}
                    visible={lane.kind === "video" && !lane.hidden}
                    audible={!lane.muted && asset.audio}
                    proxy={quality !== "Full"}
                  />
                );
              }),
            )}
        </div>
        {stack
          .filter((lane) => lane.kind === "text" && !lane.hidden)
          .flatMap((lane) =>
            (active.get(lane.id) ?? []).map((clip) => {
              const pose = poseAt(clip, time - clip.start);
              return (
                <div
                  className="viewer-title"
                  key={clip.id}
                  style={{
                    left: `${50 + pose.x}%`,
                    top: `${50 + pose.y}%`,
                    color: clip.color,
                    fontSize: `${clip.fontSize}cqh`,
                    transform: `translate(-50%, -50%) scale(${pose.scale / 100})`,
                    opacity: opacityAt(clip, time - clip.start),
                  }}
                >
                  {clip.text}
                </div>
              );
            }),
          )}
      </div>
    </div>
  );
}
