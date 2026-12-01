import { Check, CloudOff, Download, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Preset, PresetKind, PresetLibrary } from "./preset-downloads";
import { Select } from "./select";

export const transitionNames: Record<string, string> = {
  dissolve: "Cross Dissolve", wipe: "Wipe Right", "wipe-left": "Wipe Left",
  "wipe-down": "Wipe Down", "wipe-up": "Wipe Up", diagonal: "Diagonal Wipe",
  iris: "Iris Open", box: "Box Wipe", barn: "Center Wipe",
};

export function PresetPreview({ preview }: { preview: ReturnType<PresetLibrary["preview"]> }) {
  if (!preview) return <span className="catalog-preview" />;
  const { atlas, url, tile } = preview;
  const columns = atlas.columns * atlas.frames;
  const percent = (index: number, count: number) => count === 1 ? "0%" : `${index / (count - 1) * 100}%`;
  const from = tile % atlas.columns * atlas.frames;
  return <span className={`catalog-preview${atlas.frames > 1 ? " motion-preview" : ""}`}
    style={{
      backgroundImage: `url("${url}")`,
      backgroundSize: `${columns * 100}% ${atlas.rows * 100}%`,
      "--atlas-start": percent(from, columns),
      "--atlas-still": percent(from + Math.floor(atlas.frames / 2), columns),
      "--atlas-end": percent(from + atlas.frames - 1, columns),
      "--atlas-row": percent(Math.floor(tile / atlas.columns), atlas.rows),
      "--atlas-steps": Math.max(1, atlas.frames - 1),
    } as CSSProperties}
  />;
}

const PlannedPresets = memo(function PlannedPresets({ entries }: { entries: Preset[] }) {
  return (
    <section className="catalog-planned" aria-label="Planned presets">
      <h3>Planned presets</h3>
      <ul>
        {entries.map((entry) => (
          <li key={entry.id} title={entry.description}>
            <span>{entry.name}</span>
            <small>{entry.category}</small>
          </li>
        ))}
      </ul>
    </section>
  );
});

export function Presets({
  kind, query, library, pointer, choose, selected, targeted, resetFilter, sample,
}: {
  kind: PresetKind;
  query: string;
  library: PresetLibrary;
  pointer: (event: PointerEvent<HTMLButtonElement>, entry: Preset) => void;
  choose: (entry: Preset) => void;
  selected?: string;
  targeted: boolean;
  resetFilter: () => void;
  sample: (id?: string) => void;
}) {
  const [category, setCategory] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const entries = useMemo(() => library.catalog?.entries.filter((entry) => entry.kind === kind) ?? [],
    [library.catalog, kind]);
  const categories = useMemo(() => [...new Set(entries.map((entry) => entry.category))], [entries]);
  const categoryFilter = categories.includes(category) ? category : "";
  const search = query.trim().toLowerCase();
  const { available, planned } = useMemo(() => {
    const available: Preset[] = [];
    const planned: Preset[] = [];
    for (const entry of entries) {
      if (categoryFilter && entry.category !== categoryFilter) continue;
      if (!`${entry.id} ${entry.name} ${entry.category}`.toLowerCase().includes(search)) continue;
      if (entry.package) available.push(entry);
      else if (!availableOnly) planned.push(entry);
    }
    return { available, planned };
  }, [entries, categoryFilter, search, availableOnly]);
  const showOriginal = kind === "filter" && !search && !categoryFilter;

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [categoryFilter, search, availableOnly]);

  return (
    <div className="catalog-library">
      <div className="catalog-toolbar">
        {categories.length > 1 && (
          <Select aria-label="Preset category" value={categoryFilter} onChange={setCategory} menuMinWidth={205}>
            <option value="">All categories</option>
            {categories.map((label) => <option key={label}>{label}</option>)}
          </Select>
        )}
        {entries.some((entry) => !entry.package) && (
          <button aria-pressed={availableOnly} onClick={() => setAvailableOnly(!availableOnly)}>
            Available only
          </button>
        )}
        <button className="catalog-refresh" title="Refresh library" aria-label="Refresh library"
          disabled={library.status === "loading"} onClick={() => void library.refresh()}>
          <RefreshCw size={13} className={library.status === "loading" ? "spin" : ""} />
        </button>
      </div>
      {library.catalog && (
        <p className="catalog-count" role="status">
          {available.length} available{!availableOnly && planned.length > 0 && ` · ${planned.length} planned`}
        </p>
      )}
      <div className="catalog-results" ref={results} role="region" aria-label="Preset results">
        {library.status === "offline" && (
          <p className="catalog-message"><CloudOff size={14} />
            {library.catalog ? "Offline · showing the cached library" : "Could not load the GitHub preset library."}
          </p>
        )}
        {!library.catalog && library.status === "loading" && <p className="catalog-message">Loading preset library…</p>}
        {library.previewErrors.includes(kind) && <p className="catalog-message">Some previews are unavailable.</p>}
        {kind === "transition" && available.length > 0 && (
          <p className="preset-hint">{targeted ? "Choose a transition for this cut." : "Drag a downloaded transition onto the + at a cut."}</p>
        )}
        {(available.length > 0 || showOriginal) && (
          <div className="catalog-grid">
            {showOriginal && (
              <button className="catalog-card" onClick={resetFilter}><span className="catalog-name">Original</span></button>
            )}
            {available.map((entry) => {
              const status = library.state(kind, entry.id);
              const isSelected = selected === entry.id;
              const label = status === "download" ? `Download ${entry.name}` : entry.name;
              return (
                <button type="button" className={`catalog-card${isSelected ? " selected" : ""}`}
                  key={entry.id} aria-label={label} aria-pressed={kind === "effect" ? isSelected : undefined}
                  aria-disabled={status === "loading" || status === "planned"}
                  title={entry.description ?? label}
                  onPointerDown={(event) => { if (status === "ready") pointer(event, entry); }}
                  onMouseEnter={() => { if (kind === "filter" && status === "ready") sample(entry.id); }}
                  onMouseLeave={() => sample()}
                  onClick={() => { if (status === "ready" || status === "download") choose(entry); }}>
                  <PresetPreview preview={library.preview(entry)} />
                  {isSelected && <span className="catalog-check"><Check size={12} /></span>}
                  <span className="catalog-name">
                    <span>{entry.name}</span>
                    {status === "loading" ? <LoaderCircle className="spin" size={13} /> :
                      status === "download" ? <Download size={13} /> : !isSelected && <Plus size={13} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {planned.length > 0 && <PlannedPresets entries={planned} />}
        {library.catalog && !available.length && !planned.length && !showOriginal && (
          <p className="catalog-message">{availableOnly ? "No downloadable presets match." : "No matching presets."}</p>
        )}
      </div>
    </div>
  );
}
