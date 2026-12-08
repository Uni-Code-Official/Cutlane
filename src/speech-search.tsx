import { useMemo, useState } from "react";
import { timecode, type Asset, type CaptionWord } from "./model";
import { Select } from "./select";

const searchable = (text: string) => text.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ").trim();

export function searchSpeech(assets: Asset[], query: string) {
  const tokens = searchable(query).split(/\s+/u).filter(Boolean);
  if (!tokens.length) return [];
  return assets.flatMap((asset) => {
    const words = asset.transcriptWords ?? [];
    return (asset.transcript ?? []).flatMap((cue) => {
      const text = searchable(cue.text);
      if (!tokens.every((token) => text.includes(token))) return [];
      let low = 0, high = words.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (words[mid].start < cue.start - .03) low = mid + 1;
        else high = mid;
      }
      let at = cue.start;
      for (let i = low; i < words.length && words[i].start < cue.end; i++) {
        if (searchable(words[i].text).includes(tokens[0])) { at = Math.max(cue.start, words[i].start); break; }
      }
      return [{ asset, cue, at }];
    });
  });
}

export function SpeechSearch({ assets, busy, running, fps, start, stop, jump, notice }: {
  assets: Asset[];
  busy: boolean;
  running: boolean;
  fps: number;
  start?: (assets: Asset[]) => void;
  stop: () => void;
  jump: (asset: Asset, at: number) => void;
  notice?: string;
}) {
  const [query, setQuery] = useState("");
  const [assetId, setAssetId] = useState("");
  const [limit, setLimit] = useState(80);
  const sources = useMemo(() => assetId ? assets.filter(({ id }) => id === assetId) : assets, [assets, assetId]);
  const results = useMemo(() => searchSpeech(sources, query), [sources, query]);
  const eligible = sources.filter((asset) => asset.audio && asset.duration >= .05);
  const pending = eligible.filter((asset) => !asset.speechIndexed);
  const scan = pending.length ? pending : eligible;
  return <div className="editor-form">
    <div className="subtitle-toolbar">
      <input type="search" autoFocus aria-label="Search spoken words" placeholder="Search spoken words"
        value={query} onChange={(event) => { setQuery(event.target.value); setLimit(80); }} />
      <Select aria-label="Speech source media" value={assetId} onChange={(value) => { setAssetId(value); setLimit(80); }}>
        <option value="">All media with audio</option>
        {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
      </Select>
    </div>
    {start && <button type="button" disabled={busy || !scan.length} onClick={() => start(scan)}>
      {pending.length ? `Index speech in ${pending.length} ${pending.length === 1 ? "source" : "sources"}` : "Reindex selected sources"}
    </button>}
    {running && <button type="button" onClick={stop}>Cancel speech indexing</button>}
    {notice && <p role="status">{notice}</p>}
    <div className="subtitle-cue-list" aria-live="polite">
      {results.slice(0, limit).map(({ asset, cue, at }, index) =>
        <div key={`${asset.id}/${index}`} className="subtitle-cue">
          <button type="button" onClick={() => jump(asset, at)}>
            <time>{timecode(at, fps)}</time><b>{asset.name}</b><span>{cue.text}</span>
          </button>
        </div>)}
    </div>
    {query && <small>{results.length} matching {results.length === 1 ? "excerpt" : "excerpts"}</small>}
    {results.length > limit && <button type="button" onClick={() => setLimit(limit + 80)}>Show more results</button>}
  </div>;
}

export function addSourceWordTimes(previous: CaptionWord[], words: CaptionWord[], start: number, length: number) {
  const end = start + length;
  return [...previous.filter((word) => word.end <= start || word.start >= end),
    ...words.flatMap((word) => {
      const from = Math.max(start, start + word.start), to = Math.min(end, start + word.end);
      return Number.isFinite(from) && Number.isFinite(to) && to > from && word.text.trim()
        ? [{ start: from, end: to, text: word.text }] : [];
    }),
  ].sort((a, b) => a.start - b.start);
}
