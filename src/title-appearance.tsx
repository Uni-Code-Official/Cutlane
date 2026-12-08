import { useState } from "react";
import type { Clip } from "./model";
import { Select } from "./select";
import type { TextVisual } from "./preset-text";

type Font = NonNullable<TextVisual["font"]>;
const fonts: Record<Font, string> = { sans: "Sans serif", serif: "Serif", mono: "Monospace" };
const storageKey = "cutlane.font-usage";
type Usage = { count: number; recent: number };
function readFontUsage(): Partial<Record<Font, Usage>> {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    return Object.fromEntries(Object.keys(fonts).flatMap((name) => {
      const item = value?.[name];
      return item && Number.isFinite(item.count) && Number.isFinite(item.recent) ? [[name, item]] : [];
    }));
  } catch { return {}; }
}

export function TitleAppearance({ clip, change }: { clip: Pick<Clip, "textVisual" | "textBox">; change: (delta: Partial<Clip>) => void }) {
  const [usage, setUsage] = useState(readFontUsage);
  const [sort, setSort] = useState("family");
  const options = (Object.keys(fonts) as Font[]).sort((a, b) => sort === "family" ? 0
    : (usage[b]?.[sort === "recent" ? "recent" : "count"] ?? 0) - (usage[a]?.[sort === "recent" ? "recent" : "count"] ?? 0));
  const visual = clip.textVisual;
  return <>
    <label className="field"><span>Font order</span>
      <Select aria-label="Font order" value={sort} onChange={setSort}>
        <option value="family">Font families</option><option value="recent">Recently used</option><option value="count">Most used</option>
      </Select>
    </label>
    <label className="field"><span>Font</span>
      <Select aria-label="Title font" value={visual?.font ?? "sans"} onChange={(value) => {
        const font = value as Font;
        if (!(font in fonts)) return;
        const next = { ...usage, [font]: { count: (usage[font]?.count ?? 0) + 1, recent: Date.now() } };
        setUsage(next);
        localStorage.setItem(storageKey, JSON.stringify(next));
        change({ textVisual: { ...visual, font } });
      }}>{options.map((font) => <option key={font} value={font}>{fonts[font]}</option>)}</Select>
    </label>
    <label className="field"><span>Alignment</span>
      <Select aria-label="Title alignment" value={visual?.align ?? "center"}
        onChange={(align) => change({ textVisual: { ...visual, align: align as TextVisual["align"] } })}>
        <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
      </Select>
    </label>
    <label className="field-check"><input type="checkbox" checked={!!clip.textBox}
      onChange={(event) => change({ textBox: event.target.checked })} /> Background box</label>
    {clip.textBox && <label className="field"><span>Background color</span>
      <input type="color" value={visual?.boxColor ?? "#000000"} onChange={(event) =>
        change({ textVisual: { ...visual, boxColor: event.target.value } })} />
    </label>}
  </>;
}
