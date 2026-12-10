import { opacityAt, poseAt, type Clip } from "./model";
import type { CanvasContext } from "./title-canvas";

const namespace = "http://www.w3.org/2000/svg";
const elements = new Set("svg g defs rect circle ellipse line path polygon polyline linearGradient radialGradient stop clipPath mask use symbol".split(" "));
const attributes = new Set(("id viewBox width height preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry fx fy fr d points transform " +
  "fill fill-rule fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray " +
  "stroke-dashoffset opacity display visibility clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits offset " +
  "stop-color stop-opacity gradientTransform gradientUnits spreadMethod href").split(" "));
const reference = /^#[\w.-]+$/;
const localPaint = /^url\(\s*#[\w.-]+\s*\)$/i;
type Outline = { points: DOMPoint[]; color: string; length: number };
type Artwork = { image: HTMLImageElement; outlines: Outline[] };

export function sanitizeArtwork(source: string) {
  if (!source || source.length > 450_000 || /<!doctype|<!entity/i.test(source)) throw new Error("Choose a static SVG under 450 KB without an entity declaration.");
  const xml = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = xml.documentElement;
  if (root.localName !== "svg" || root.namespaceURI !== namespace || xml.querySelector("parsererror")) {
    throw new Error("The selected file is not valid SVG artwork.");
  }
  const output = document.implementation.createDocument(namespace, "svg");
  let count = 0;
  function copy(node: Element, target: Element, depth: number) {
    if (++count > 2500 || depth > 48) throw new Error("The SVG artwork exceeds the shape or nesting limit.");
    for (const attribute of node.attributes) {
      const name = attribute.localName;
      const value = attribute.value.trim();
      if (!attributes.has(name) || (name === "href" && !reference.test(value)) || (/url\s*\(/i.test(value) && !localPaint.test(value))) continue;
      target.setAttribute(name, value);
    }
    for (const child of node.children) {
      if (child.namespaceURI !== namespace || !elements.has(child.localName)) continue;
      const shape = output.createElementNS(namespace, child.localName);
      copy(child, shape, depth + 1);
      target.appendChild(shape);
    }
  }
  copy(root, output.documentElement, 0);
  const view = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const dimension = (key: string) => {
    const value = root.getAttribute(key)?.trim();
    return value && /^\d+(?:\.\d+)?(?:px)?$/i.test(value) ? Number.parseFloat(value) : NaN;
  };
  const width = view?.length === 4 ? view[2] : dimension("width");
  const height = view?.length === 4 ? view[3] : dimension("height");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width / height > 100 || height / width > 100) {
    throw new Error("Set a valid viewBox or pixel dimensions in the SVG.");
  }
  const scale = 2048 / Math.max(width, height);
  output.documentElement.setAttribute("width", String(Math.round(width * scale)));
  output.documentElement.setAttribute("height", String(Math.round(height * scale)));
  output.documentElement.setAttribute("viewBox", view?.length === 4 && view.every(Number.isFinite) ? view.join(" ") : `0 0 ${width} ${height}`);
  return new XMLSerializer().serializeToString(output);
}

function outlineArtwork(source: string) {
  const root = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
  const [x, y, w, h] = root.getAttribute("viewBox")!.split(" ").map(Number);
  const outlines: Outline[] = [];
  const geometryOnly = new Set("x y x1 x2 y1 y2 cx cy r rx ry width height points d".split(" "));
  const surface = document.createElementNS(namespace, "svg");
  surface.setAttribute("width", "1");
  surface.setAttribute("height", "1");
  surface.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  surface.setAttribute("aria-hidden", "true");
  Object.assign(surface.style, { position: "fixed", left: "-10000px", pointerEvents: "none", opacity: "0" });
  document.body.append(surface);
  try {
  for (const shape of Array.from(root.querySelectorAll<SVGGeometryElement>("path,rect,ellipse,circle,line,polygon,polyline")).slice(0, 128)) {
    if (shape.closest("defs,clipPath,mask,symbol")) continue;
    const geometry = document.createElementNS(namespace, shape.localName) as SVGGeometryElement;
    for (const attr of shape.attributes) if (geometryOnly.has(attr.name)) geometry.setAttribute(attr.name, attr.value);
    surface.replaceChildren(geometry);
    try {
      const length = geometry.getTotalLength();
      if (!(length > 0) || !Number.isFinite(length)) continue;
      let matrix = new DOMMatrix();
      for (let node: Element | null = shape; node && node !== root; node = node.parentElement) {
        if (node instanceof SVGGraphicsElement) {
          const transform = node.transform.baseVal.consolidate()?.matrix;
          if (transform) matrix = DOMMatrix.fromMatrix(transform).multiply(matrix);
        }
      }
      const style = shape.getAttribute("stroke") ?? shape.getAttribute("fill") ?? "black";
      const color = /^#[\da-f]{3,8}$/i.test(style) || /^[a-z]+$/i.test(style) && style !== "none" ? style : "#eeeeee";
      const steps = Math.max(4, Math.min(160, Math.ceil(150 * length / Math.max(w, h))));
      const points = Array.from({ length: steps + 1 }, (_, i) => {
        const sample = geometry.getPointAtLength(length * i / steps);
        const point = matrix.transformPoint({ x: sample.x, y: sample.y });
        return new DOMPoint((point.x - x) / w - .5, (point.y - y) / h - .5);
      });
      outlines.push({ points, color, length });
    } catch { /* A degenerate path leaves the finished artwork visible. */ }
  }
  } finally { surface.remove(); }
  return outlines;
}

export async function loadArtwork(source: string, trace = false): Promise<Artwork> {
  const safe = sanitizeArtwork(source);
  const url = URL.createObjectURL(new Blob([safe], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, outlines: trace ? outlineArtwork(safe) : [] };
  } finally { URL.revokeObjectURL(url); }
}

export function paintArtwork(ctx: CanvasContext, { image, outlines }: Artwork, clip: Clip, at: number) {
  const { width, height } = ctx.canvas;
  const ratio = Math.min(width / image.naturalWidth, height / image.naturalHeight) * .68;
  const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
  const pose = poseAt(clip, at);
  ctx.save();
  ctx.translate(width * (.5 + pose.x / 100), height * (.5 + pose.y / 100));
  ctx.rotate(pose.rotation * Math.PI / 180);
  ctx.scale(pose.scale / 100, pose.scale / 100);
  ctx.globalAlpha = opacityAt(clip, at);
  const seconds = clip.textVisual?.svgDraw ?? 0;
  if (seconds > 0 && at < seconds && outlines.length) {
    const progress = Math.max(0, at / seconds);
    const fill = Math.max(0, (progress - .85) / .15);
    let length = outlines.reduce((sum, path) => sum + path.length, 0) * Math.min(1, progress / .85);
    const alpha = ctx.globalAlpha;
    ctx.lineWidth = Math.max(1, Math.min(w, h) * .007);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = alpha * (1 - fill);
    for (const path of outlines) {
      if (length <= 0) break;
      const end = Math.min(1, length / path.length) * (path.points.length - 1);
      ctx.strokeStyle = path.color;
      ctx.beginPath();
      ctx.moveTo(path.points[0].x * w, path.points[0].y * h);
      for (let i = 1; i <= Math.ceil(end); i++) {
        const from = path.points[i - 1], to = path.points[i], t = Math.min(1, end - i + 1);
        ctx.lineTo((from.x + (to.x - from.x) * t) * w, (from.y + (to.y - from.y) * t) * h);
      }
      ctx.stroke();
      length -= path.length;
    }
    ctx.globalAlpha = alpha * fill;
  }
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
}
