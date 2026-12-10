import { useState } from "react";
import type { Clip, Project } from "./model";
import { Select } from "./select";
import { TitleAppearance } from "./title-appearance";
import type { ProjectFont } from "./project-fonts";
import type { TextVisual } from "./preset-text";

type Appearance = Pick<Clip, "fontSize" | "color" | "textBox" | "textOutline"> &
  { visual?: Pick<TextVisual, "font" | "align" | "style" | "boxColor"> };
export type SharedTextStyle = Appearance & { id: string; name: string };

export function titleAppearance(clip: Pick<Clip, "fontSize" | "color" | "textBox" | "textOutline" | "textVisual">): Appearance {
  const { fontSize, color, textBox, textOutline, textVisual } = clip;
  return { fontSize, color, textBox, textOutline,
    visual: { font: textVisual?.font, align: textVisual?.align, style: textVisual?.style, boxColor: textVisual?.boxColor } };
}

export function linkTitleStyle(clip: Clip, style: SharedTextStyle): Clip {
  const { id: textStyleId, fontSize, color, textBox, textOutline, visual } = style;
  return { ...clip, textStyleId, fontSize, color, textBox, textOutline,
    textVisual: { ...clip.textVisual, font: visual?.font, align: visual?.align, style: visual?.style, boxColor: visual?.boxColor } };
}

export function updateSharedTextStyle(project: Project, style: SharedTextStyle): Project {
  const visit = (item: Clip): Clip => {
    const resolved = item.textStyleId === style.id ? linkTitleStyle(item, style) : item;
    if (!resolved.compound) return resolved;
    const clips = resolved.compound.clips.map(visit);
    return clips.some((clip, index) => clip !== resolved.compound!.clips[index])
      ? { ...resolved, compound: { ...resolved.compound, clips } } : resolved;
  };
  const current = project.textStyles ?? [];
  const textStyles = current.some(({ id }) => id === style.id) ? current.map((item) => item.id === style.id ? style : item) : [...current, style];
  return { ...project, textStyles, clips: project.clips.map(visit),
    sequences: project.sequences?.map((sequence) => ({ ...sequence, clips: sequence.clips.map(visit) })) };
}

export function SharedTextStyles({ styles, clip, count, save, link, projectFonts }: {
  styles: SharedTextStyle[];
  clip?: Clip;
  count: number;
  projectFonts: ProjectFont[];
  save: (style: SharedTextStyle, linkSelection?: boolean) => void;
  link: (style: SharedTextStyle) => void;
}) {
  const [id, setId] = useState(clip?.textStyleId ?? "");
  const style = styles.find((item) => item.id === id);
  const [draft, setDraft] = useState<SharedTextStyle>();
  const [name, setName] = useState("");
  const editing = draft?.id === style?.id ? draft : style;
  const preview = editing && { ...editing, textVisual: editing.visual };
  function change(delta: Partial<Clip>) {
    if (!preview || !editing) return;
    setDraft({ ...editing, ...titleAppearance({ ...preview, ...delta }) });
  }
  return <div className="editor-form">
    <label className="field"><span>Style</span>
      <Select aria-label="Shared text style" value={style?.id ?? ""} onChange={(value) => { setId(value); setDraft(undefined); }}>
        <option value="">Choose a style</option>
        {styles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select>
    </label>
    {editing && preview && <>
      <label className="field"><span>Style name</span>
        <input value={editing.name} maxLength={70} onChange={(event) => setDraft({ ...editing, name: event.currentTarget.value })} />
      </label>
      <label className="field"><span>Size</span>
        <input type="number" min={1} max={30} value={editing.fontSize} onChange={(event) =>
          change({ fontSize: Math.max(1, Math.min(30, +event.currentTarget.value || 1)) })} />
      </label>
      <label className="field"><span>Color</span><input type="color" value={editing.color} onChange={(event) =>
        change({ color: event.currentTarget.value })} /></label>
      <TitleAppearance clip={preview} change={change} projectFonts={projectFonts} />
      <label className="field-check"><input type="checkbox" checked={!!editing.textOutline} onChange={(event) =>
        change({ textOutline: event.currentTarget.checked })} /> Outline</label>
      <button className="primary" disabled={!draft || !editing.name.trim()} onClick={() => {
        save({ ...editing, name: editing.name.trim() });
        setDraft(undefined);
      }}>Update all linked titles</button>
      <button disabled={!count} onClick={() => style && link(style)}>Link {count} selected {count === 1 ? "title" : "titles"}</button>
    </>}
    {clip && <form className="editor-form" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim()) return;
      const created = { ...titleAppearance(clip), name: name.trim(), id: crypto.randomUUID() };
      save(created, true);
      setId(created.id);
      setDraft(undefined);
      setName("");
    }}>
      <label className="field"><span>New style from selected title</span><input value={name} maxLength={70} onChange={(event) => setName(event.currentTarget.value)} /></label>
      <button disabled={!name.trim()} type="submit">Create and link style</button>
    </form>}
  </div>;
}
