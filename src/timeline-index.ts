import { roundTime, type Asset, type CaptionWord, type Clip } from "./model";
import type { Caption } from "./plugin-schema";

export function mergeTranscript(previous: CaptionWord[], scan: Caption[], start: number, length: number): CaptionWord[] {
  const end = start + length;
  const scanned = scan.flatMap((cue) => {
    const from = Math.max(start, start + cue.start);
    const to = Math.min(end, start + cue.end);
    const text = cue.text.trim();
    return Number.isFinite(from) && Number.isFinite(to) && to > from && text ? [{ start: from, end: to, text }] : [];
  });
  return [...previous.filter((cue) => cue.end <= start || cue.start >= end), ...scanned]
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

export function transcriptEntries(clip: Clip, asset: Asset | undefined, fps: number) {
  const sourceEnd = clip.source + clip.length * clip.rate;
  return (asset?.transcript ?? []).flatMap((cue) => {
    if (cue.start >= sourceEnd || cue.end <= clip.source) return [];
    const seconds = (Math.max(clip.source, cue.start) - clip.source) / clip.rate;
    const at = clip.start + Math.min(roundTime(seconds, fps), Math.max(0, clip.length - 1 / fps));
    return [{ at, text: cue.text }];
  });
}
