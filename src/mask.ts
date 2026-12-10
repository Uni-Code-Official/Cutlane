import { cropCurve, curveProgress, type CurveHandles } from "./transform-curves";

export const shapes = [
  "Circle",
  "Ellipse",
  "Square",
  "Rectangle",
  "Diamond",
  "Triangle",
  "Split",
  "Strip",
  "Custom",
] as const;
export type Shape = Lowercase<(typeof shapes)[number]>;
export type Interpolation = "linear" | "smooth" | "hold";
export type Geometry = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  feather: number;
  expansion: number;
  rounding: number;
  opacity: number;
};
export type MaskPoint = [number, number];
export const maxMaskPoints = 48;
export type MaskKey = Geometry & { at: number; curves?: Partial<Record<keyof Geometry, CurveHandles>> };
export type Mask = Geometry & {
  id: string;
  shape: Shape;
  points?: MaskPoint[];
  enabled: boolean;
  inverted: boolean;
  operation: "intersect" | "add" | "subtract";
  keys: MaskKey[];
  interpolation?: Interpolation;
};

export const defaults: Geometry = {
  x: 50,
  y: 50,
  width: 62,
  height: 52,
  rotation: 0,
  feather: 0,
  expansion: 0,
  rounding: 0,
  opacity: 100,
};
export const geometryKeys = Object.keys(defaults) as (keyof Geometry)[];
const unit = (n: number) => Math.max(0, Math.min(1, n));

export function interpolate(n: number, mode?: Interpolation) {
  return mode === "hold" ? 0 : mode === "smooth" ? n * n * (3 - 2 * n) : n;
}

export function createMask(shape: Shape): Mask {
  return {
    ...defaults,
    id: crypto.randomUUID(),
    shape,
    enabled: true,
    inverted: false,
    operation: "intersect",
    keys: [],
  };
}

export const maskPresets = ["Spotlight", "Vignette", "Rounded rectangle", "Letterbox", "Reveal bar"] as const;
export type MaskPreset = (typeof maskPresets)[number];

export function createMaskPreset(preset: MaskPreset, ratio: number, length: number): Mask {
  switch (preset) {
    case "Spotlight": return { ...createMask("circle"), width: 32, height: 32, feather: 30 };
    case "Vignette": return { ...createMask("ellipse"), width: 96, height: 88, feather: 58, inverted: true };
    case "Rounded rectangle": return { ...createMask("rectangle"), width: 82, height: 78, rounding: 22 };
    case "Letterbox": return { ...createMask("rectangle"), width: 100, height: Math.min(100, 100 * ratio / 2.39) };
    case "Reveal bar": {
      const mask = { ...createMask("rectangle"), height: 21, width: 1, x: 0.5, interpolation: "smooth" as const };
      const opening = Math.min(0.45, length * 0.35);
      return { ...mask, keys: [{ ...defaults, x: 0.5, width: 1, height: mask.height, at: 0 },
        { ...defaults, width: 100, height: mask.height, at: opening }] };
    }
  }
}

export function maskAt(mask: Mask, at: number): Geometry {
  let before: MaskKey = { ...mask, at: 0 };
  let amount = 0;
  let raw = 0;
  let after = before;
  for (const key of mask.keys) {
    after = key;
    if (key.at > at) {
      raw = unit((at - before.at) / Math.max(0.00001, key.at - before.at));
      amount = interpolate(raw, mask.interpolation);
      break;
    }
    before = key;
  }
  return Object.fromEntries(
    geometryKeys.map((key) => [
      key,
      before[key] + (after[key] - before[key]) * (after.curves?.[key] ? curveProgress(raw, after.curves[key]!) : amount),
    ]),
  ) as Geometry;
}

export function editGeometry(
  mask: Mask,
  at: number,
  change: Partial<Geometry>,
): Mask {
  if (!mask.keys.length || at < 0) return { ...mask, ...change };
  return {
    ...mask,
    keys: [
      ...mask.keys.filter((key) => Math.abs(key.at - at) > 0.0001),
      { ...maskAt(mask, at), ...change, at, curves: mask.keys.find((key) => Math.abs(key.at - at) <= 0.0001)?.curves },
    ].sort((a, b) => a.at - b.at),
  };
}

export function toggleMaskKey(mask: Mask, at: number): Mask {
  const rest = mask.keys.filter((key) => Math.abs(key.at - at) > 0.0001);
  return {
    ...mask,
    keys:
      rest.length !== mask.keys.length
        ? rest
        : [...rest, { ...maskAt(mask, at), at }].sort((a, b) => a.at - b.at),
  };
}

export function sliceMask(mask: Mask, from: number, length: number): Mask {
  if (!mask.keys.length) return mask;
  const keys: MaskKey[] = [
      { ...maskAt(mask, from), at: 0 },
      ...mask.keys
        .filter((key) => key.at > from && key.at < from + length)
        .map(({ curves: _curves, ...key }) => ({ ...key, at: key.at - from })),
      { ...maskAt(mask, from + length), at: length },
  ];
  for (let i = 1; i < keys.length; i++) {
    const at = from + keys[i].at;
    const index = mask.keys.findIndex((key) => key.at + 1e-8 >= at);
    if (index < 0 || !mask.keys[index].curves) continue;
    const left = mask.keys[index - 1]?.at ?? 0;
    const span = mask.keys[index].at - left;
    if (span <= 0) continue;
    keys[i].curves = Object.fromEntries(Object.entries(mask.keys[index].curves!).map(([channel, handles]) => [channel,
      cropCurve(handles, Math.max(0, (from + keys[i - 1].at - left) / span), Math.min(1, (at - left) / span))]));
  }
  return { ...mask, ...maskAt(mask, from), keys };
}

function distance(
  shape: Shape,
  u: number,
  v: number,
  rx: number,
  ry: number,
  corner: number,
) {
  const short = Math.min(rx, ry);
  switch (shape) {
    case "split":
      return v;
    case "strip":
      return Math.abs(v) - ry;
    case "circle":
    case "ellipse":
      return (Math.sqrt((u / rx) ** 2 + (v / ry) ** 2) - 1) * short;
    case "diamond":
      return (Math.abs(u) / rx + Math.abs(v) / ry - 1) * short;
    case "triangle":
      return Math.max(
        v - ry,
        (Math.abs(u) / rx - v / (2 * ry) - 0.5) * short,
      );
    default: {
      const r = (corner * short) / 100;
      const a = Math.abs(u) - rx + r,
        b = Math.abs(v) - ry + r;
      return (
        Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2) +
        Math.min(Math.max(a, b), 0) -
        r
      );
    }
  }
}

function activeMasks(masks: Mask[], at: number) {
  return masks
    .filter(
      (mask) =>
        mask.enabled &&
        (mask.shape !== "custom" || (mask.points?.length ?? 0) >= 3),
    )
    .map(({ shape, inverted, operation, points, ...mask }) => ({
      shape,
      inverted,
      operation,
      points,
      g: maskAt({ ...mask, shape, inverted, operation }, at),
    }));
}

function prepareMasks(active: ReturnType<typeof activeMasks>) {
  return active.map((item) => {
    const { g, shape } = item;
    const a = (g.rotation * Math.PI) / 180;
    const rx = Math.max(0.005, g.width / 200),
      ry =
        shape === "circle" || shape === "square"
          ? rx
          : Math.max(0.005, g.height / 200);
    const edges = (item.points ?? []).map(([x, y], index, vertices) => {
      const [nextX, nextY] = vertices[(index + 1) % vertices.length];
      const dx = (nextX - x) * rx,
        dy = (nextY - y) * ry;
      return { x: x * rx, y: y * ry, dx, dy, length2: dx * dx + dy * dy };
    });
    return { ...item, cos: Math.cos(a), sin: Math.sin(a), rx, ry, edges };
  });
}

function compositeAlpha(
  prepared: ReturnType<typeof prepareMasks>,
  x: number,
  y: number,
  xs: number,
  ys: number,
) {
  let combined = 1;
  for (let i = 0; i < prepared.length; i++) {
    const { shape, inverted, operation, g, cos, sin, rx, ry, edges } =
      prepared[i];
    const dx = (x - g.x / 100) * xs,
      dy = (y - g.y / 100) * ys;
    const u = dx * cos + dy * sin,
      v = -dx * sin + dy * cos;
    let d;
    if (shape === "custom") {
      let nearest = Infinity;
      let inside = false;
      for (const edge of edges) {
        const x = u - edge.x,
          y = v - edge.y;
        const spansPoint = y < 0 !== y < edge.dy;
        if (spansPoint && x < (edge.dx * y) / edge.dy) inside = !inside;
        const t = edge.length2
          ? unit((x * edge.dx + y * edge.dy) / edge.length2)
          : 0;
        nearest = Math.min(
          nearest,
          (x - t * edge.dx) ** 2 + (y - t * edge.dy) ** 2,
        );
      }
      d = (inside ? -1 : 1) * Math.sqrt(nearest);
    } else d = distance(shape, u, v, rx, ry, g.rounding);
    d -= g.expansion / 100;
    const inside =
      g.feather > 0 ? unit(0.5 - d / (g.feather / 100)) : d <= 0 ? 1 : 0;
    const alpha = ((inverted ? 1 - inside : inside) * g.opacity) / 100;
    if (i === 0) combined = operation === "subtract" ? 1 - alpha : alpha;
    else if (operation === "add") combined = Math.max(combined, alpha);
    else if (operation === "subtract") combined *= 1 - alpha;
    else combined = Math.min(combined, alpha);
  }
  return combined;
}

export function maskAlphaAt(
  masks: Mask[],
  at: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const short = Math.min(width, height);
  return compositeAlpha(
    prepareMasks(activeMasks(masks, at)),
    x,
    y,
    width / short,
    height / short,
  );
}

const cache = new Map<string, string>();

export function applyMaskPixels(context: CanvasRenderingContext2D, masks: Mask[], at: number) {
  const active = prepareMasks(activeMasks(masks, at));
  if (!active.length) return;
  const { width, height } = context.canvas;
  const short = Math.min(width, height);
  const image = context.getImageData(0, 0, width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    image.data[(y * width + x) * 4 + 3] *= compositeAlpha(active, (x + .5) / width, (y + .5) / height, width / short, height / short);
  }
  context.putImageData(image, 0, 0);
}

export function previewMatte(
  masks: Mask[],
  at: number,
  width: number,
  height: number,
  quality: number,
) {
  const active = activeMasks(masks, at);
  if (!active.length) return;
  const key = JSON.stringify([width, height, quality, active]);
  const prior = cache.get(key);
  if (prior) return prior;
  const short = Math.min(width, height),
    long = Math.max(width, height);
  const w = Math.max(1, Math.round((width * quality) / long));
  const h = Math.max(1, Math.round((height * quality) / long));
  const prepared = prepareMasks(active);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const alpha = compositeAlpha(
        prepared,
        (x + 0.5) / w,
        (y + 0.5) / h,
        width / short,
        height / short,
      );
      image.data[(y * w + x) * 4 + 3] = Math.round(alpha * 255);
    }
  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  cache.set(key, url);
  if (cache.size > 48) cache.delete(cache.keys().next().value!);
  return url;
}
