import { useState } from "react";
import { parseExportProfile, type DeliveryExtras, type ExportProfile } from "./export-variants";
import { Select } from "./select";

export function ExportProfiles({ profiles, current, update, apply }: {
  profiles: ExportProfile[];
  current: Omit<ExportProfile, "id" | "name">;
  update: (profiles: ExportProfile[]) => void;
  apply: (profile: ExportProfile) => void;
}) {
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [notice, setNotice] = useState("");
  const profile = profiles.find((item) => item.id === id);

  function save() {
    try {
      const next = parseExportProfile({ ...current, id: crypto.randomUUID(), name });
      update([...profiles, next]);
      setId(next.id);
      setName("");
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
  }

  function download() {
    if (!profile) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...profile, version: 1 }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${profile.name.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "Cutlane"}.export.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <details className="export-options">
    <summary>Export profiles</summary>
    <div className="editor-form">
      <Select aria-label="Saved export profile" value={id} onChange={(value) => {
        const picked = profiles.find((item) => item.id === value);
        if (picked) apply(picked);
        setId(value);
      }}>
        <option value="">Choose profile</option>
        {profiles.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
      </Select>
      <label className="field"><span>Profile name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={70} />
      </label>
      <button type="button" disabled={!name.trim()} onClick={save}>Save current settings</button>
      <label className="field"><span>Import export profile</span>
        <input type="file" accept=".json,application/json" onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          if (!file) return;
          try {
            if (file.size > 32_000) throw new Error("Choose an export profile under 32 KB.");
            const parsed = parseExportProfile(JSON.parse(await file.text()));
            const next = { ...parsed, id: crypto.randomUUID() };
            update([...profiles, next]);
            apply(next);
            setId(next.id);
            setNotice("");
          } catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
        }} />
      </label>
      {profile && <div className="job-actions">
        <button type="button" onClick={download}>Download profile</button>
        <button type="button" onClick={() => { update(profiles.filter((item) => item.id !== profile.id)); setId(""); }}>Remove</button>
      </div>}
      {notice && <p role="alert" className="error">{notice}</p>}
    </div>
  </details>;
}

export const plainDelivery: DeliveryExtras = {
  review: { timecode: false, safeAreas: false, watermark: "" }, chapters: false, author: "", description: "",
};

export function ReviewExport({ extras, metadata, broadcast, broadcast708, change }: {
  extras: DeliveryExtras;
  metadata: boolean;
  broadcast: boolean;
  broadcast708: boolean;
  change: (extras: DeliveryExtras) => void;
}) {
  const review = extras.review;
  function patch(property: keyof DeliveryExtras["review"], value: boolean | string) {
    change({ ...extras, review: { ...review, [property]: value } });
  }
  return <details className="export-options">
    <summary>Review burn-ins and metadata</summary>
    <div className="editor-form">
      <label className="field-check"><input type="checkbox" checked={review.timecode}
        onChange={(event) => patch("timecode", event.target.checked)} /> Timeline timecode</label>
      <label className="field-check"><input type="checkbox" checked={review.safeAreas}
        onChange={(event) => patch("safeAreas", event.target.checked)} /> Title and action safe areas</label>
      <label className="field"><span>Text watermark</span><input maxLength={160} value={review.watermark}
        onChange={(event) => patch("watermark", event.target.value)} /></label>
      {metadata && <>
        <label className="field-check"><input type="checkbox" checked={extras.chapters}
          onChange={(event) => change({ ...extras, chapters: event.target.checked })} /> Chapters from markers</label>
        <label className="field"><span>Author</span><input maxLength={120} value={extras.author}
          onChange={(event) => change({ ...extras, author: event.target.value })} /></label>
        <label className="field"><span>Description</span><input maxLength={800} value={extras.description}
          onChange={(event) => change({ ...extras, description: event.target.value })} /></label>
        <label className="field"><span>Keywords</span><input maxLength={500} value={extras.keywords ?? ""}
          onChange={(event) => change({ ...extras, keywords: event.target.value })} /></label>
        <label className="field-check"><input type="checkbox" checked={!!extras.embeddedSubtitles}
          onChange={(event) => change({ ...extras, embeddedSubtitles: event.target.checked })} /> Embed captions</label>
        {(broadcast || broadcast708) && extras.embeddedSubtitles && <label className="field"><span>Caption format</span>
          <Select aria-label="Caption track format" value={broadcast && extras.broadcastCaptions ? "608" : broadcast708 && extras.broadcast708 ? "708" : "text"}
            onChange={(value) => change({ ...extras, broadcastCaptions: value === "608", broadcast708: value === "708" })}>
            <option value="text">Selectable text</option>
            {broadcast && <option value="608">CEA-608 closed captions</option>}
            {broadcast708 && <option value="708">CEA-708 digital closed captions</option>}
          </Select>
        </label>}
        {broadcast && extras.embeddedSubtitles && extras.broadcastCaptions &&
          <p className="minor-copy">Use two lines of up to 32 basic Latin characters per caption.</p>}
        {broadcast708 && extras.embeddedSubtitles && extras.broadcast708 &&
          <p className="minor-copy">CEA-708 uses service 1 of the video stream. Use 24, 25, 30, 50 or 60 fps and up to four 32-character lines per caption.</p>}
      </>}
    </div>
  </details>;
}
