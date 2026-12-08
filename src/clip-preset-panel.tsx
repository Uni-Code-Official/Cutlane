import { useState } from "react";
import { captureClipPreset, clipPresetLimit, macroChoices, macroParameters, parseClipPreset, type ClipPreset, type Macro, type StyleKind } from "./clip-presets";
import type { Clip } from "./model";
import { Select } from "./select";

function download(preset: ClipPreset) {
  const data = new Blob([JSON.stringify(preset, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${preset.name.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "Cutlane"}.clip-preset.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ClipPresetPanel({ source, presets, update, apply, canApply }: {
  source?: { clip: Clip; kind: StyleKind };
  presets: ClipPreset[];
  update: (items: ClipPreset[]) => void;
  apply: (preset: ClipPreset, overrides: Partial<Record<Macro, number>>) => void;
  canApply: (kind: StyleKind) => boolean;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [name, setName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [tags, setTags] = useState("");
  const [macros, setMacros] = useState<Macro[]>([]);
  const [overrides, setOverrides] = useState<Partial<Record<Macro, number>>>({});
  const [notice, setNotice] = useState("");
  const categories = [...new Set(presets.map((item) => item.category))].sort((a, b) => a.localeCompare(b));
  const visible = presets.filter((item) => (!favoritesOnly || item.favorite) && (!category || item.category === category) &&
    `${item.name} ${item.category} ${item.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase().trim()));
  const preset = visible.find((item) => item.id === selectedId) ?? visible[0];
  function select(item: ClipPreset) {
    setSelectedId(item.id);
    setCategory("");
    setQuery("");
    setFavoritesOnly(false);
    setOverrides({});
  }
  function save() {
    if (!source) return;
    try {
      const item = captureClipPreset(source.clip, source.kind, name, newCategory, tags.split(",").map((tag) => tag.trim()).filter(Boolean), macros);
      if (new Blob([JSON.stringify(item)]).size > clipPresetLimit) throw new Error("Save a clip preset under 4 MB.");
      update([...presets, item]);
      select(item);
      setName("");
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
  }
  function changeFavorite(item: ClipPreset) {
    try {
      update(presets.map((entry) => entry.id === item.id ? { ...entry, favorite: !entry.favorite } : entry));
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
  }
  return <div className="editor-form">
    <label className="field"><span>Search names, categories or tags</span>
      <input value={query} onChange={(event) => { setOverrides({}); setQuery(event.target.value); }} />
    </label>
    <label className="field"><span>Category</span>
      <Select value={category} aria-label="Clip preset category" onChange={(value) => { setCategory(value); setOverrides({}); }}>
        <option value="">All categories</option>
        {categories.map((item) => <option key={item}>{item}</option>)}
      </Select>
    </label>
    <label className="field-check"><input type="checkbox" checked={favoritesOnly}
      onChange={(event) => { setFavoritesOnly(event.target.checked); setOverrides({}); }} /> Favorites only</label>
    {preset && <>
      <Select aria-label="Saved clip preset" value={preset.id} onChange={(value) => { setSelectedId(value); setOverrides({}); }}>
        {visible.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.kind}</option>)}
      </Select>
      {preset.macros.map((macro) => {
        const { label, min, max } = macroParameters[macro];
        const initial = macro === "strength" ? preset.style.motions?.[0]?.strength ?? 100 : preset.style[macro] ?? 0;
        const value = overrides[macro] ?? initial;
        return <label key={macro} className="field"><span>{label} · {Math.round(value)}</span>
          <input type="range" aria-label={label} min={min} max={max} value={value}
            onChange={(event) => setOverrides({ ...overrides, [macro]: Number(event.target.value) })} />
        </label>;
      })}
      <button className="primary wide" disabled={!canApply(preset.kind)} onClick={() => apply(preset, overrides)}>Apply to selected clips</button>
      <div className="job-actions">
        <button type="button" onClick={() => changeFavorite(preset)}>{preset.favorite ? "Remove favorite" : "Favorite preset"}</button>
        <button type="button" onClick={() => download(preset)}>Download preset</button>
        <button type="button" onClick={() => {
          try { update(presets.filter((item) => item.id !== preset.id)); setOverrides({}); }
          catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
        }}>Remove preset</button>
      </div>
    </>}
    <label className="field"><span>Import clip preset</span>
      <input type="file" accept=".json,application/json" onChange={async (event) => {
        const file = event.target.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;
        try {
          if (file.size > clipPresetLimit) throw new Error("Choose a clip preset under 4 MB.");
          const item = { ...parseClipPreset(JSON.parse(await file.text())), id: crypto.randomUUID() };
          update([...presets, item]);
          select(item);
          setNotice("");
        } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
      }} />
    </label>
    {source && <details className="export-options" open={!presets.length}>
      <summary>Save selected clip’s style</summary>
      <div className="editor-form">
        <label className="field"><span>Preset name</span><input maxLength={70} value={name} placeholder={source.clip.label}
          onChange={(event) => setName(event.target.value)} /></label>
        <label className="field"><span>Preset category</span><input maxLength={40} value={newCategory}
          onChange={(event) => setNewCategory(event.target.value)} /></label>
        <label className="field"><span>Tags (comma separated)</span><input maxLength={370} value={tags}
          onChange={(event) => setTags(event.target.value)} /></label>
        {macroChoices(source.kind, source.clip).map((macro) => <label className="field-check" key={macro}>
          <input type="checkbox" checked={macros.includes(macro)} onChange={(event) => setMacros(event.target.checked
            ? [...macros, macro] : macros.filter((item) => item !== macro))} /> {macroParameters[macro].label} slider
        </label>)}
        <button type="button" disabled={!name.trim()} onClick={save}>Save clip preset</button>
      </div>
    </details>}
    {notice && <p role="alert" className="error">{notice}</p>}
  </div>;
}
