import type { Project, RenderClip } from "./model";
import type { TitleTiming } from "./title-canvas";

const cache = new WeakMap<Project, Map<string, TitleTiming>>();

export function titleTiming(project: Project, layers: RenderClip[], title: RenderClip): TitleTiming {
  const id = title.clip.textVisual?.animation?.id;
  if (id !== "ta059" && id !== "ta060" && id !== "ta037" && id !== "ta061") return {};
  let entries = cache.get(project);
  if (!entries) { entries = new Map(); cache.set(project,entries); }
  const context = entries.get(title.key);
  if (context) return context;
  const save = (value: TitleTiming) => { entries.set(title.key,value); return value; };
  const start = title.clip.start;
  if (id === "ta059" || id === "ta060") {
    let previous: RenderClip | undefined;
    for (const other of layers) {
      if (other.track.id === title.track.id && !other.track.hidden && other.clip.start < start &&
        other.key.slice(0,other.key.lastIndexOf("/")) === title.key.slice(0,title.key.lastIndexOf("/")) &&
        (!previous || other.clip.start > previous.clip.start)) previous = other;
    }
    return save({ previous: previous ? previous.clip.text ?? previous.clip.label : undefined });
  }
  const assets = new Map(project.assets.map((asset) => [asset.id,asset]));
  const beats: number[] = [];
  for (const layer of layers) {
    const asset = assets.get(layer.clip.assetId ?? "");
    if (!asset?.audio || layer.track.muted || layer.clip.volume <= 0 || layer.to <= title.from || layer.from >= title.to) continue;
    const audio = layer.clip;
    for (const beat of asset.beats ?? []) {
      const relative = (beat - audio.source) / audio.rate;
      const at = audio.start + relative;
      if (relative >= 0 && relative < audio.length && at >= Math.max(title.from, layer.from) && at < Math.min(title.to, layer.to))
        beats.push(at-start);
    }
  }
  beats.sort((a,b)=>a-b);
  return save({ beats: beats.filter((at,i) => i === 0 || at-beats[i-1] >= .14) });
}
