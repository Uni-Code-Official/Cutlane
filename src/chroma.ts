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
  const frame = ctx.getImageData(0, 0, w, h);
  const rgb = Number.parseInt(key.color.slice(1), 16);
  const red = rgb >> 16;
  const green = (rgb >> 8) & 255;
  const blue = rgb & 255;
  const maximum = 255 * Math.sqrt(3);
  const threshold = Math.min(100, Math.max(1, key.tolerance)) * maximum / 100;
  const feather = Math.min(100, Math.max(0, key.feather)) * maximum / 100;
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
