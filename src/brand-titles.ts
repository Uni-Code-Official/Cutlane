import { createTrack, newClip, type BrandKit, type Clip, type Project } from "./model";
import { vectorOverlay } from "./vector-shapes";

export const defaultBrand: BrandKit = { name: "", primary: "#17191e", accent: "#f1d19c", font: "sans" };
export const brandTitleNames = { intro: "Branded intro", outro: "Branded outro", logo: "Logo reveal" };
export type BrandTitle = keyof typeof brandTitleNames;

const reusableKey = "cutlane.brand-kit.v1";
export function saveReusableBrand(kit: BrandKit, logoPath?: string) {
  const { logo: _logo, ...appearance } = kit;
  localStorage.setItem(reusableKey, JSON.stringify({ appearance, logoPath }));
}

export function readReusableBrand() {
  try {
    const value = JSON.parse(localStorage.getItem(reusableKey) ?? "null") as { appearance?: Partial<BrandKit>; logoPath?: string } | null;
    if (!value?.appearance) return undefined;
    const kit = value.appearance;
    const color = (value: unknown): value is string => typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
    return {
      kit: {
        name: typeof kit.name === "string" ? kit.name.slice(0, 80) : "",
        primary: color(kit.primary) ? kit.primary : defaultBrand.primary,
        accent: color(kit.accent) ? kit.accent : defaultBrand.accent,
        font: kit.font === "mono" || kit.font === "serif" ? kit.font : "sans" as const,
        captionSize: typeof kit.captionSize === "number" ? Math.max(1, Math.min(24, kit.captionSize)) : undefined,
        boxedCaptions: kit.boxedCaptions === true,
        watermark: typeof kit.watermark === "string" ? kit.watermark.slice(0, 160) : undefined,
      },
      logoPath: typeof value.logoPath === "string" && /^(?:[A-Z]:[\\/]|\\\\|\/)/i.test(value.logoPath) ? value.logoPath : undefined,
    };
  } catch { return undefined; }
}

export function brandCaptions(project: Project): Project {
  const kit = project.brandKit ?? defaultBrand;
  const editable = new Set(project.tracks.filter((track) => track.kind === "text" && !track.locked).map(({ id }) => id));
  return { ...project, clips: project.clips.map((clip) => !clip.caption || !editable.has(clip.trackId) ? clip : {
    ...clip, color: kit.accent, fontSize: kit.captionSize ?? 5, textBox: kit.boxedCaptions ?? true,
    textVisual: { ...clip.textVisual, font: kit.font, boxColor: kit.primary },
  }) };
}

export function addBrandTitle(project: Project, at: number, type: BrandTitle): { project: Project; title: Clip } {
  const kit = project.brandKit ?? defaultBrand;
  const logo = project.assets.find(({ id, kind }) => id === kit.logo && kind === "image");
  const tracks = [createTrack("text"), ...(logo ? [createTrack("video")] : []), createTrack("text")];
  tracks[0].name = "Brand title";
  tracks.at(-1)!.name = "Brand background";
  const length = type === "logo" ? 3 : 4;
  const background: Clip = {
    ...newClip(tracks.at(-1)!, at), ...vectorOverlay("Rectangle"),
    label: "Brand background", length, color: kit.primary,
    textVisual: { animation: { id: "vector-shape", parameters: {
      shape: "Rectangle", width: 100, height: 100, stroke: 0, radius: 0, fill: "Solid",
    } } },
  };
  const name = kit.name.trim() || project.name;
  const text = type === "outro" ? `Thanks for watching\n${name}` : name;
  const title: Clip = {
    ...newClip(tracks[0], at), text, label: brandTitleNames[type], color: kit.accent, y: logo ? 20 : 0,
    length, fontSize: 6, visualFadeIn: .55, visualFadeOut: .3,
    textVisual: { font: kit.font, autoFit: { width: 80, height: 25 } },
    keys: [{ at: 0, y: logo ? 25 : 5, opacity: 0 }, { at: .55, y: logo ? 20 : 0, opacity: 100 },
      { at: length - .3, opacity: 100 }, { at: length, opacity: 0 }],
    interpolation: "smooth",
  };
  const clips = [background, title];
  if (logo) clips.push({
    ...newClip(tracks[1], at, logo), label: "Brand logo", length,
    scale: 24, y: -14, opacity: 100,
    keys: [{ at: 0, scale: 17, opacity: 0 }, { at: .65, scale: 24, opacity: 100 },
      { at: length - .3, opacity: 100 }, { at: length, opacity: 0 }],
    interpolation: "smooth",
  });
  return { project: { ...project, tracks: [...tracks, ...project.tracks], clips: [...project.clips, ...clips] }, title };
}
