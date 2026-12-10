import { useState } from "react";
import { Select } from "./select";

const labels = { library: "Media and presets", viewer: "Preview", inspector: "Properties" };
type Panel = keyof typeof labels;
export type WorkspaceLayout = { order: Panel[]; sizes: Record<Panel, number>; timeline: number };
type SavedLayout = { name: string; layout: WorkspaceLayout };
export const defaultLayout: WorkspaceLayout = { order: ["library", "viewer", "inspector"],
  sizes: { library: 34, viewer: 42, inspector: 24 }, timeline: 41 };
const currentKey = "cutlane.workspace-layout";
const savedKey = "cutlane.saved-layouts";
export const panelWidths = { library: 240, viewer: 300, inspector: 218 };

function layoutFrom(value: unknown): WorkspaceLayout {
  const item = value as Partial<WorkspaceLayout> | null;
  const keys = Object.keys(labels) as Panel[];
  const rawOrder = item?.order;
  const order = Array.isArray(rawOrder) && rawOrder.length === 3 && keys.every((key) => rawOrder.includes(key)) ? rawOrder : defaultLayout.order;
  const number = (value: unknown, minimum: number, maximum: number, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, value)) : fallback;
  return { order, sizes: {
    library: number(item?.sizes?.library, 10, 75, defaultLayout.sizes.library),
    viewer: number(item?.sizes?.viewer, 10, 75, defaultLayout.sizes.viewer),
    inspector: number(item?.sizes?.inspector, 10, 75, defaultLayout.sizes.inspector),
  }, timeline: number(item?.timeline, 23, 68, defaultLayout.timeline) };
}

export function readWorkspaceLayout() {
  try { return layoutFrom(JSON.parse(localStorage.getItem(currentKey) ?? "null")); }
  catch { return defaultLayout; }
}
export function persistWorkspaceLayout(layout: WorkspaceLayout) {
  localStorage.setItem(currentKey, JSON.stringify(layout));
}

function loadSaved(): SavedLayout[] {
  try {
    const items = JSON.parse(localStorage.getItem(savedKey) ?? "[]") as SavedLayout[];
    if (!Array.isArray(items)) return [];
    return items.filter((item) => typeof item?.name === "string").slice(0, 30)
      .map((item) => ({ name: item.name.slice(0, 60), layout: layoutFrom(item.layout) }));
  } catch { return []; }
}

export function WorkspaceLayouts({ layout, change }: { layout: WorkspaceLayout; change: (value: WorkspaceLayout) => void }) {
  const [saved, setSaved] = useState(loadSaved);
  const [name, setName] = useState("");
  function save() {
    const label = name.trim();
    if (!label) return;
    const items = [{ name: label, layout }, ...saved.filter((item) => item.name !== label)].slice(0, 30);
    setSaved(items);
    localStorage.setItem(savedKey, JSON.stringify(items));
    setName("");
  }
  return <div className="editor-form">
    {layout.order.map((panel, index) => <div key={panel} className="property-tools">
      <label className="field"><span>{labels[panel]} width</span><input type="range" aria-label={`${labels[panel]} width`}
        min={10} max={75} value={layout.sizes[panel]} onChange={(event) =>
          change({ ...layout, sizes: { ...layout.sizes, [panel]: event.currentTarget.valueAsNumber } })} /></label>
      <button type="button" disabled={index === 0} onClick={() => {
        const order = [...layout.order];
        [order[index - 1], order[index]] = [order[index], order[index - 1]];
        change({ ...layout, order });
      }}>Move {labels[panel].toLowerCase()} left</button>
    </div>)}
    <label className="field"><span>Timeline height</span><input type="range" aria-label="Timeline height"
      min={23} max={68} value={layout.timeline} onChange={(event) => change({ ...layout, timeline: event.currentTarget.valueAsNumber })} /></label>
    <label className="field"><span>Load saved workspace</span>
      <Select aria-label="Saved workspace" value="" onChange={(value) => {
        const found = saved.find((item) => item.name === value);
        if (found) change(found.layout);
      }}><option value="">Choose workspace</option>
        {saved.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
      </Select>
    </label>
    <label className="field"><span>Workspace name</span><input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} /></label>
    <div className="property-tools">
      <button type="button" disabled={!name.trim()} onClick={save}>Save workspace</button>
      <button type="button" onClick={() => change(defaultLayout)}>Restore default workspace</button>
    </div>
  </div>;
}
