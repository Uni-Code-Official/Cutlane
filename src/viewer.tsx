import { previewMatte } from "./mask";
import { MaskHandles, type MaskEdit } from "./mask-handles";
import { useEffect, useMemo, useRef } from "react";
import { mediaUrl } from "./desktop";
import {
  effects,
  endOf,
  looks,
  opacityAt,
  poseAt,
  transitionAt,
  clamp,
  type CutTransition,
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
  selected?: string | null;
  maskEdit?: MaskEdit;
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
  transition,
  audioTail,
  sampleLook,
  width,
  height,
  quality,
}: {
  clip: Clip;
  width: number;
  height: number;
  quality: string;
  asset: Asset;
  offset: number;
  playing: boolean;
  audible: boolean;
  visible: boolean;
  proxy: boolean;
  transition?: CutTransition;
  audioTail?: number;
  sampleLook?: string;
}) {
  const media = useRef<HTMLMediaElement | null>(null);
  const previousOffset = useRef(offset);
  const pose = poseAt(clip, offset);
  const progress = transition ? clamp(offset / transition.duration, 0, 1) : 1;
  const alpha =
    opacityAt(clip, offset, transition?.kind === "dissolve") *
    (transition?.kind === "dissolve" ? progress : 1);
  const crop = clip.crop ?? 0;
  const matte =
    visible && clip.masks?.length
      ? previewMatte(
          clip.masks,
          offset,
          width,
          height,
          quality === "Full" ? 384 : playing ? 192 : 320,
        )
      : undefined;
  const url = mediaUrl((proxy && asset.proxy) || asset.path);
  const filters = [
    looks.find((look) => look.id === (sampleLook ?? clip.look))?.css,
    clip.exposure ? `brightness(${1 + clip.exposure * 0.005})` : undefined,
    clip.contrast ? `contrast(${1 + clip.contrast * 0.008})` : undefined,
    clip.saturation ? `saturate(${1 + clip.saturation * 0.01})` : undefined,
    clip.temperature
      ? `sepia(${Math.abs(clip.temperature) * 0.002}) hue-rotate(${clip.temperature < 0 ? 170 : 0}deg)`
      : undefined,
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
    const fadeIn = Math.max(clip.fadeIn, transition?.duration ?? 0);
    const fadeOut = Math.max(clip.fadeOut, audioTail ?? 0);
    const gain = Math.min(
      1,
      fadeIn > 0 ? offset / fadeIn : 1,
      fadeOut > 0 ? (clip.length - offset) / fadeOut : 1,
    );
    element.volume = clamp((clip.volume / 100) * gain, 0, 1);
    if (playing && element.paused) void element.play().catch(() => {});
    if (!playing && !element.paused) element.pause();
  }

  useEffect(() => {
    synchronize(offset + 0.012 < previousOffset.current);
    previousOffset.current = offset;
  });
  const style = {
    transform: `translate(${pose.x}%, ${pose.y}%) rotate(${pose.rotation}deg) scale(${(pose.scale / 100) * (clip.flipX ? -1 : 1)},${(pose.scale / 100) * (clip.flipY ? -1 : 1)})`,
    clipPath:
      crop || transition?.kind === "wipe"
        ? `inset(${crop}% ${Math.max(crop, (1 - progress) * 100)}% ${crop}% ${crop}%)`
        : undefined,
    opacity: alpha,
    maskImage: matte ? `url("${matte}")` : undefined,
    maskSize: matte ? "100% 100%" : undefined,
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
  if (!visible && !audible) return null;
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
  selected,
  maskEdit,
  seeding,
  onSeed,
}: Props) {
  const active = new Map<string, Clip[]>();
  const byId = useMemo(
    () => new Map(project.clips.map((clip) => [clip.id, clip])),
    [project.clips],
  );
  for (const original of project.clips) {
    const clip = maskEdit?.clip.id === original.id ? maskEdit.clip : original;
    if (clip.start > time || endOf(clip) <= time) continue;
    const entries = active.get(clip.trackId);
    if (entries) entries.push(clip);
    else active.set(clip.trackId, [clip]);
  }
  for (const clips of active.values()) clips.sort((a, b) => a.start - b.start);
  const layers: React.ReactNode[] = [];
  const audioTails = useMemo(() => {
    const tails = new Map<string, number>();
    for (const clip of project.clips) {
      const cut = transitionAt(
        clip,
        clip.transition ? byId.get(clip.transition.from) : undefined,
      );
      if (cut)
        tails.set(cut.from, Math.max(tails.get(cut.from) ?? 0, cut.duration));
    }
    return tails;
  }, [project.clips, byId]);
  const assets = useMemo(
    () => new Map(project.assets.map((asset) => [asset.id, asset])),
    [project.assets],
  );
  const stack = [...project.tracks].reverse();
  for (const lane of stack) {
    const clips = active.get(lane.id) ?? [];
    if (lane.kind === "effect" && !lane.hidden && clips.length) {
      const filter = clips
        .flatMap((clip) => clip.effects.concat(clip.look))
        .map(
          (id) =>
            effects.find((effect) => effect.id === id)?.css ??
            looks.find((look) => look.id === id)?.css,
        )
        .filter(Boolean)
        .join(" ");
      const below = layers.splice(0);
      layers.push(
        <div key={lane.id} className="viewer-stack" style={{ filter }}>
          {below}
        </div>,
      );
      continue;
    }
    for (const clip of clips) {
      const offset = time - clip.start;
      if (lane.kind === "text" && !lane.hidden) {
        const pose = poseAt(clip, offset);
        layers.push(
          <div
            key={clip.id}
            className="viewer-title"
            style={{
              left: `${50 + pose.x}%`,
              top: `${50 + pose.y}%`,
              color: clip.color,
              fontSize: `${clip.fontSize}cqh`,
              transform: `translate(-50%,-50%) rotate(${pose.rotation}deg) scale(${pose.scale / 100})`,
              opacity: opacityAt(clip, offset),
            }}
          >
            {clip.text}
          </div>,
        );
        continue;
      }
      const asset = clip.assetId ? assets.get(clip.assetId) : undefined;
      if (!asset) continue;
      layers.push(
        <Stream
          key={clip.id}
          clip={clip}
          asset={asset}
          offset={offset}
          playing={playing}
          visible={lane.kind === "video" && !lane.hidden}
          audible={!lane.muted && asset.audio}
          proxy={quality !== "Full"}
          transition={transitionAt(
            clip,
            clip.transition ? byId.get(clip.transition.from) : undefined,
          )}
          audioTail={audioTails.get(clip.id)}
          width={project.width}
          height={project.height}
          quality={quality}
          sampleLook={selected === clip.id ? sampleLook : undefined}
        />,
      );
    }
  }
  return (
    <div className={`viewer-stage ${fit ? "" : "viewer-fill"}`}>
      <div
        className={`viewer-canvas ${seeding ? "targeting" : ""}`}
        style={{
          aspectRatio: `${project.width} / ${project.height}`,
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
        {layers}
        {maskEdit && (
          <MaskHandles
            {...maskEdit}
            time={time}
            width={project.width}
            height={project.height}
          />
        )}
      </div>
    </div>
  );
}
