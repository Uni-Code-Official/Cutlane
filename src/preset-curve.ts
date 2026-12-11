export type PresetKey = { at: number; value: number; ease: "linear" | "smooth" | "hold" };
export const maxPresetKeys = 32;

export function validPresetCurve(input: unknown): input is PresetKey[] | undefined {
  return input === undefined || Array.isArray(input) && input.length <= maxPresetKeys &&
    input.every((key, index) => key && typeof key === "object" &&
      Number.isFinite(key.at) && key.at >= 0 && key.at <= 1 &&
      Number.isFinite(key.value) && key.value >= 0 && key.value <= 1 &&
      ["linear", "smooth", "hold"].includes(key.ease) &&
      (index === 0 || input[index - 1].at < key.at));
}

export function presetCurveValue(keys: PresetKey[] | undefined, time: number, length: number) {
  if (!keys?.length || !validPresetCurve(keys)) return 1;
  const progress = Math.min(1, Math.max(0, time / Math.max(length, 0.0001)));
  const next = keys.findIndex((key) => key.at > progress);
  if (next < 0) return keys.at(-1)!.value;
  if (next === 0) return keys[0].value;
  const left = keys[next - 1], right = keys[next];
  if (left.ease === "hold") return left.value;
  const portion = (progress - left.at) / (right.at - left.at);
  const eased = left.ease === "smooth" ? portion * portion * (3 - 2 * portion) : portion;
  return left.value + (right.value - left.value) * eased;
}
