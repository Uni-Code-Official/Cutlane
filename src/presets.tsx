import { Check, CloudOff, Download, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { useMemo, useState, type CSSProperties, type PointerEvent } from "react";
import type { Preset, PresetKind, PresetLibrary } from "./preset-downloads";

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
  const [showPlanned, setShowPlanned] = useState(false);
  const [visible, setVisible] = useState(60);
  const entries = useMemo(() => library.catalog?.entries.filter((entry) => entry.kind === kind) ?? [],
    [library.catalog, kind]);
  const available = useMemo(() => entries.filter((entry) => showPlanned || !!entry.package),
    [entries, showPlanned]);
  const categories = useMemo(() => [...new Set(available.map((item) => item.category))], [available]);
  const categoryFilter = categories.includes(category) ? category : "";
  const search = query.trim().toLowerCase();
  const cards = available.filter((entry) =>
    (!categoryFilter || entry.category === categoryFilter) &&
    `${entry.id} ${entry.name} ${entry.category}`.toLowerCase().includes(search),
  );

  return (
    <div className="catalog-library">
      <div className="catalog-toolbar">
        {categories.length > 1 && (
          <select aria-label="Preset category" value={categoryFilter}
            onChange={(event) => { setCategory(event.target.value); setVisible(60); }}>
            <option value="">All categories</option>
            {categories.map((label) => <option key={label}>{label}</option>)}
          </select>
        )}
        {entries.some((entry) => !entry.package) && (
          <button aria-pressed={showPlanned} onClick={() => { setShowPlanned(!showPlanned); setVisible(60); }}>
            {showPlanned ? "All presets" : "Available only"}
          </button>
        )}
        <button className="catalog-refresh" title="Refresh library" aria-label="Refresh library"
          disabled={library.status === "loading"} onClick={() => void library.refresh()}>
          <RefreshCw size={13} className={library.status === "loading" ? "spin" : ""} />
        </button>
      </div>
      {library.status === "offline" && (
        <p className="catalog-message"><CloudOff size={14} />
          {library.catalog ? "Offline · showing the cached library" : "Could not load the GitHub preset library."}
        </p>
      )}
      {!library.catalog && library.status === "loading" && <p className="catalog-message">Loading preset library…</p>}
      {library.previewErrors.includes(kind) && <p className="catalog-message">Some previews are unavailable.</p>}
      {kind === "transition" && cards.length > 0 && (
        <p className="preset-hint">{targeted ? "Choose a transition for this cut." : "Drag a downloaded transition onto the + at a cut."}</p>
      )}
      <div className="catalog-grid">
        {kind === "filter" && !search && !categoryFilter &&
          <button className="catalog-card" onClick={resetFilter}><span className="catalog-name">Original</span></button>}
        {cards.slice(0, visible).map((entry) => {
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
                {status === "planned" ? <small>Planned</small> :
                  status === "loading" ? <LoaderCircle className="spin" size={13} /> :
                  status === "download" ? <Download size={13} /> : !isSelected && <Plus size={13} />}
              </span>
            </button>
          );
        })}
      </div>
      {library.catalog && !cards.length && search && <p className="catalog-message">No matching presets.</p>}
      {cards.length > visible && (
        <button className="catalog-more" onClick={() => setVisible((count) => count + 60)}>
          Show more · {visible} of {cards.length}
        </button>
      )}
    </div>
  );
}
