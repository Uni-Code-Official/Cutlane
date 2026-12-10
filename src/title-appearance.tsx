import { useState } from "react";
import type { Clip } from "./model";
import { Select } from "./select";
import type { TextVisual } from "./preset-text";
import { customFont, installedFont, useSystemFonts, type ProjectFont } from "./project-fonts";

type Font = NonNullable<TextVisual["font"]>;
const fonts = { sans: "Sans serif", serif: "Serif", mono: "Monospace" };
const storageKey = "cutlane.font-usage";
type Usage = { count: number; recent: number };
function readFontUsage(): Partial<Record<Font, Usage>> {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    return Object.fromEntries(Object.keys(value ?? {}).filter((name) => name in fonts || !!customFont(name) || !!installedFont(name)).flatMap((name) => {
      const item = value?.[name];
      return item && Number.isFinite(item.count) && Number.isFinite(item.recent) ? [[name, item]] : [];
    }));
  } catch { return {}; }
}

export function TitleAppearance({ clip, change, projectFonts }: {
  clip: Pick<Clip, "textVisual" | "textBox">; change: (delta: Partial<Clip>) => void; projectFonts: ProjectFont[];
}) {
  const [usage, setUsage] = useState(readFontUsage);
  const [sort, setSort] = useState("family");
  const systemFonts = useSystemFonts();
  const names = new Map<Font, string>(Object.entries(fonts) as [Font, string][]);
  for (const { id, name } of projectFonts) names.set(`project:${id}`, name);
  for (const name of systemFonts ?? []) names.set(`system:${name}`, name);
  const options = [...names.keys()].sort((a, b) => sort === "family" ? 0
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
        if (!names.has(font)) return;
        const next = { ...usage, [font]: { count: (usage[font]?.count ?? 0) + 1, recent: Date.now() } };
        setUsage(next);
        localStorage.setItem(storageKey, JSON.stringify(next));
        change({ textVisual: { ...visual, font } });
      }}>{options.map((font) => <option key={font} value={font}>{names.get(font)}</option>)}
        {visual?.font && customFont(visual.font) && !names.has(visual.font) && <option value={visual.font}>Missing project font</option>}
        {visual?.font && installedFont(visual.font) && !names.has(visual.font) && <option value={visual.font}>
          {installedFont(visual.font)}{systemFonts ? " (missing system font)" : ""}
        </option>}
      </Select>
    </label>
    <label className="field"><span>Alignment</span>
      <Select aria-label="Title alignment" value={visual?.align ?? "center"}
        onChange={(align) => change({ textVisual: { ...visual, align: align as TextVisual["align"] } })}>
        <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
      </Select>
    </label>
    {!visual?.animation && !visual?.reveal && !visual?.count && !visual?.mask && !visual?.scrollPeriod && !visual?.style &&
      <label className="field-check"><input type="checkbox" checked={!!visual?.autoFit}
        onChange={(event) => change({ textVisual: { ...visual, autoFit: event.target.checked ? { width: 80, height: 25 } : undefined } })} />
        Fit text to box
      </label>}
    {visual?.autoFit && !visual.animation && (["width", "height"] as const).map((axis) => <label className="field" key={axis}>
      <span>{axis === "width" ? "Fit width (%)" : "Fit height (%)"}</span>
      <input type="range" min={axis === "width" ? 15 : 5} max={100} step={1} value={visual.autoFit![axis]}
        onChange={(event) => change({ textVisual: { ...visual, autoFit: { ...visual.autoFit!, [axis]: event.target.valueAsNumber } } })} />
    </label>)}
    <label className="field-check"><input type="checkbox" checked={!!clip.textBox}
      onChange={(event) => change({ textBox: event.target.checked })} /> Background box</label>
    {clip.textBox && <label className="field"><span>Background color</span>
      <input type="color" value={visual?.boxColor ?? "#000000"} onChange={(event) =>
        change({ textVisual: { ...visual, boxColor: event.target.value } })} />
    </label>}
  </>;
}
