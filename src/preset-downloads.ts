import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import presetCuts from "./preset-cuts.json";
import presetEffects from "./preset-effects.json";
import { desktop } from "./desktop";
import { effects, looks, type Key } from "./model";
import { validTextKeys, validTextVisual, type TextVisual } from "./preset-text";

export const release = "https://github.com/motionedits246-max/Cutlane/releases/download/presets-v3/";
export type PresetKind = "text" | "transition" | "animation" | "effect" | "filter";
const kinds: PresetKind[] = ["text", "transition", "animation", "effect", "filter"];
export const cuts = ["dissolve", "wipe", "wipe-left", "wipe-down", "wipe-up", "diagonal", "iris", "box", "barn"] as const;
export type CutKind = (typeof cuts)[number] | keyof typeof presetCuts;
export type Recipe = {
  duration: number;
  operation?: string;
  size?: number;
  x?: number;
  y?: number;
  color?: string;
  sample?: string;
  visual?: TextVisual;
  keys?: Key[];
  outline?: boolean;
  box?: boolean;
  motion?: "scale" | "slide" | "rise" | "drop" | "crawl" | "roll";
  enter?: boolean;
  exit?: boolean;
  style?: "fade" | "zoom";
};
export type Preset = {
  id: string;
  kind: PresetKind;
  name: string;
  category: string;
  description?: string;
  package?: string;
  tile?: number;
};
type Atlas = { file: string; columns: number; rows: number; frames: number };
export type Catalog = { version: 2; entries: Preset[]; atlases: Partial<Record<PresetKind, Atlas>> };
export type PresetStatus = "ready" | "loading" | "download" | "unavailable";

const catalogKey = "cutlane.catalog.v3";
const recipesKey = "cutlane.recipes.v2";
const safeFile = /^(?:catalog\.json|recipe-[0-9a-f]{64}\.json|atlas-[0-9a-f]{64}\.webp)$/;
const safeEntryId = /^[a-z0-9][a-z0-9-]{0,37}$/;
const bounded = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const shortText = (value: unknown, max: number): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= max;

function load<T>(key: string): T | undefined {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined; }
  catch { return undefined; }
}

function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Retain the in-memory copy if the storage quota was reached. */ }
}

async function bytes(file: string) {
  if (!safeFile.test(file)) throw new Error("Invalid preset asset name.");
  const limit = file === "catalog.json" ? 1_500_000 : file.startsWith("atlas-") ? 4_000_000 : 8_192;
  let data: ArrayBuffer;
  if (desktop) {
    data = await invoke<ArrayBuffer>("preset_asset", { file });
  } else {
    const response = await fetch(release + file, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}.`);
    data = await response.arrayBuffer();
  }
  if (!(data instanceof ArrayBuffer) || data.byteLength === 0 || data.byteLength > limit)
    throw new Error("Unexpected preset asset size.");
  const digest = file.match(/[0-9a-f]{64}/)?.[0];
  if (digest) {
    const actual = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
      (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (digest !== actual) throw new Error("The preset asset did not pass its integrity check.");
  }
  return data;
}

function parseCatalog(value: unknown): Catalog {
  const catalog = value as Catalog | undefined;
  if (catalog?.version !== 2 || !Array.isArray(catalog.entries) || !catalog.atlases ||
      !catalog.entries.length || catalog.entries.length > 5_000)
    throw new Error("The GitHub preset catalog has an unsupported format.");
  for (const kind of kinds) {
    const atlas = catalog.atlases[kind];
    if (atlas && (!/^atlas-[0-9a-f]{64}\.webp$/.test(atlas.file) ||
        !Number.isInteger(atlas.columns) || !bounded(atlas.columns, 1, 12) ||
        !Number.isInteger(atlas.rows) || !bounded(atlas.rows, 1, 50) ||
        !Number.isInteger(atlas.frames) || !bounded(atlas.frames, 1, 4)))
      throw new Error("The preview atlas is invalid.");
  }
  const entries = new Set<string>();
  for (const entry of catalog.entries) {
    if (!entry || !kinds.includes(entry.kind) || !safeEntryId.test(entry.id) ||
        !shortText(entry.name, 120) || !shortText(entry.category, 120) ||
        (entry.description !== undefined && !shortText(entry.description, 800)) ||
        entries.has(`${entry.kind}/${entry.id}`))
      throw new Error("The preset catalog contains an invalid entry.");
    entries.add(`${entry.kind}/${entry.id}`);
    if (entry.package !== undefined) {
      const atlas = catalog.atlases[entry.kind];
      if (!/^recipe-[0-9a-f]{64}\.json$/.test(entry.package) || !atlas ||
          !Number.isInteger(entry.tile) || !bounded(entry.tile, 0, atlas.rows * atlas.columns - 1))
        throw new Error("The preset catalog contains an invalid download.");
    }
  }
  return catalog;
}

function validRecipe(kind: PresetKind, value: unknown): value is Recipe {
  if (!value || typeof value !== "object") return false;
  const recipe = value as Recipe;
  if (!bounded(recipe.duration, 0.05, 30)) return false;
  if (kind === "text")
    return bounded(recipe.size, 1, 30) && bounded(recipe.y, -100, 100)
      && (recipe.x === undefined || bounded(recipe.x, -100, 100))
      && /^#[0-9a-f]{6}$/i.test(recipe.color ?? "") && shortText(recipe.sample, 200)
      && (recipe.visual === undefined || validTextVisual(recipe.visual))
      && (recipe.keys === undefined || validTextKeys(recipe.keys, recipe.duration))
      && (recipe.outline === undefined || typeof recipe.outline === "boolean")
      && (recipe.box === undefined || typeof recipe.box === "boolean")
      && (recipe.motion === undefined || ["scale", "slide", "rise", "drop", "crawl", "roll"].includes(recipe.motion));
  if (kind === "animation")
    return (recipe.style === "fade" || recipe.style === "zoom")
      && typeof recipe.enter === "boolean" && typeof recipe.exit === "boolean"
      && (recipe.enter || recipe.exit);
  if (kind === "transition")
    return recipe.operation === "remove" || cuts.some((kind) => kind === recipe.operation)
      || (typeof recipe.operation === "string" && Object.hasOwn(presetCuts, recipe.operation));
  if (kind === "effect" && typeof recipe.operation === "string" && Object.hasOwn(presetEffects, recipe.operation)) return true;
  return (kind === "effect" ? effects : looks).some((item) => item.id === recipe.operation);
}

async function atlasBlob(file: string) {
  let cache: Cache | undefined;
  try { cache = await caches.open("cutlane-previews-v2"); } catch { /* Cache is optional. */ }
  const request = new Request(release + file);
  const cached = await cache?.match(request).catch(() => undefined)
    ?? await cache?.match(release.replace("presets-v3/", "presets-v2/") + file).catch(() => undefined);
  if (cached) return cached.blob();
  const blob = new Blob([await bytes(file)], { type: "image/webp" });
  void cache?.put(request, new Response(blob)).catch(() => {});
  return blob;
}

export function usePresetDownloads() {
  const [catalog, setCatalog] = useState<Catalog | undefined>(() => {
    try { return parseCatalog(load(catalogKey) ?? load("cutlane.catalog.v2")); } catch { return undefined; }
  });
  const [ready, setReady] = useState<Record<string, Recipe>>(() => load(recipesKey) ?? {});
  const [pending, setPending] = useState<string[]>([]);
  const requests = useRef(new Set<string>());
  const [previews, setPreviews] = useState<Partial<Record<PresetKind, string>>>({});
  const [status, setStatus] = useState<"loading" | "live" | "offline">("loading");
  const [previewErrors, setPreviewErrors] = useState<PresetKind[]>([]);
  const catalogRequest = useRef(0);

  async function refresh() {
    const request = ++catalogRequest.current;
    setStatus("loading");
    setPreviewErrors([]);
    try {
      const live = parseCatalog(JSON.parse(new TextDecoder().decode(await bytes("catalog.json"))));
      if (request !== catalogRequest.current) return;
      save(catalogKey, live);
      setCatalog(live);
      setStatus("live");
    } catch {
      if (request === catalogRequest.current) setStatus("offline");
    }
  }
  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    if (!catalog) return;
    let current = true;
    const urls: string[] = [];
    setPreviews({});
    // Keep concurrency low on Windows while the editor initializes.
    void (async () => {
      for (const kind of kinds) {
        if (!current) break;
        const atlas = catalog.atlases[kind];
        if (!atlas) continue;
        try {
          const blob = await atlasBlob(atlas.file);
          if (!current) break;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          setPreviews((old) => ({ ...old, [kind]: url }));
        } catch {
          if (current) setPreviewErrors((old) => [...old, kind]);
        }
      }
    })();
    return () => {
      current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [catalog]);

  function find(kind: PresetKind, id: string) {
    return catalog?.entries.find((entry) => entry.kind === kind && entry.id === id);
  }
  function recipe(kind: PresetKind, id: string) {
    const file = find(kind, id)?.package;
    if (!file) return undefined;
    const value = ready[file];
    return validRecipe(kind, value) ? value : undefined;
  }
  async function download(kind: PresetKind, id: string) {
    const file = find(kind, id)?.package;
    if (!file) throw new Error("This preset has no released recipe yet.");
    if (requests.current.has(file)) return;
    requests.current.add(file);
    setPending((items) => [...items, file]);
    try {
      const value: unknown = JSON.parse(new TextDecoder().decode(await bytes(file)));
      if (!validRecipe(kind, value)) throw new Error("This recipe requires a different Cutlane version.");
      setReady((old) => {
        const update = { ...old, [file]: value };
        save(recipesKey, update);
        return update;
      });
    } finally {
      requests.current.delete(file);
      setPending((items) => items.filter((item) => item !== file));
    }
  }
  function state(kind: PresetKind, id: string): PresetStatus {
    const file = find(kind, id)?.package;
    return !file ? "unavailable" : recipe(kind, id) ? "ready" : pending.includes(file) ? "loading" : "download";
  }
  function preview(entry: Preset) {
    const atlas = catalog?.atlases[entry.kind];
    const url = previews[entry.kind];
    if (!atlas || !url || entry.tile === undefined) return undefined;
    return { atlas, url, tile: entry.tile };
  }
  return { catalog, status, previewErrors, preview, refresh, find, recipe, download, state };
}
export type PresetLibrary = ReturnType<typeof usePresetDownloads>;
