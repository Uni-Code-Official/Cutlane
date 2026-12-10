import type { Clip } from "./model";
import type { CanvasContext } from "./title-canvas";

export const vectorPresets = {
  Rectangle: { width: 46, height: 24 },
  Ellipse: { width: 36, height: 36 },
  Line: { width: 48, height: 2 },
  Arrow: { width: 34, height: 15, reveal: "Draw" },
  Polygon: { width: 26, height: 38 },
  "Highlight box": { width: 58, height: 30, fill: "None", reveal: "Draw" },
  Underline: { width: 40, height: 2, reveal: "Draw" },
  "Progress bar": { width: 52, height: 4, reveal: "Draw" },
  Pointer: { width: 7, height: 11, reveal: "Pop" },
  "Phone frame": { width: 26, height: 78, stroke: 16, radius: 58, fill: "None", accent: "#414755" },
  "Tablet frame": { width: 56, height: 69, stroke: 15, radius: 38, fill: "None", accent: "#414755" },
  "Monitor frame": { width: 68, height: 64, stroke: 14, radius: 14, fill: "None", accent: "#414755" },
} satisfies Record<string, Record<string, number | string>>;

export type VectorPreset = keyof typeof vectorPresets;

export function vectorOverlay(shape: VectorPreset): Partial<Clip> {
  return {
    text: shape, label: shape, length: 4, y: 0, color: "#f1f2f6",
    textVisual: { animation: { id: "vector-shape", parameters: { shape, ...vectorPresets[shape] } } },
  };
}

export function paintVector(
  ctx: CanvasContext, options: Record<string, string | number>, color: string, progress: number, durationProgress: number,
) {
  const { shape, fill, reveal } = options;
  const width = ctx.canvas.width * Number(options.width) / 100;
  const height = ctx.canvas.height * Number(options.height) / 100;
  const unit = Math.min(ctx.canvas.width, ctx.canvas.height) / 720;
  const radius = Math.min(width / 2, height / 2, Number(options.radius) * unit);
  const accent = String(options.accent);
  const device = typeof shape === "string" && shape.endsWith(" frame");
  const stroke = Math.max(device ? 3 * unit : 0, Number(options.stroke) * unit);
  ctx.lineWidth = Math.max(0.5, stroke);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = accent;
  if (reveal === "Fade") ctx.globalAlpha *= progress;
  if (reveal === "Slide") ctx.translate(-width * (1 - progress), 0);
  if (reveal === "Pop") ctx.scale(progress, progress);
  if (reveal === "Draw" && progress < 1) {
    ctx.beginPath();
    ctx.rect(-width / 2 - stroke, -height / 2 - stroke, (width + stroke * 2) * progress, height + stroke * 2);
    ctx.clip();
  }
  ctx.beginPath();
  if (shape === "Ellipse") ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2);
  else if (shape === "Polygon") {
    const points = Math.round(Number(options.sides));
    for (let i = 0; i < points; i++) {
      const angle = (2 * i / points - 0.5) * Math.PI;
      const x = Math.cos(angle) * width / 2, y = Math.sin(angle) * height / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (shape === "Arrow" || shape === "Pointer") {
    const arrow = [[-.5, -.18], [.16, -.18], [.16, -.5], [.5, 0], [.16, .5], [.16, .18], [-.5, .18]];
    const pointer = [[-.5, -.5], [.5, .08], [.12, .12], [.34, .42], [.16, .5], [-.08, .18], [-.33, .39]];
    const points = shape === "Arrow" ? arrow : pointer;
    points.forEach(([x, y], i) => i ? ctx.lineTo(x * width, y * height) : ctx.moveTo(x * width, y * height));
    ctx.closePath();
  } else if (shape === "Line" || shape === "Underline") {
    ctx.moveTo(-width / 2, 0);
    ctx.lineTo(width / 2, 0);
    ctx.strokeStyle = color;
    ctx.stroke();
    return;
  } else ctx.roundRect(-width / 2, -height / 2, width, height, radius);

  if (device) {
    ctx.save();
    ctx.shadowColor = "#000a";
    ctx.shadowBlur = 10 * unit;
    ctx.strokeStyle = "#14151a";
    ctx.lineWidth = stroke + 5 * unit;
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
    ctx.fillStyle = "#14151a";
    if (shape === "Phone frame") {
      ctx.beginPath();
      ctx.roundRect(-width * .14, -height / 2 + stroke * .5, width * .28, 4 * unit, 2 * unit);
      ctx.fill();
    }
    if (shape === "Monitor frame") {
      ctx.fillRect(-width * .035, height / 2, width * .07, height * .12);
      ctx.fillRect(-width * .15, height * .61, width * .30, 4 * unit);
    }
    return;
  }
  if (shape === "Progress bar") {
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(-width / 2, -height / 2, width * durationProgress, height);
    ctx.restore();
    return;
  }
  if (fill === "Gradient") {
    const gradient = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, accent);
    ctx.fillStyle = gradient;
  } else ctx.fillStyle = color;
  if (fill !== "None" && shape !== "Highlight box") ctx.fill();
  if (stroke > 0) ctx.stroke();
}
