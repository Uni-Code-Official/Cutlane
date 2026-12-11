import { emptyProject, newClip, uid, type Asset, type CaptionWord, type Clip, type EditRange, type Project, type Sequence } from "./model";

export type Passage = EditRange & { id: string; assetId: string; text: string; words: CaptionWord[] };
export type TranscriptEdit = { id: string; passage: Passage; removed: number[] };

const terms = (text: string) => text.normalize("NFKC").toLocaleLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const fillerWords = new Set(["um", "uh", "erm", "hmm", "umm", "uhh"]);
const byTime = (a: EditRange, b: EditRange) => a.start - b.start || a.end - b.end;

function withinSource<T extends EditRange>(range: T, duration: number) {
  if (!Number.isFinite(range.start) || !Number.isFinite(range.end)) return;
  const start = Math.max(0, range.start);
  const end = Math.min(duration, range.end);
  if (end > start) return { ...range, start, end };
}

export function transcriptPassages(assets: Asset[]): Passage[] {
  return assets.flatMap((asset) => {
    if (!asset.audio || !Number.isFinite(asset.duration) || asset.duration <= 0) return [];
    const cues = (asset.transcript ?? []).filter(({ text }) => text.trim()).sort(byTime);
    const words = (asset.transcriptWords ?? []).filter(({ text }) => text.trim()).sort(byTime);
    let cursor = 0;
    return cues.flatMap((cue, index) => {
      const range = withinSource(cue, asset.duration);
      if (!range) return [];
      const timed: CaptionWord[] = [];
      while (cursor < words.length && words[cursor].start < range.start - .04) cursor++;
      for (let at = cursor; at < words.length && words[at].start < range.end; at++) {
        const word = withinSource(words[at], range.end);
        if (word && (word.start + word.end) / 2 >= range.start) {
          timed.push({ ...word, start: Math.max(range.start, word.start) });
        }
      }
      return [{ ...range, id: `${asset.id}/${index}`, assetId: asset.id, words: timed }];
    });
  });
}

export function hasCompleteWordTiming(passage: Passage) {
  const spoken = terms(passage.text);
  const timed = passage.words.flatMap(({ text }) => terms(text));
  return spoken.length === timed.length && spoken.every((word, index) => timed[index] === word);
}

export function transcriptPieces(edit: TranscriptEdit, asset: Asset, fps: number): EditRange[] {
  const { passage, removed } = edit;
  const lastFrame = Math.floor(asset.duration * fps + 1e-7);
  const frame = (time: number) => Math.max(0, Math.min(lastFrame, Math.round(time * fps)));
  const end = frame(passage.end);
  let start = frame(passage.start);
  const kept: EditRange[] = [];
  const cuts = [...new Set(removed)].flatMap((index) => passage.words[index] ?? []).sort(byTime);
  if (cuts.length && cuts.length === passage.words.length && hasCompleteWordTiming(passage)) return [];
  for (const cut of cuts) {
    const edge = Math.min(end, frame(cut.start));
    if (edge > start) kept.push({ start: start / fps, end: edge / fps });
    start = Math.max(start, Math.min(end, frame(cut.end)));
  }
  if (end > start) kept.push({ start: start / fps, end: end / fps });
  return kept;
}

export function buildTranscriptSequence(project: Project, edits: TranscriptEdit[], name: string): Sequence {
  const { tracks } = emptyProject();
  const video = tracks.find(({ kind }) => kind === "video")!;
  const audio = tracks.find(({ kind }) => kind === "audio")!;
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const clips: Clip[] = [];
  let frames = 0;
  for (const edit of edits) {
    const asset = assets.get(edit.passage.assetId);
    if (!asset || (asset.kind !== "video" && asset.kind !== "audio")) throw new Error("A source for this transcript edit is unavailable.");
    for (const piece of transcriptPieces(edit, asset, project.fps)) {
      const length = Math.round((piece.end - piece.start) * project.fps);
      clips.push({ ...newClip(asset.kind === "video" ? video : audio, frames / project.fps, asset),
        source: piece.start, length: length / project.fps, audioRole: "dialogue" });
      frames += length;
    }
  }
  if (!clips.length) throw new Error("Keep at least one frame of a transcript passage.");
  return { id: uid(), name: name.trim().slice(0, 80) || "Transcript rough cut", tracks, clips };
}

type Phrase = { words: string[]; pairs: string[]; key: string };

function phrase(text: string): Phrase {
  const words = terms(text).filter((term) => !fillerWords.has(term)).slice(0, 96);
  const pairs = words.slice(1).map((word, index) => `${words[index]} ${word}`);
  return { words, pairs, key: words.join(" ") };
}

function overlap(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const counts = new Map<string, number>();
  for (const value of a) counts.set(value, (counts.get(value) ?? 0) + 1);
  let matched = 0;
  for (const value of b) {
    const count = counts.get(value) ?? 0;
    if (count > 0) { matched++; counts.set(value, count - 1); }
  }
  return (2 * matched) / (a.length + b.length);
}

function similarity(a: Phrase, b: Phrase) {
  if (a.key === b.key) return 1;
  if (a.words.length < 3 || b.words.length < 3) return 0;
  return .58 * overlap(a.words, b.words) + .42 * overlap(a.pairs, b.pairs);
}

function phraseKeys(phrase: Phrase) {
  return new Set([`=${phrase.key}`, ...phrase.pairs]);
}

function addPhrase(index: Map<string, number[]>, value: Phrase, item: number) {
  for (const key of phraseKeys(value)) {
    const entries = index.get(key);
    if (entries) entries.push(item);
    else index.set(key, [item]);
  }
}

function phraseCandidates(index: Map<string, number[]>, value: Phrase) {
  const criteria = [...phraseKeys(value)].map((key) => index.get(key) ?? []).filter((items) => items.length);
  criteria.sort((a, b) => a.length - b.length);
  const candidates = new Set<number>();
  for (const entries of criteria) {
    for (let index = 0; index < entries.length && index < 128; index++) candidates.add(entries[index]);
    if (candidates.size >= 256) break;
  }
  return candidates;
}

function takeQuality(passage: Passage) {
  const words = terms(passage.text);
  const fillers = words.filter((word) => fillerWords.has(word)).length;
  const repeated = words.filter((word, index) => word === words[index - 1]).length;
  const sentenceEnd = /[.!?。！？।]["'’”]?$/u.test(passage.text.trim());
  return (sentenceEnd ? .2 : 0) + Math.min(1, passage.words.length / Math.max(1, words.length)) * .3 - fillers * .25 - repeated * .2;
}

export function findTranscriptRetakes(passages: Passage[]) {
  const groups: { reference: Phrase; takes: Passage[] }[] = [];
  const index = new Map<string, number[]>();
  for (const passage of passages) {
    const value = phrase(passage.text);
    if (value.words.length < 2) continue;
    let target: typeof groups[number] | undefined;
    let best = .78;
    for (const candidate of phraseCandidates(index, value)) {
      const group = groups[candidate];
      const score = similarity(group.reference, value);
      if (score < best || group.takes.some((take) => take.assetId === passage.assetId &&
        take.start < passage.end - .02 && take.end > passage.start + .02)) continue;
      target = group;
      best = score;
      if (score === 1) break;
    }
    if (target) target.takes.push(passage);
    else {
      addPhrase(index, value, groups.length);
      groups.push({ reference: value, takes: [passage] });
    }
  }
  return groups.filter(({ takes }) => takes.length > 1).map(({ takes }) => ({
    id: takes[0].id,
    takes: [...takes].sort((a, b) => takeQuality(b) - takeQuality(a)),
  }));
}

export function matchScriptLines(script: string, passages: Passage[]) {
  const index = new Map<string, number[]>();
  const candidates: { passage: Passage; value: Phrase; quality: number }[] = [];
  const byAsset = new Map<string, Passage[]>();
  for (const passage of passages) {
    const existing = byAsset.get(passage.assetId);
    if (existing) existing.push(passage);
    else byAsset.set(passage.assetId, [passage]);
  }
  for (const source of byAsset.values()) {
    source.sort(byTime);
    for (let i = 0; i < source.length; i++) {
      let passage = source[i];
      for (let j = i; j < Math.min(source.length, i + 3); j++) {
        const next = source[j];
        if (j > i) {
          if (next.start - passage.end > 1 || next.start < passage.end - .05 || next.end - passage.start > 30) break;
          passage = { ...passage, id: `${source[i].id}+${next.id}`, end: next.end,
            text: `${passage.text} ${next.text}`, words: [...passage.words, ...next.words] };
        }
        const value = phrase(passage.text);
        if (value.words.length) {
          addPhrase(index, value, candidates.length);
          candidates.push({ passage, value, quality: takeQuality(passage) });
        }
      }
    }
  }
  return script.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean).map((line) => {
    const query = phrase(line);
    let match: Passage | undefined;
    let score = 0;
    let quality = -Infinity;
    if (query.words.length) for (const candidate of phraseCandidates(index, query)) {
      const option = candidates[candidate];
      const value = similarity(query, option.value);
      if (value < .74 || value < score || (value === score && option.quality <= quality)) continue;
      match = option.passage;
      score = value;
      quality = option.quality;
    }
    return { line, match, score };
  });
}
