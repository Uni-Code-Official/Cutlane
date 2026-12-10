import { useEffect, useState } from "react";
import { reviewShareNotes, startReviewShare, stopReviewShare, type ReviewLinks, type ReviewNote } from "./desktop";
import { timecode } from "./model";

const roleLabels: Record<keyof ReviewLinks, string> = {
  editor: "Editor · resolve or reopen comments", reviewer: "Reviewer · leave comments", viewer: "Viewer · watch and read",
};

export function ReviewSharePanel({ exportId, links, updateLinks, localOnly, fps, addMarkers }: {
  exportId?: string; links?: ReviewLinks; updateLinks: (links?: ReviewLinks) => void; localOnly: boolean;
  fps: number; addMarkers: (notes: ReviewNote[]) => void;
}) {
  const [address, setAddress] = useState("127.0.0.1");
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let alive = true;
    void reviewShareNotes().then((rows) => { if (alive) setNotes(rows); }).catch(() => {});
    return () => { alive = false; };
  }, [links]);

  async function perform(action: string, run: () => Promise<void>) {
    setBusy(action); setStatus("");
    try { await run(); } catch (error) { setStatus(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(""); }
  }

  return <div className="editor-form">
    {!links && exportId && <form className="editor-form" onSubmit={(event) => {
      event.preventDefault();
      void perform("Creating a review copy", async () => {
        updateLinks(await startReviewShare(exportId, localOnly ? "127.0.0.1" : address));
        setNotes([]);
      });
    }}>
      <label className="field"><span>Review address</span>
        <input value={localOnly ? "127.0.0.1" : address} disabled={localOnly || !!busy} onChange={(event) => setAddress(event.currentTarget.value)} required />
      </label>
      <p className="minor-copy">Enter this computer’s private LAN or Tailscale IPv4 address to share on that network. Links expire after 12 hours or when Cutlane closes.</p>
      <button type="submit" className="primary" disabled={!!busy}>{busy || "Create review links"}</button>
    </form>}
    {!links && !exportId && <p className="minor-copy">Open a finished video in Background jobs and choose Review links.</p>}
    {links && <>
      {(Object.keys(roleLabels) as (keyof ReviewLinks)[]).map((role) => <label className="field" key={role}><span>{roleLabels[role]}</span>
        <input readOnly value={links[role]} onFocus={(event) => event.currentTarget.select()} />
      </label>)}
      <button type="button" disabled={!!busy} onClick={() => void perform("Stopping review links", async () => {
        await stopReviewShare(); updateLinks(undefined);
      })}>Stop sharing</button>
    </>}
    <button type="button" disabled={!!busy} onClick={() => void perform("Reading review comments", async () => setNotes(await reviewShareNotes()))}>Refresh comments</button>
    {!!notes.length && <>
      <label className="field"><span>Export start on this timeline (seconds)</span><input type="number" min={0} step="any" value={offset}
        onChange={(event) => setOffset(Math.max(0, event.currentTarget.valueAsNumber || 0))} /></label>
      <button type="button" onClick={() => addMarkers(notes.map((note) => ({ ...note, at: note.at + offset })))}>Import comments as markers</button>
      {notes.map((note) => <article className="job" key={note.id}>
        <strong>{timecode(note.at, fps)} · {note.author}{note.resolved ? " · Resolved" : ""}</strong><p>{note.text}</p>
      </article>)}
    </>}
    {status && <p role="alert">{status}</p>}
  </div>;
}
