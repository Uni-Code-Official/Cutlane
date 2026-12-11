import { removeRippleRanges } from "./editor-tools";
import { endOf, roundTime, sliceClip, transitionAt, uid,
  type CaptionWord, type Clip, type EditRange, type Project } from "./model";
import type { Caption } from "./plugin-schema";

export type SpeechToken = CaptionWord & { id: string; suggestion?: "Filler" | "Repeat" | "False start" };
export type SpeechSentence = EditRange & { id: string; text: string; words: SpeechToken[] };

const fillers = new Set(["um", "umm", "uh", "uhh", "erm", "er", "hmm", "hm"]);
const cleanWord = (value: string) => value.toLocaleLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "");

export function speechSentences(captions: Caption[], rate: number): SpeechSentence[] {
  const sentences = [...captions].sort((a, b) => a.start - b.start).map((caption, index) => {
    const id = String(index);
    const words = (caption.words ?? []).map((word, wordIndex): SpeechToken => ({
      ...word, id: `${id}:${wordIndex}`, start: word.start / rate, end: word.end / rate,
    }));
    return { id, start: caption.start / rate, end: caption.end / rate, text: caption.text, words };
  });
  const words = sentences.flatMap(({ words }) => words);
  const tokens = words.map(({ text }) => cleanWord(text));
  const close = (a: SpeechToken, b: SpeechToken, max: number) => b.start >= a.end - .03 && b.start - a.end <= max;
  for (let i = 0; i < words.length; i++) {
    const word = words[i], token = tokens[i];
    if (!token) continue;
    if (fillers.has(token)) { word.suggestion = "Filler"; continue; }
    const next = words[i + 1];
    if (next && close(word, next, .5) && (/[-–—]$/u.test(word.text.trim()) ||
        (token.length <= 3 && word.end - word.start < .23 && tokens[i + 1].length >= token.length + 2 &&
         tokens[i + 1].startsWith(token) && token !== "a" && token !== "i"))) {
      word.suggestion = "False start";
      continue;
    }
    if (i > 0 && token === tokens[i - 1] && close(words[i - 1], word, .42)) word.suggestion = "Repeat";
  }
  for (let i = 0; i + 3 < words.length; i++) {
    if (tokens[i] && tokens[i + 1] && tokens[i] === tokens[i + 2] && tokens[i + 1] === tokens[i + 3] &&
        close(words[i], words[i + 1], .4) && close(words[i + 1], words[i + 2], .6) && close(words[i + 2], words[i + 3], .4)) {
      words[i].suggestion ??= "False start";
      words[i + 1].suggestion ??= "False start";
      i += 3;
    }
  }
  return sentences;
}

export function pauseCuts(pauses: EditRange[], rate: number, room: number): EditRange[] {
  const padding = room / 2;
  return pauses.map(({ start, end }) => ({ start: start / rate + padding, end: end / rate - padding }))
    .filter(({ start, end }) => end > start);
}

export function trimSpeech(project: Project, target: Clip, ranges: EditRange[]) {
  return removeRippleRanges(project, ranges.map(({ start, end }) => ({
    start: target.start + Math.max(0, start),
    end: Math.min(endOf(target), target.start + end),
  })), target);
}

export function tightenTalkingHead(project: Project, target: Clip, pauses: EditRange[]) {
  const frame = 1 / project.fps;
  const cuts = pauseCuts(pauses, target.rate, .18).map(({ start, end }) => ({
    start: target.start + Math.max(0, start),
    end: Math.min(endOf(target), target.start + end),
  })).filter(({ start, end }) => end - start >= frame);
  if (!cuts.length) return project;
  return removeRippleRanges(project, cuts, target, (piece, index) => {
    if (index % 2 === 0 || piece.length < .35) return piece;
    return { ...piece, scale: piece.scale * 1.08, keys: piece.keys.map((key) =>
      key.scale === undefined ? key : { ...key, scale: key.scale * 1.08 }) };
  });
}

export function sentenceBlocks(sentences: SpeechSentence[], length: number, fps: number) {
  if (sentences.length < 2) return;
  const cuts = [0];
  for (let index = 1; index < sentences.length; index++) {
    const left = sentences[index - 1];
    const right = sentences[index];
    const at = roundTime((left.end + right.start) / 2, fps);
    if (right.start < left.end - 0.5 / fps || at - cuts.at(-1)! < 1 / fps - 0.00001 ||
        length - at < 1 / fps - 0.00001) return;
    cuts.push(at);
  }
  return sentences.map(({ id }, index) => ({ id, start: cuts[index], end: cuts[index + 1] ?? length }));
}

export function reorderSpeech(project: Project, target: Clip, blocks: (EditRange & { id: string })[], order: string[]) {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  if (order.length !== blocks.length || new Set(order).size !== blocks.length || order.some((id) => !byId.has(id))) return project;
  if (order.every((id, index) => id === blocks[index].id)) return project;
  if (project.tracks.some(({ id, locked }) => id === target.trackId && locked))
    throw new Error("Unlock the speech clip's track before applying a new sentence order.");
  let start = target.start;
  const parts = order.map((id, index): Clip => {
    const block = byId.get(id)!;
    const clip = sliceClip(target, block.start, block.end - block.start);
    const part = { ...clip, id: index ? uid() : target.id, start, transition: index ? undefined : target.transition };
    start += part.length;
    return part;
  });
  const final = parts.at(-1)!;
  const clips = project.clips.flatMap((clip) => {
    if (clip.id === target.id) return parts;
    if (clip.transition?.from !== target.id) return [clip];
    const transition = transitionAt(clip, final) ? { ...clip.transition, from: final.id } : undefined;
    return [{ ...clip, transition }];
  });
  return { ...project, clips };
}

export function changeSentenceOrder(order: string[], item: string, destination: string) {
  const from = order.indexOf(item), to = order.indexOf(destination);
  if (from < 0 || to < 0 || from === to) return order;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
