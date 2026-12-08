import type { PresetKind } from "./preset-downloads";

export type PresetReference = { kind: PresetKind; id: string };
export type PresetUse = { count: number; usedAt: number };
export type PresetUsage = Record<string, PresetUse>;
export type PresetTags = Record<string, string[]>;

export const presetKey = ({ kind, id }: PresetReference) => `${kind}/${id}`;

export function loadPresetTags(): PresetTags {
  try {
    const saved = JSON.parse(localStorage.getItem("cutlane.preset-tags") ?? "{}");
    return Object.fromEntries(Object.entries(saved).filter(([, value]) => Array.isArray(value))
      .map(([key, value]) => [key, (value as unknown[]).filter((tag): tag is string => typeof tag === "string").slice(0, 12)]));
  } catch { return {}; }
}

export function loadFavorites(): PresetReference[] {
  try {
    const value = JSON.parse(localStorage.getItem("cutlane.preset-favorites") ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is PresetReference =>
      item && typeof item.id === "string" && ["text", "animation", "effect", "filter", "transition"].includes(item.kind)).slice(0, 10);
  } catch { return []; }
}

export function loadPresetUsage(): PresetUsage {
  try {
    const value = JSON.parse(localStorage.getItem("cutlane.preset-usage") ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, item]: [string, unknown]) => {
      const saved = item as PresetUse | undefined;
      return saved && Number.isFinite(saved.count) && Number.isFinite(saved.usedAt);
    })) as PresetUsage;
  } catch { return {}; }
}

export function recordPresetUse(usage: PresetUsage, preset: PresetReference, at = Date.now()) {
  const key = presetKey(preset);
  return { ...usage, [key]: { count: (usage[key]?.count ?? 0) + 1, usedAt: at } };
}
