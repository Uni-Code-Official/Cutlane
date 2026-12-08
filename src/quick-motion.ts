import { clipMotionProfile, type ClipMotion } from "./clip-motion";
import { clamp, renderClips, roundTime, type Clip, type Project } from "./model";

export const quickMotions = {
  push: { name: "Subtle push-in", motion: { id: "a039", options: { size: 107 }, ease: "Smooth" } },
  snap: { name: "Snap zoom 1.3×", motion: { id: "a043", options: { size: 130 }, ease: "Out" } },
  slow: { name: "Slow zoom", motion: { id: "a039", options: { size: 122 }, ease: "Smooth" } },
  shakeLight: { name: "Light shake hit", motion: { id: "a032", options: { dist: 8, blur: 2 }, ease: "Out" } },
  shakeMedium: { name: "Medium shake hit", motion: { id: "a032", options: { dist: 20, blur: 6 }, ease: "Out" } },
  shakeHeavy: { name: "Heavy shake hit", motion: { id: "a032", options: { dist: 43, blur: 12 }, ease: "Out" } },
  handheldLight: { name: "Light handheld", motion: { id: "a045", options: { size: 38, blur: 2 } } },
  handheldMedium: { name: "Medium handheld", motion: { id: "a045", options: { size: 100, blur: 5 } } },
  handheldHeavy: { name: "Heavy handheld", motion: { id: "a045", options: { size: 170, blur: 9 } } },
  swoop: { name: "Swoop in", motion: { id: "a008", ease: "Smooth" } },
  orbit: { name: "Orbit path", motion: { id: "a027", ease: "Smooth" } },
  drift: { name: "Drift path", motion: { id: "a021", ease: "Smooth" } },
  parallax: { name: "Parallax path", motion: { id: "a054", ease: "Smooth" } },
  kenBurns: { name: "Automatic Ken Burns for stills", motion: { id: "a041", ease: "Smooth" } },
} as const satisfies Record<string, { name: string; motion: ClipMotion }>;
export type QuickMotion = keyof typeof quickMotions;

export function projectHitPoints(project: Project) {
  const points = (project.markers ?? []).map(({ at }) => at);
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  for (const layer of renderClips(project)) {
    const audio = assets.get(layer.clip.assetId ?? "");
    if (!audio?.beats || layer.track.muted || layer.clip.volume <= 0) continue;
    for (const beat of audio.beats) {
      const at = layer.clip.start + (beat - layer.clip.source) / layer.clip.rate;
      if (at >= layer.from && at < layer.to) points.push(at);
    }
  }
  return points;
}

export function hitDelay(clip: Clip, duration: number, origin: number, fps: number, points: readonly number[]) {
  const last = clip.start + Math.max(0, clip.length - duration);
  const nearest = points.reduce<number | undefined>((best, at) => at >= clip.start && at <= last &&
    Math.abs(at - origin) < (best === undefined ? .18 : Math.abs(best - origin)) ? at : best, undefined);
  return clamp(roundTime((nearest ?? origin) - clip.start, fps), 0, last - clip.start);
}

export function applyQuickMotion(project: Project, selected: ReadonlySet<string>, id: QuickMotion, at: number, snap = true): Project {
  const recipe: ClipMotion = quickMotions[id].motion;
  const profile = clipMotionProfile(recipe.id);
  const tracks = new Set(project.tracks.filter(({ kind, locked }) => kind === "video" && !locked).map(({ id }) => id));
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const points = profile?.phase === "hit" && snap ? projectHitPoints(project) : [];
  let index = 0;
  const clips = project.clips.map((clip) => {
    const asset = assets.get(clip.assetId ?? "");
    if (!selected.has(clip.id) || !tracks.has(clip.trackId) || !asset ||
        asset.kind === "audio" || id === "kenBurns" && asset.kind !== "image") return clip;
    const motion = { ...recipe };
    if (id === "kenBurns") {
      const forward = index++ % 2 === 0;
      motion.options = { dir: asset.width >= asset.height ? forward ? "Right" : "Left" : forward ? "Top" : "Bottom" };
    }
    if (profile?.phase === "hit") motion.delay = hitDelay(clip, profile.duration, at, project.fps, points);
    const others = (clip.motions ?? []).filter((prior) => prior.id !== motion.id &&
      (profile?.phase === "hit" || clipMotionProfile(prior.id)?.phase !== profile?.phase));
    return { ...clip, motions: [...others, motion] };
  });
  return clips.some((clip, i) => clip !== project.clips[i]) ? { ...project, clips } : project;
}
