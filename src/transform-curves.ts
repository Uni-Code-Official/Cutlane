export type CurveHandles = [number, number];

export function curveProgress(at: number, [outgoing, incoming]: CurveHandles) {
  const remaining = 1 - at;
  return 3 * remaining * remaining * at * outgoing + 3 * remaining * at * at * incoming + at ** 3;
}

// The horizontal handles are at one third and two thirds of the interval.
// Rescale the vertical handles when a trim or split keeps part of a curve.
export function cropCurve(handles: CurveHandles, start: number, end: number): CurveHandles {
  if (start === 0 && end === 1) return handles;
  const [a, b] = handles;
  function slope(t: number) {
    const u = 1 - t;
    return 3 * (u * u * a + 2 * u * t * (b - a) + t * t * (1 - b));
  }
  const delta = curveProgress(end, handles) - curveProgress(start, handles);
  if (delta <= Number.EPSILON) return [1 / 3, 2 / 3];
  const scale = (end - start) / (3 * delta);
  return [Math.max(0, Math.min(1, scale * slope(start))), Math.max(0, Math.min(1, 1 - scale * slope(end)))];
}
