import { useRef, useState } from "react";

export type PresetKind = "text" | "transition" | "animation" | "effect" | "filter";
export type Recipe = {
  duration: number;
  operation?: string;
  size?: number;
  y?: number;
  color?: string;
  motion?: "scale" | "slide";
  enter?: boolean;
  exit?: boolean;
  style?: "fade" | "zoom";
};
type RecipeCache = Record<string, Recipe>;
const cacheKey = "cutlane.preset-recipes.v1";
const catalogUrl = "https://raw.githubusercontent.com/motionedits246-max/Cutlane/main/preset-packs/v1/catalog.json";

function validRecipe(kind: PresetKind, id: string, item: unknown): item is Recipe {
  if (!item || typeof item !== "object") return false;
  const recipe = item as Recipe;
  if (!Number.isFinite(recipe.duration) || recipe.duration < 0.05 || recipe.duration > 30) return false;
  if (kind === "text")
    return Number.isFinite(recipe.size) && recipe.size! >= 1 && recipe.size! <= 30
      && Number.isFinite(recipe.y) && Math.abs(recipe.y!) <= 100
      && /^#[0-9a-f]{6}$/i.test(recipe.color ?? "")
      && (recipe.motion == null || recipe.motion === "scale" || recipe.motion === "slide");
  if (kind === "animation")
    return (recipe.style === "fade" || recipe.style === "zoom")
      && typeof recipe.enter === "boolean" && typeof recipe.exit === "boolean"
      && (recipe.enter || recipe.exit);
  return recipe.operation === id;
}

export function usePresetDownloads() {
  const [ready, setReady] = useState<RecipeCache>(() => {
    try {
      return JSON.parse(localStorage.getItem(cacheKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const [pending, setPending] = useState<string[]>([]);
  const requests = useRef(new Set<string>());
  // A session reuses the manifest, while only recipes the user chooses go to disk.
  const manifest = useRef<Promise<Record<string, unknown>> | null>(null);

  function recipe(kind: PresetKind, id: string) {
    const value = ready[`${kind}/${id}`];
    return validRecipe(kind, id, value) ? value : undefined;
  }
  async function download(kind: PresetKind, id: string) {
    const name = `${kind}/${id}`;
    if (requests.current.has(name)) return;
    requests.current.add(name);
    setPending((items) => [...items, name]);
    try {
      manifest.current ??= fetch(catalogUrl, { signal: AbortSignal.timeout(15_000) })
        .then((response) => {
          if (!response.ok) throw new Error(`Preset catalog returned HTTP ${response.status}.`);
          return response.json() as Promise<Record<string, unknown>>;
        }).catch((error) => {
          manifest.current = null;
          throw error;
        });
      const value = (await manifest.current)[name];
      if (!validRecipe(kind, id, value))
        throw new Error("This preset is unavailable. Try refreshing Cutlane.");
      setReady((old) => {
        const updated = { ...old, [name]: value };
        try {
          localStorage.setItem(cacheKey, JSON.stringify(updated));
        } catch {
          // The recipe can still be used during this session.
        }
        return updated;
      });
    } finally {
      requests.current.delete(name);
      setPending((items) => items.filter((key) => key !== name));
    }
  }
  function state(kind: PresetKind, id: string) {
    return recipe(kind, id) ? "ready" : pending.includes(`${kind}/${id}`) ? "loading" : "download";
  }
  return { recipe, download, state };
}
