import type { KeyChannel, Pose } from "./model";

export type TransformExpression =
  | { kind: "wiggle" | "loop"; frequency: number; amplitude: number }
  | { kind: "link"; channel: KeyChannel; factor: number; offset: number };
const channels = ["x", "y", "scale", "rotation", "opacity"] as const;

export function parseTransformExpression(text: string): TransformExpression | undefined {
  if (!text.trim()) return;
  const match = /^\s*(wiggle|loop|link)\s*\(([^()]*)\)\s*$/.exec(text);
  if (!match) throw new Error("Use wiggle(frequency, amplitude), loop(seconds, amplitude) or link(channel, factor, offset).");
  const [, kind, args] = match;
  const parts = args.split(",").map((field) => field.trim());
  const number = (field: string | undefined, low: number, high: number) => {
    const value = field && /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(field) ? Number(field) : NaN;
    if (!Number.isFinite(value) || value < low || value > high) throw new Error(`Enter a number between ${low} and ${high}.`);
    return value;
  };
  if (kind === "link" && parts.length === 3 && channels.includes(parts[0] as KeyChannel)) {
    return { kind, channel: parts[0] as KeyChannel, factor: number(parts[1], -10, 10), offset: number(parts[2], -720, 720) };
  }
  if ((kind === "wiggle" || kind === "loop") && parts.length === 2) {
    return { kind, frequency: number(parts[0], 0.05, kind === "loop" ? 120 : 15), amplitude: number(parts[1], -360, 360) };
  }
  throw new Error("Check the argument count and use x, y, scale, rotation or opacity as the linked channel.");
}

export function applyTransformExpression(expression: TransformExpression, base: Pose, channel: KeyChannel, time: number) {
  const tau = 2 * Math.PI;
  if (expression.kind === "link") return base[expression.channel] * expression.factor + expression.offset;
  const phase = time * tau * (expression.kind === "loop" ? 1 / expression.frequency : expression.frequency);
  const wave = expression.kind === "wiggle" ? (Math.sin(phase) + 0.35 * Math.sin(phase * 1.73)) / 1.35 : Math.sin(phase);
  return base[channel] + expression.amplitude * wave;
}

export function expressionLabel(expression?: TransformExpression) {
  if (!expression) return "";
  return expression.kind === "link" ? `link(${expression.channel}, ${expression.factor}, ${expression.offset})`
    : `${expression.kind}(${expression.frequency}, ${expression.amplitude})`;
}
