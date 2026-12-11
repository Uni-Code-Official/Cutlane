import { paintGpuFrameEffect } from "./frame-gpu";

export type ChromaKey = { color: string; tolerance: number; feather: number };

export const defaultChroma: ChromaKey = { color: "#00ff00", tolerance: 10, feather: 8 };

export function paintChroma(
  canvas: HTMLCanvasElement,
  media: HTMLImageElement | HTMLVideoElement,
  key: ChromaKey,
  maxSize: number,
) {
  const [width, height] = media instanceof HTMLVideoElement
    ? [media.videoWidth, media.videoHeight]
    : [media.naturalWidth, media.naturalHeight];
  if (!width || !height || !/^#[a-f0-9]{6}$/i.test(key.color)) return;
  const scale = Math.min(1, maxSize / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(media, 0, 0, w, h);
  const rgb = Number.parseInt(key.color.slice(1), 16);
  const red = rgb >> 16;
  const green = (rgb >> 8) & 255;
  const blue = rgb & 255;
  const maximum = 255 * Math.sqrt(3);
  const threshold = Math.min(100, Math.max(1, key.tolerance)) * maximum / 100;
  const feather = Math.min(100, Math.max(0, key.feather)) * maximum / 100;
  if (paintGpuFrameEffect(ctx, { kind: "chroma", color: [red / 255, green / 255, blue / 255],
    threshold: threshold / 255, softness: feather / 255 })) return;
  const frame = ctx.getImageData(0, 0, w, h);
  const thresholdSq = threshold * threshold;
  const featherSq = (threshold + feather) ** 2;
  const { data } = frame;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - red;
    const dg = data[i + 1] - green;
    const db = data[i + 2] - blue;
    const distanceSq = dr * dr + dg * dg + db * db;
    if (distanceSq <= thresholdSq) data[i + 3] = 0;
    else if (distanceSq < featherSq)
      data[i + 3] *= (Math.sqrt(distanceSq) - threshold) / feather;
  }
  ctx.putImageData(frame, 0, 0);
}

export function sampleFrameColor(
  media: HTMLImageElement | HTMLVideoElement,
  viewer: HTMLElement,
  clientX: number,
  clientY: number,
): string | undefined {
  if (media instanceof HTMLVideoElement && (media.seeking || media.readyState < 2)) return;
  const [sourceWidth, sourceHeight] = media instanceof HTMLVideoElement
    ? [media.videoWidth, media.videoHeight]
    : [media.naturalWidth, media.naturalHeight];
  const style = getComputedStyle(media);
  const width = parseFloat(style.width);
  const height = parseFloat(style.height);
  if (!sourceWidth || !sourceHeight || !width || !height) return;

  // Undo the CSS translation, rotation, scale and flip before mapping object-fit.
  const bounds = viewer.getBoundingClientRect();
  const x = clientX - bounds.left - viewer.clientLeft - width / 2;
  const y = clientY - bounds.top - viewer.clientTop - height / 2;
  const transform = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
  const local = transform.inverse().transformPoint(new DOMPoint(x, y));
  const fit = style.objectFit === "cover" ? Math.max : Math.min;
  const scale = fit(width / sourceWidth, height / sourceHeight);
  const u = Math.floor(sourceWidth / 2 + local.x / scale);
  const v = Math.floor(sourceHeight / 2 + local.y / scale);
  if (
    !Number.isFinite(u) || !Number.isFinite(v) ||
    Math.abs(local.x) >= width / 2 || Math.abs(local.y) >= height / 2 ||
    u < 0 || v < 0 || u >= sourceWidth || v >= sourceHeight
  ) return;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(media, u, v, 1, 1, 0, 0, 1, 1);
  const [red, green, blue, alpha] = ctx.getImageData(0, 0, 1, 1).data;
  if (alpha) return "#" + [red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("");
}
