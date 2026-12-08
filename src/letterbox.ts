import { clamp } from "./model";

export type Letterbox = { aspect: "2.39" | "1.85"; fade: number };
export function barHeight(width: number, height: number, length: number, at: number, letterbox: Letterbox) {
  const fraction = Math.max(0, (height - width / Number(letterbox.aspect)) / height / 2);
  const fade = Math.min(length / 2, clamp(letterbox.fade, 0, 5));
  const progress = fade ? clamp(Math.min(at, length - at) / fade, 0, 1) : 1;
  return 100 * fraction * progress * progress * (3 - 2 * progress);
}
