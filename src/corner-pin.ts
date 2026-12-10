export type Corner = [number, number];
export type Quad = [Corner, Corner, Corner, Corner];
export type CornerKey = { at: number; corners: Quad };
export const fullFrame: Quad = [[0, 0], [1, 0], [0, 1], [1, 1]];

export function validQuad(corners: Quad) {
  if (!corners.every((point) => point.every((value) => Number.isFinite(value) && value >= -.5 && value <= 1.5))) return false;
  const ordered = [corners[0], corners[1], corners[3], corners[2]];
  return ordered.every(([x, y], i) => {
    const [bx, by] = ordered[(i + 1) % 4], [cx, cy] = ordered[(i + 2) % 4];
    return (bx - x) * (cy - by) - (by - y) * (cx - bx) > .00005;
  });
}

export function cornerPinAt(keys: CornerKey[], at: number): Quad {
  const after = keys.findIndex((entry) => entry.at > at);
  if (after < 0) return keys.at(-1)?.corners ?? fullFrame;
  const previous = keys[after - 1], next = keys[after];
  if (!previous) return next.corners;
  const phase = (at - previous.at) / (next.at - previous.at);
  return previous.corners.map(([x, y], index) =>
    [x + (next.corners[index][0] - x) * phase, y + (next.corners[index][1] - y) * phase]) as Quad;
}

export function homography([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: Quad) {
  const dx1 = x1 - x3, dx2 = x2 - x3, sx = x0 - x1 - x2 + x3;
  const dy1 = y1 - y3, dy2 = y2 - y3, sy = y0 - y1 - y2 + y3;
  const denominator = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(denominator) < 1e-8) return;
  const g = (sx * dy2 - dx2 * sy) / denominator;
  const h = (dx1 * sy - sx * dy1) / denominator;
  return [x1 - x0 + g * x1, x2 - x0 + h * x2, x0,
    y1 - y0 + g * y1, y2 - y0 + h * y2, y0, g, h, 1];
}

export function warpCornerPin(context: CanvasRenderingContext2D, corners: Quad) {
  const matrix = validQuad(corners) && homography(corners);
  if (!matrix) return;
  const { width, height } = context.canvas;
  const [a, b, c, d, e, f, g, h] = matrix;
  const source = context.getImageData(0, 0, width, height).data;
  const output = context.createImageData(width, height);
  const target = output.data;
  const x0 = Math.max(0, Math.floor(Math.min(...corners.map(([x]) => x)) * width));
  const x1 = Math.min(width, Math.ceil(Math.max(...corners.map(([x]) => x)) * width));
  const y0 = Math.max(0, Math.floor(Math.min(...corners.map(([, y]) => y)) * height));
  const y1 = Math.min(height, Math.ceil(Math.max(...corners.map(([, y]) => y)) * height));
  // The adjugate supplies the inverse up to a projective scale.
  const inverse = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f,
    d * h - e * g, b * g - a * h, a * e - b * d];
  for (let j = y0; j < y1; j++) {
    const y = (j + .5) / height;
    for (let i = x0; i < x1; i++) {
      const x = (i + .5) / width;
      const w = inverse[6] * x + inverse[7] * y + inverse[8];
      const u = (inverse[0] * x + inverse[1] * y + inverse[2]) / w;
      const v = (inverse[3] * x + inverse[4] * y + inverse[5]) / w;
      if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) continue;
      const from = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
      const to = (j * width + i) * 4;
      target[to] = source[from]; target[to + 1] = source[from + 1];
      target[to + 2] = source[from + 2]; target[to + 3] = source[from + 3];
    }
  }
  context.putImageData(output, 0, 0);
}
