import { Check, CloudOff, Download, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Preset, PresetKind, PresetLibrary } from "./preset-downloads";
import presetCuts from "./preset-cuts.json";
import { Select } from "./select";

export const transitionNames: Record<string, string> = {
  dissolve: "Cross Dissolve", wipe: "Wipe Right", "wipe-left": "Wipe Left",
  "wipe-down": "Wipe Down", "wipe-up": "Wipe Up", diagonal: "Diagonal Wipe",
  iris: "Iris Open", box: "Box Wipe", barn: "Center Wipe",
  ...Object.fromEntries(Object.entries(presetCuts).map(([id, cut]) => [id, cut.name])),
};

export function PresetPreview({ preview, load }: {
  preview: ReturnType<PresetLibrary["preview"]>;
  load?: PresetLibrary["loadPreview"];
}) {
  const placeholder = useRef<HTMLSpanElement>(null);
  const { kind, shard, revision } = preview ?? {};
  const file = preview?.atlas.file;
  const loaded = !!preview?.url;
  useEffect(() => {
    const element = placeholder.current;
    if (!element || loaded || !kind || !shard || !file || !load) return;
    const observer = new IntersectionObserver((items) => {
      if (!items.some((item) => item.isIntersecting)) return;
      observer.disconnect();
      void load(kind, shard, file);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [kind, shard, file, loaded, revision, load]);
  if (!preview?.url) return <span className="catalog-preview" ref={placeholder} />;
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
  const results = useRef<HTMLDivElement>(null);
  const entries = useMemo(() => library.catalog?.entries.filter((entry) => entry.kind === kind && !!entry.package) ?? [],
    [library.catalog, kind]);
  const categories = useMemo(() => [...new Set(entries.map((entry) => entry.category))], [entries]);
  const categoryFilter = categories.includes(category) ? category : "";
  const search = query.trim().toLowerCase();
  const available = useMemo(() => entries.filter((entry) =>
    (!categoryFilter || entry.category === categoryFilter) &&
    `${entry.id} ${entry.name} ${entry.category} ${entry.id.startsWith("ta") ? `t${entry.id.slice(2)}` : ""}`.toLowerCase().includes(search),
  ), [entries, categoryFilter, search]);
  const showOriginal = kind === "filter" && !search && !categoryFilter;

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [categoryFilter, search]);

  return (
    <div className="catalog-library">
      <div className="catalog-toolbar">
        {categories.length > 1 && (
          <Select aria-label="Preset category" value={categoryFilter} onChange={setCategory} menuMinWidth={205}>
            <option value="">All categories</option>
            {categories.map((label) => <option key={label}>{label}</option>)}
          </Select>
        )}
        <button className="catalog-refresh" title="Refresh library" aria-label="Refresh library"
          disabled={library.status === "loading"} onClick={() => void library.refresh()}>
          <RefreshCw size={13} className={library.status === "loading" ? "spin" : ""} />
        </button>
      </div>
      {library.catalog && (
        <p className="catalog-count" role="status">
          {available.length} {available.length === 1 ? "preset" : "presets"}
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
                  aria-disabled={status === "loading" || status === "unavailable"}
                  title={entry.description ?? label}
                  onPointerDown={(event) => { if (status === "ready") pointer(event, entry); }}
                  onMouseEnter={() => { if (kind === "filter" && status === "ready") sample(entry.id); }}
                  onMouseLeave={() => sample()}
                  onClick={() => { if (status === "ready" || status === "download") choose(entry); }}>
                  <PresetPreview preview={library.preview(entry)} load={library.loadPreview} />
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
        {library.catalog && !available.length && !showOriginal && (
          <p className="catalog-message">No matching presets.</p>
        )}
      </div>
    </div>
  );
}
