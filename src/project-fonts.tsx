import { useState } from "react";

export type ProjectFont = { id: string; name: string; data: string };
export type FontChoice = "mono" | "sans" | "serif" | `project:${string}`;
const instances = new Map<string, Promise<FontFace>>();
export const customFont = (choice?: string) => choice && /^project:[a-f0-9]{24}$/.test(choice) ? choice.slice(8) : undefined;
export const faceName = (id: string) => `CutlaneProject-${id}`;

export async function readProjectFont(file: File): Promise<ProjectFont> {
  if (file.size < 4 || file.size > 4 * 1024 * 1024) throw new Error("Choose a font file up to 4 MB.");
  const data = await file.arrayBuffer();
  const head = new DataView(data).getUint32(0);
  if (![0x00010000, 0x4f54544f].includes(head)) throw new Error("Choose a TTF or OTF font.");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  const id = [...hash.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const bytes = new Uint8Array(data);
  let packed = "";
  for (let i = 0; i < bytes.length; i += 8192) packed += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const font = { id, name: file.name.replace(/\.[^.]+$/, "").slice(0, 120), data: btoa(packed) };
  await loadProjectFont(font);
  return font;
}

export function loadProjectFont(font: ProjectFont) {
  const existing = instances.get(font.id);
  if (existing) return existing;
  const face = (async () => {
    if (!/^[a-f0-9]{24}$/.test(font.id) || font.data.length > 5_600_000) throw new Error(`Invalid font ${font.name}.`);
    const decoded = Uint8Array.from(atob(font.data), (value) => value.charCodeAt(0));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", decoded));
    if ([...hash.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, "0")).join("") !== font.id)
      throw new Error(`The saved font ${font.name} is damaged.`);
    const face = await new FontFace(faceName(font.id), decoded).load();
    document.fonts.add(face);
    return face;
  })().catch((error) => { instances.delete(font.id); throw error; });
  instances.set(font.id, face);
  return face;
}

export function ProjectFonts({ fonts, add, remove, failures }: {
  fonts: ProjectFont[]; add: (font: ProjectFont) => void; remove: (id: string) => void; failures: ReadonlySet<string>;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return <div className="editor-form">
    <label className="field"><span>Import a font file</span>
      <input type="file" aria-label="Import a font file" accept=".ttf,.otf" disabled={busy || fonts.length >= 8}
        onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file || busy) return;
          setBusy(true); setNotice("");
          try { add(await readProjectFont(file)); }
          catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
          finally { setBusy(false); }
        }} /></label>
    <p className="minor-copy">Add local font files, including fonts downloaded from Google Fonts. Imported fonts travel with the project file.</p>
    {fonts.map((font) => <article className="job" key={font.id}>
      <strong style={{ fontFamily: faceName(font.id) }}>{font.name}</strong>
      {failures.has(font.id) && <small role="status">Font could not be loaded</small>}
      <button type="button" onClick={() => remove(font.id)}>Remove {font.name}</button>
    </article>)}
    {notice && <p role="alert">{notice}</p>}
  </div>;
}
