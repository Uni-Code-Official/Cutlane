import { useRef, useState } from "react";
import type { Clip } from "./model";
import { complexTitle, decorations, defaultRichTitle, styleTitleRange, type Decoration } from "./rich-title";
import { Select } from "./select";

export function RichTitleTools({ clip, apply }: { clip: Clip; apply: (patch: Partial<Clip>) => void }) {
  const [content, setContent] = useState(clip.text ?? "");
  const [rich, setRich] = useState(clip.textVisual?.rich ?? defaultRichTitle);
  const [style, setStyle] = useState<Decoration>("Fill");
  const [color, setColor] = useState(clip.color);
  const [accent, setAccent] = useState("#17191e");
  const [status, setStatus] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  function styleSelection() {
    if (!input.current) return;
    const { selectionStart, selectionEnd } = input.current;
    if (selectionStart === selectionEnd) { setStatus("Select a range of text to style."); return; }
    try {
      setRich(styleTitleRange(rich, content, { style, color, accent }, selectionStart, selectionEnd));
      setStatus("Style added to the selection.");
    } catch (error) { setStatus(error instanceof Error ? error.message : String(error)); }
  }
  return <div className="editor-form">
    <label className="field"><span>Title text</span><textarea ref={input} aria-label="Rich title text" dir="auto" maxLength={1000}
      value={content} onChange={(event) => { setContent(event.currentTarget.value); setRich({ ...rich, spans: [] }); setStatus(""); }} /></label>
    <div className="property-tools">
      <Select aria-label="Character style" value={style} onChange={(value) => setStyle(value as Decoration)}>
        {decorations.map((value) => <option key={value}>{value}</option>)}
      </Select>
      <label className="field">Fill <input type="color" value={color} onChange={(event) => setColor(event.currentTarget.value)} /></label>
      {style !== "Fill" && <label className="field">Accent <input type="color" value={accent} onChange={(event) => setAccent(event.currentTarget.value)} /></label>}
      <button type="button" onClick={styleSelection}>Style selected text</button>
      <button type="button" disabled={!rich.spans.length} onClick={() => { setRich({ ...rich, spans: [] }); setStatus(""); }}>Clear character styles</button>
    </div>
    {status && <p role="status">{status}</p>}
    <label className="field"><span>Reading direction</span><Select aria-label="Reading direction" value={rich.direction}
      onChange={(value) => setRich({ ...rich, direction: value as typeof rich.direction, path: value === "rtl" ? "straight" : rich.path })}>
      <option value="auto">Automatic</option><option value="ltr">Left to right</option><option value="rtl">Right to left</option>
    </Select></label>
    {!complexTitle(content) && rich.direction !== "rtl" && <label className="field"><span>Baseline path</span><Select aria-label="Baseline path"
      value={rich.path} onChange={(value) => setRich({ ...rich, path: value as typeof rich.path })}>
      <option value="straight">Straight</option><option value="arch">Arch</option><option value="wave">Wave</option>
    </Select></label>}
    <button className="primary" type="button" disabled={!content.trim()}
      onClick={() => apply({ text: content, textVisual: { ...clip.textVisual, animation: undefined, svg: undefined, rich } })}>Apply title formatting</button>
  </div>;
}
