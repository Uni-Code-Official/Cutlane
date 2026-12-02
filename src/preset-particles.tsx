import { useLayoutEffect, useRef, type CSSProperties } from "react";
import records from "./preset-effects.json";

type Field = {
  cols: number; rows: number; vx: number; vy: number; radius: number;
  sx: number; sy: number; opacity: number; tint: number[];
  seed: number; blink: number; drift: number; shape: string; add: boolean;
};

const effects: Record<string, { particles?: Field[] }> = records as Record<string, { particles?: Field[] }>;
export const particleFields = (ids: string[]) => ids.flatMap((id) => effects[id]?.particles ?? []);

const sprites = new Map<string, HTMLCanvasElement>();
const fract = (value: number) => value - Math.floor(value);
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const spriteSize = 56;
const extent = (shape: string) => shape === "star" ? 1.9 : 1;

function sprite(field: Field) {
  const key = `${field.tint.join(",")}/${field.shape}`;
  const existing = sprites.get(key);
  if (existing) return existing;
  const image = document.createElement("canvas");
  image.width = image.height = spriteSize;
  const ctx = image.getContext("2d");
  if (!ctx) return image;
  const pixels = ctx.createImageData(spriteSize, spriteSize);
  const bound = extent(field.shape);
  for (let row = 0; row < spriteSize; row++) for (let col = 0; col < spriteSize; col++) {
    const u = (2 * col / (spriteSize - 1) - 1) * bound;
    const v = (2 * row / (spriteSize - 1) - 1) * bound;
    const distance = Math.hypot(u, v);
    const core = clamp(1 - distance);
    const alpha = field.shape === "star"
      ? Math.max(core, clamp(1 - Math.min(Math.abs(u) + .16 * Math.abs(v), Math.abs(v) + .16 * Math.abs(u)) / .19) * Math.max(0, 1 - distance / 1.9))
      : field.shape === "flake" ? Math.max(clamp(1 - distance * 1.4), clamp(1 - Math.abs(Math.sin(3 * Math.atan2(v, u))) * 5) * core)
      : field.shape === "hard" ? clamp(core * 1.9) : Math.pow(core, 1.3);
    const at = (row * spriteSize + col) * 4;
    pixels.data[at] = field.tint[0];
    pixels.data[at + 1] = field.tint[1];
    pixels.data[at + 2] = field.tint[2];
    pixels.data[at + 3] = Math.round(alpha * 255);
  }
  ctx.putImageData(pixels, 0, 0);
  sprites.set(key, image);
  return image;
}

function paintField(ctx: CanvasRenderingContext2D, field: Field, time: number) {
  const { width, height } = ctx.canvas;
  const art = sprite(field);
  const cellW = width / field.cols;
  const cellH = height / field.rows;
  const extentScale = extent(field.shape) * field.radius;
  for (let row = 0; row < field.rows; row++) for (let col = 0; col < field.cols; col++) {
    const index = col * 131 + row * 313 + field.seed * 97;
    const first = (index % 997) / 997;
    const second = ((index * 419 + 511) % 991) / 991;
    const cx = .25 + .5 * first + field.drift * Math.sin(2 * time + 6.283 * second);
    const cy = .25 + .5 * second;
    const fraction = .65 + .7 * first;
    const rx = extentScale * fraction * field.sx;
    const ry = extentScale * fraction * field.sy;
    const x0 = Math.max(0, cx - rx), x1 = Math.min(1, cx + rx);
    const y0 = Math.max(0, cy - ry), y1 = Math.min(1, cy + ry);
    const homeX = fract((col + x0) / field.cols + field.vx * time) * width;
    const homeY = fract((row + y0) / field.rows + field.vy * time) * height;
    const drawW = (x1 - x0) * cellW, drawH = (y1 - y0) * cellH;
    const srcX = (x0 - cx + rx) / (2 * rx) * spriteSize;
    const srcY = (y0 - cy + ry) / (2 * ry) * spriteSize;
    const srcW = (x1 - x0) / (2 * rx) * spriteSize;
    const srcH = (y1 - y0) / (2 * ry) * spriteSize;
    const flash = field.blink ? .15 + .85 * Math.pow(.5 + .5 * Math.sin(2 * Math.PI * field.blink * time + 9 * second), 2) : 1;
    ctx.globalAlpha = flash * field.opacity;
    ctx.drawImage(art, srcX, srcY, srcW, srcH, homeX, homeY, drawW, drawH);
    if (homeX + drawW > width) ctx.drawImage(art, srcX, srcY, srcW, srcH, homeX - width, homeY, drawW, drawH);
    if (homeY + drawH > height) ctx.drawImage(art, srcX, srcY, srcW, srcH, homeX, homeY - height, drawW, drawH);
    if (homeX + drawW > width && homeY + drawH > height)
      ctx.drawImage(art, srcX, srcY, srcW, srcH, homeX - width, homeY - height, drawW, drawH);
  }
}

export function ParticlePreview({ fields, width, height, time, style }: {
  fields: Field[]; width: number; height: number; time: number; style?: CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(480 / width, 480 / height, 1);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !fields.length) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const field of fields) {
      ctx.globalCompositeOperation = field.add ? "lighter" : "source-over";
      paintField(ctx, field, time);
    }
  }, [fields, time, width, height]);
  if (!fields.length) return null;
  return <canvas ref={canvas} aria-hidden="true" className="viewer-effect viewer-particles"
    style={{ ...style, mixBlendMode: fields.every(({ add }) => add) ? "screen" : undefined }}
    width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />;
}
