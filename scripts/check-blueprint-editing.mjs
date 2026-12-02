import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom" });
try {
  const { emptyProject, newClip, endOf } = await vite.ssrLoadModule("/src/model.ts");
  const { chaptersFromMarkers, editMarkedRange, matchCanvas, parseTimecode,
    pasteClipAttributes, placeSourceOnTrack, selectedExport, sourceReplace, splitAt } =
    await vite.ssrLoadModule("/src/editor-tools.ts");
  const { parseSubtitles, writeSubtitles, captionClips } = await vite.ssrLoadModule("/src/subtitles.ts");

  const project = emptyProject();
  const [titles, , video, audio] = project.tracks;
  const asset = { id: "source", name: "Source", path: "source.webm", kind: "video",
    duration: 30, width: 3840, height: 2160, fps: 23.976, audio: true };
  const first = { ...newClip(video, 0, asset), length: 4, source: 2,
    keys: [{ at: 0, x: 0 }, { at: 4, x: 100 }] };
  const second = { ...newClip(video, 4, asset), length: 4,
    transition: { from: first.id, kind: "dissolve", duration: 0.5, centered: true } };
  const bed = { ...newClip(audio, 0, asset), length: 8 };
  project.assets = [asset];
  project.clips = [first, second, bed];
  project.markers = [{ id: "one", at: 0, name: "Intro", color: "#FFFFFF" },
    { id: "two", at: 65.4, name: "Part\nTwo", color: "#FFFFFF" }];

  assert.deepEqual(matchCanvas(asset, 30), { width: 3840, height: 2160, fps: 24, matchFirstClip: undefined });
  assert.equal(parseTimecode("01:02:03:24", 30), 3723.8);
  assert.equal(parseTimecode("00:00:01:30", 30), undefined);
  assert.equal(chaptersFromMarkers(project.markers), "00:00 Intro\n01:05 Part Two");

  const split = splitAt(project, 2, new Set([first.id]));
  assert.equal(split.right.length, 1);
  assert.equal(split.project.clips[1].source, 4);
  assert.equal(split.project.clips[1].keys[0].x, 50);
  assert.equal(split.project.clips.find(({ id }) => id === second.id).transition.from, split.right[0]);
  assert.equal(splitAt(project, 0).project, project);

  const incoming = { ...newClip(video, 2, asset), length: 1 };
  const inserted = placeSourceOnTrack(project, incoming, false);
  assert.equal(inserted.clips.find(({ id }) => id === second.id).start, 5);
  assert.equal(inserted.clips.find(({ id }) => id === bed.id), bed);
  assert.equal(inserted.clips[1].source, 4);
  const overwrite = placeSourceOnTrack(project, incoming, true);
  assert.equal(overwrite.clips.find(({ id }) => id === second.id).start, 4);
  assert.equal(overwrite.clips[1].source, 5);
  assert.equal(overwrite.clips[1].start, 3);
  assert.equal(overwrite.clips.find(({ id }) => id === second.id).transition.from, overwrite.clips[1].id);

  const lifted = editMarkedRange(project, { start: 1, end: 2 }, false);
  const extracted = editMarkedRange(project, { start: 1, end: 2 }, true);
  assert.equal(lifted.clips.find(({ id }) => id === second.id).start, 4);
  assert.equal(extracted.clips.find(({ id }) => id === second.id).start, 3);
  assert.throws(() => editMarkedRange({ ...project, tracks: [{ ...audio, locked: true }, video] },
    { start: 1, end: 2 }, true), /Unlock tracks/);

  const selection = selectedExport(project, new Set([second.id]));
  assert.equal(selection.clips.length, 1);
  assert.equal(selection.clips[0].start, 0);
  assert.equal(selection.clips[0].transition, undefined);
  assert.equal(endOf(selection.clips[0]), 4);
  assert.equal(sourceReplace(first, { ...asset, id: "replacement" }).source, 2);
  assert.throws(() => sourceReplace(first, { ...asset, duration: 3 }), /shorter/);
  const attributes = pasteClipAttributes(incoming, { ...first, look: "blue" }, new Set(["motion"]));
  assert.equal(attributes.assetId, incoming.assetId);
  assert.equal(attributes.keys.at(-1).at, 1);
  assert.equal(attributes.look, incoming.look);

  const text = "नमस्ते & hello";
  const cues = parseSubtitles("WEBVTT\n\n00:00.500 --> 00:01.200 align:start\nनमस्ते &amp; hello\n");
  assert.deepEqual(cues, [{ start: 0.5, end: 1.2, text }]);
  const caption = { ...newClip(titles, 0.5), length: 0.7, text, caption: true };
  assert.deepEqual(captionClips({ ...project, clips: [...project.clips, caption] }), [caption]);
  assert.deepEqual(parseSubtitles(writeSubtitles([caption], "srt")), cues);
  assert.throws(() => parseSubtitles("1\n00:00:02,000 --> 00:00:01,000\nInvalid"), /invalid timing/);
  console.log("Blueprint project, timeline, and subtitle checks passed.");
} finally {
  await vite.close();
}
