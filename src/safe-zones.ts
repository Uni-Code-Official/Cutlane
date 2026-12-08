import { clamp, type Clip } from "./model";
import { titleFont } from "./preset-text";

export const socialSafeZones = {
  social: { top: 13, right: 18, bottom: 24, left: 8 },
  shorts: { top: 10, right: 19, bottom: 23, left: 6 },
  reels: { top: 13, right: 18, bottom: 27, left: 7 },
  tiktok: { top: 10, right: 21, bottom: 29, left: 8 },
} as const;
export type SocialSafeZone = keyof typeof socialSafeZones;
export const socialPlatformNames = { shorts: "YouTube Shorts", reels: "Instagram Reels", tiktok: "TikTok" };

export function placeTitleInSafeZone(clip: Clip, ratio: number, zone: SocialSafeZone, xScale = 1): Clip {
  if (!clip.text) return clip;
  const { left, right, top, bottom } = socialSafeZones[zone];
  const context = typeof document === "undefined" ? undefined : document.createElement("canvas").getContext("2d");
  if (context) context.font = `650 100px ${titleFont(clip.textVisual?.font)}`;
  const lines = clip.text.split("\n");
  const widthEm = Math.max(1, ...lines.map((line) => context ? context.measureText(line).width / 100 : Array.from(line).length * .7));
  const extra = clip.textBox || clip.textOutline ? .7 : .25;
  const scale = Math.max(.05, Math.max(clip.scale, ...clip.keys.map((key) => key.scale ?? clip.scale)) / 100);
  const width = 100 - left - right;
  const height = 100 - top - bottom;
  const fontSize = Math.min(clip.fontSize, width * ratio / ((widthEm + extra) * scale),
    height / ((lines.length * 1.24 + extra) * scale));
  const halfWidth = Math.min(width / 2, (widthEm + extra) * fontSize * scale / ratio / 2);
  const halfHeight = Math.min(height / 2, (lines.length * 1.24 + extra) * fontSize * scale / 2);
  const x = (value: number) => clamp(value * xScale, left - 50 + halfWidth, 50 - right - halfWidth);
  const y = (value: number) => clamp(value, top - 50 + halfHeight, 50 - bottom - halfHeight);
  return { ...clip, fontSize, x: x(clip.x), y: y(clip.y),
    keys: clip.keys.map((key) => ({ ...key, x: key.x === undefined ? undefined : x(key.x),
      y: key.y === undefined ? undefined : y(key.y) })) };
}
