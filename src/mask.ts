export const shapes = [
  "Circle",
  "Ellipse",
  "Square",
  "Rectangle",
  "Diamond",
  "Triangle",
  "Split",
  "Strip",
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
export type MaskKey = Geometry & { at: number };
export type Mask = Geometry & {
  id: string;
  shape: Shape;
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

export function maskAt(mask: Mask, at: number): Geometry {
  let before: MaskKey = { ...mask, at: 0 };
  let amount = 0;
  let after = before;
  for (const key of mask.keys) {
    after = key;
    if (key.at > at) {
      amount = interpolate(
        unit((at - before.at) / Math.max(0.00001, key.at - before.at)),
        mask.interpolation,
      );
      break;
    }
    before = key;
  }
  return Object.fromEntries(
    geometryKeys.map((key) => [
      key,
      before[key] + (after[key] - before[key]) * amount,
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
      { ...maskAt(mask, at), ...change, at },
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
  return {
    ...mask,
    ...maskAt(mask, from),
    keys: [
      { ...maskAt(mask, from), at: 0 },
      ...mask.keys
        .filter((key) => key.at > from && key.at < from + length)
        .map((key) => ({ ...key, at: key.at - from })),
      { ...maskAt(mask, from + length), at: length },
    ],
  };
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
      return Math.max(v - ry, (Math.abs(u) / rx - v / (2 * ry) - 0.5) * short);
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

const cache = new Map<string, string>();

export function previewMatte(
  masks: Mask[],
  at: number,
  width: number,
  height: number,
  quality: number,
) {
  const active = masks
    .filter((mask) => mask.enabled)
    .map(({ shape, inverted, operation, ...mask }) => ({
      shape,
      inverted,
      operation,
      g: maskAt({ ...mask, shape, inverted, operation }, at),
    }));
  if (!active.length) return;
  const key = JSON.stringify([width, height, quality, active]);
  const old = cache.get(key);
  if (old) return old;
  const short = Math.min(width, height),
    long = Math.max(width, height);
  const w = Math.max(1, Math.round((width / long) * quality)),
    h = Math.max(1, Math.round((height / long) * quality));
  const prepared = active.map((item) => {
    const { g, shape } = item;
    const a = (g.rotation * Math.PI) / 180;
    const rx = Math.max(0.005, g.width / 200),
      ry =
        shape === "circle" || shape === "square"
          ? rx
          : Math.max(0.005, g.height / 200);
    return { ...item, cos: Math.cos(a), sin: Math.sin(a), rx, ry };
  });
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let combined = 1;
      for (let i = 0; i < prepared.length; i++) {
        const { shape, inverted, operation, g, cos, sin, rx, ry } = prepared[i];
        const dx = (((x + 0.5) / w - g.x / 100) * width) / short,
          dy = (((y + 0.5) / h - g.y / 100) * height) / short;
        const d =
          distance(
            shape,
            dx * cos + dy * sin,
            -dx * sin + dy * cos,
            rx,
            ry,
            g.rounding,
          ) -
          g.expansion / 100;
        const inside =
          g.feather > 0 ? unit(0.5 - d / (g.feather / 100)) : d <= 0 ? 1 : 0;
        const alpha = ((inverted ? 1 - inside : inside) * g.opacity) / 100;
        if (i === 0) combined = operation === "subtract" ? 1 - alpha : alpha;
        else if (operation === "add") combined = Math.max(combined, alpha);
        else if (operation === "subtract") combined *= 1 - alpha;
        else combined = Math.min(combined, alpha);
      }
      image.data[(y * w + x) * 4 + 3] = Math.round(combined * 255);
    }
  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  cache.set(key, url);
  if (cache.size > 48) cache.delete(cache.keys().next().value!);
  return url;
}
