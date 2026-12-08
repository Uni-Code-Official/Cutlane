import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom" });
try {
  const { emptyProject, newClip, endOf, sliceClip, renderClips } = await vite.ssrLoadModule("/src/model.ts");
  const { advancedTrim, splitAudioDuration, deleteClips, fourPointEdit, styleSelectedCuts, transferKeyframes, chaptersFromMarkers, cutTime, dissolveCuts, editMarkedRange, matchCanvas, nudgeClips, parseTimecode,
    pasteClipAttributes, placeSourceOnTrack, setClipLinks, sourcePatchClips, selectedExport, sourceReplace, splitAt, tidyTimeline, timelineGaps } =
    await vite.ssrLoadModule("/src/editor-tools.ts");
  const { parseSubtitles, writeSubtitles, captionClips, checkCaptions, formatCaptions } = await vite.ssrLoadModule("/src/subtitles.ts");

  const { callToAction, emphasizeCaptions, readTitleCsv, tutorialProject } = await vite.ssrLoadModule("/src/title-workflows.ts");
  const { validTitleAnimation } = await vite.ssrLoadModule("/src/title-motion.ts");
  assert.deepEqual(readTitleCsv('\uFEFFtext,end,start\r\n"Name, ""Role""\r\nSecond line",4,2'),
    [{ start: 2, end: 4, text: 'Name, "Role"\nSecond line' }]);
  assert.throws(() => readTitleCsv('start,end,text\n,2,title'), /valid start/);
  assert.throws(() => readTitleCsv('start,end,text\n0,2,"unterminated'), /quoting/);
  for (const name of ["subscribe", "follow", "like", "bio"]) {
    const title = callToAction(name);
    assert.equal(title.opacity, 0);
    assert.equal(title.keys[0].opacity, 100);
    assert.equal(title.keys.at(-1).opacity, 0);
  }
  for (const mode of ["Counter", "Countdown", "Progress ring"]) {
    assert.ok(validTitleAnimation({ id: "timeline-generator", parameters: { mode } }));
  }
  const practice = tutorialProject();
  assert.equal(practice.clips.length, 2);
  const captain = { ...practice.clips[0], caption: true, wordTiming: [{ start: 0, end: .5, text: "Your" }] };
  const captionProject = { ...practice, clips: [captain, practice.clips[1]] };
  const emphasized = emphasizeCaptions(captionProject, new Set(), "Contrast");
  assert.ok(validTitleAnimation(emphasized.clips[0].textVisual.animation));
  assert.equal(emphasized.clips[0].wordTiming, captain.wordTiming);
  assert.equal(emphasized.clips[1], practice.clips[1]);
  assert.throws(() => emphasizeCaptions(captionProject, new Set([practice.clips[1].id]), "Classic"), /unlocked caption/);

  const project = emptyProject();
  const [titles, , video, audio] = project.tracks;
  const asset = { id: "source", name: "Source", path: "source.webm", kind: "video",
    duration: 30, width: 3840, height: 2160, fps: 23.976, audio: true };
  const first = { ...newClip(video, 0, asset), length: 4, source: 2,
    keys: [{ at: 0, x: 0 }, { at: 4, x: 100 }] };
  const second = { ...newClip(video, 4, asset), length: 4,
    transition: { from: first.id, kind: "dissolve", duration: 0.5, centered: true } };
  const bed = { ...newClip(audio, 0, asset), length: 8 };
  const jLength = splitAudioDuration("lead", .31, 1, 30, first, second);
  assert.equal(jLength, 9 / 30);
  assert.equal(splitAudioDuration("tail", .31, .01, 30, first, second), 0);
  const jCut = { ...second, source: 2, transition: { from: first.id, kind: "t004", duration: jLength, centered: true } };
  const lCut = { ...second, transition: { ...jCut.transition, kind: "t005" } };
  const jLayers = renderClips({ ...project, assets: [asset], clips: [first, jCut] });
  const lLayers = renderClips({ ...project, assets: [asset], clips: [first, lCut] });
  assert.equal(jLayers.find(({ clip }) => clip.id === second.id).audioWindow.from, 3.7);
  assert.equal(lLayers.find(({ clip }) => clip.id === first.id).audioWindow.to, 4.3);
  assert.equal(jLayers.find(({ clip }) => clip.id === second.id).from, 4);
  assert.equal(lLayers.find(({ clip }) => clip.id === first.id).to, 4);

  const { mergeTranscript, transcriptEntries } = await vite.ssrLoadModule("/src/timeline-index.ts");
  const transcript = mergeTranscript([{ start: 0, end: 1, text: "Before" }], [
    { start: 1.5, end: 2.5, text: "Interview answer" }, { start: 3, end: 4, text: "Last" },
  ], 2, 4);
  assert.deepEqual(transcriptEntries({ ...first, rate: 2, length: 1.75 }, { ...asset, transcript }, 30), [
    { at: 0.7666666666666667, text: "Interview answer" }, { at: 1.5, text: "Last" },
  ]);

  const { cleanKeyframes } = await vite.ssrLoadModule("/src/keyframe-cleanup.tsx");
  const curve = { ...first, keys: [{ at: 0, x: 0 }, { at: 1, x: 10, opacity: 75 }, { at: 2, x: 20 },
    { at: 3, x: 30, opacity: 100 }] };
  const simplified = cleanKeyframes(curve, 0, 0.1);
  assert.deepEqual(simplified, [{ at: 0, x: 0 }, { at: 1, opacity: 75 }, { at: 3, x: 30, opacity: 100 }]);
  assert.equal(cleanKeyframes({ ...curve, keys: [{ at: 0, x: 0 }, { at: 1, x: 15 }, { at: 2, x: 20 }] }, 1, 0)[1].x, 10);

  const { estimateTempo, buildBeatMarkers } = await vite.ssrLoadModule("/src/beat-markers.tsx");
  const onsets = Array.from({ length: 20 }, (_, n) => 2.15 + n / 2);
  assert.equal(estimateTempo(onsets), 120);
  const grid = buildBeatMarkers(first, { ...asset, beats: onsets }, 30, 120, 3, -0.15);
  assert.equal(grid[0].at, 0);
  assert.equal(grid[0].kind, "bar");
  assert.equal(grid[3].at, 1.5);
  assert.equal(grid[3].name, "Bar 2");

  project.assets = [asset];
  project.clips = [first, second, bed];
  const { audioEdgeTargets, trimQuietEdges } = await vite.ssrLoadModule("/src/batch-silence.tsx");
  assert.deepEqual(audioEdgeTargets(project, new Set(), new Set()).map(({ clipId }) => clipId), [bed.id]);
  const music = { ...bed, audioAutomation: { gain: [{ at: 0, value: 0 }, { at: 8, value: 100 }] } };
  const trimmed = trimQuietEdges({ ...project, clips: [first, second, music] }, [{ clipId: bed.id, head: 2, tail: 1 }], 0);
  assert.equal(trimmed.changed, 1);
  assert.equal(trimmed.project.clips[2].length, 5);
  assert.equal(trimmed.project.clips[2].source, 2);
  assert.deepEqual(sliceClip(music, 2, 4).audioAutomation.gain, [{ at: 0, value: 25 }, { at: 4, value: 75 }]);
  const { stockSounds, stockWav, stockRate } = await vite.ssrLoadModule("/src/stock-sounds.ts");
  const bedSound = stockSounds.find(({ kind }) => kind === "music");
  const audioBytes = stockWav(bedSound, 3.5);
  const header = new DataView(audioBytes);
  assert.equal(header.getUint32(24, true), stockRate);
  assert.equal(header.getUint32(40, true), Math.ceil(stockRate * 3.5) * 2);
  assert.equal(header.getInt16(audioBytes.byteLength - 2, true), 0);
  assert.ok(new Int16Array(audioBytes, 44).some((value) => Math.abs(value) > 1000));

  const audioGaps = { ...project, clips: [{ ...first, start: 2 }, { ...second, start: 7 }] };
  assert.deepEqual(timelineGaps(audioGaps), [{ start: 0, end: 2 }, { start: 6, end: 7 }]);
  const closedGaps = tidyTimeline(audioGaps, false);
  assert.equal(closedGaps.tracks, audioGaps.tracks);
  assert.deepEqual(closedGaps.clips.map(({ start }) => start), [0, 4]);
  const whooshCut = styleSelectedCuts(project, new Set([first.id, second.id]), [{ kind:"t041", duration:.4 }]);
  assert.equal(whooshCut.project.clips[1].transition.whoosh, true);

  {
    const { searchSpeech } = await vite.ssrLoadModule("/src/speech-search.tsx");
    const recognized = { ...asset, transcript: [{ start: 4, end: 6, text: "Interview about Jaipur" }],
      transcriptWords: [{ start: 5.1, end: 5.6, text: "Jaipur" }] };
    assert.equal(searchSpeech([recognized], "JAIPUR")[0].at, 5.1);

    const { draftChapters, insertChapters } = await vite.ssrLoadModule("/src/chapter-draft.tsx");
    const sections = draftChapters([
      { start: 0, end: 4, text: "So, the opening shot tells the story." },
      { start: 23, end: 27, text: "Lighting and color correction." },
    ], 20, 30);
    assert.deepEqual(sections, [{ at: 0, name: "The opening shot tells the story" }, { at: 23, name: "Lighting and color correction" }]);
    assert.equal(insertChapters(project, sections.slice(0, 1), true).clips.filter((clip) => clip.text).length, 1);

    const { updateSharedTextStyle, linkTitleStyle } = await vite.ssrLoadModule("/src/shared-text-styles.tsx");
    const style = { id: "id", name: "Captions", color: "#ffffff", fontSize: 7 };
    const title = linkTitleStyle({ ...newClip(titles, 0), text: "caption word", caption: true, length: 1 }, style);
    const styledProject = updateSharedTextStyle({
      ...project, clips: [title], sequences: [{ id: "seq", name: "Alt", tracks: [titles], clips: [{ ...title, id: "alt" }] }],
    }, { ...style, color: "#68ffaa", visual: { align: "right" } });
    assert.equal(styledProject.clips[0].color, "#68ffaa");
    assert.equal(styledProject.sequences[0].clips[0].textVisual.align, "right");
    const { nudgeCaptions, editCaptionText } = await vite.ssrLoadModule("/src/subtitles.ts");
    assert.equal(nudgeCaptions(styledProject, new Set([title.id]), 5).clips[0].start, 5 / project.fps);
    assert.equal(editCaptionText({ ...title, wordTiming: [{ start: 0, end: .4, text: "caption" }] }, "changed").wordTiming, undefined);

    const { speechSentences } = await vite.ssrLoadModule("/src/speech-edit.ts");
    const cues = speechSentences([{ start: 0, end: 1, text: "th— the idea", words: [
      { start: 0, end: .12, text: "th—" }, { start: .22, end: .42, text: "the" }, { start: .5, end: .9, text: "idea" },
    ] }], 1);
    assert.equal(cues[0].words[0].suggestion, "False start");
  }
  {
    const { refitLayout } = await vite.ssrLoadModule("/src/layout-refit.ts");
    const title = { ...newClip(titles, 0), y: 42, x: 35, fontSize: 12, text: "This long line must fit the portrait preview" };
    const slot = { ...first, templateSlot: { name: "Camera" }, fit: "cover" };
    const portrait = refitLayout({ ...project, width: 1920, height: 1080, clips: [title, slot] }, 1080, 1920);
    assert.equal(portrait.width, 1080);
    assert.equal(portrait.clips[1].fit, "blur");
    assert.ok(portrait.clips[0].fontSize < 12 && portrait.clips[0].y < 31);
  }
  {
    const { applyQuickMotion, hitDelay } = await vite.ssrLoadModule("/src/quick-motion.ts");
    const visual = new Set([first.id]);
    const snapZoom = applyQuickMotion(project, visual, "snap", 0).clips[0].motions[0];
    assert.deepEqual(snapZoom.options, { size: 130 });
    assert.equal(snapZoom.ease, "Out");
    const shake = applyQuickMotion({ ...project, markers: [{ id: "hit", at: 1.5, name: "Hit", color: "#FFFFFF" }] },
      visual, "shakeHeavy", 1.43).clips[0].motions[0];
    assert.equal(shake.delay, 1.5);
    assert.equal(shake.options.blur, 12);
    assert.equal(hitDelay({ ...first, start: 2 }, .5, 2.35, 30, [2.4]), .4);
    const stills = { ...project, assets: [{ ...asset, kind: "image", audio: false }] };
    assert.equal(applyQuickMotion(stills, visual, "kenBurns", 0).clips[0].motions[0].options.dir, "Right");
  }
  project.markers = [{ id: "one", at: 0, name: "Intro", color: "#FFFFFF" },
    { id: "two", at: 65.4, name: "Part\nTwo", color: "#FFFFFF" }];

  assert.deepEqual(matchCanvas(asset, 30), { width: 3840, height: 2160, fps: 24, matchFirstClip: undefined });
  assert.equal(parseTimecode("01:02:03:24", 30), 3723.8);
  assert.equal(parseTimecode("00:00:01:30", 30), undefined);
  assert.equal(chaptersFromMarkers(project.markers), "00:00 Intro\n01:05 Part Two");

  assert.equal(cutTime(project, 2, 1), 4);
  assert.equal(cutTime(project, 6, -1), 4);
  assert.equal(nudgeClips(project, new Set([first.id]), "move", 1), project);
  assert.equal(nudgeClips(project, new Set([first.id, second.id]), "move", 10).clips[0].start, 10 / project.fps);
  assert.equal(nudgeClips(project, new Set([first.id, second.id]), "move", 1).clips[1].transition.from, first.id);
  const nudgedHead = nudgeClips(project, new Set([first.id]), "head", 10).clips[0];
  assert.equal(nudgedHead.start, 10 / project.fps);
  assert.equal(nudgedHead.source, 2 + 10 / project.fps);
  assert.ok(Math.abs(endOf(nudgeClips(project, new Set([second.id]), "tail", -10).clips[1]) - (8 - 10 / project.fps)) < 0.00001);
  assert.equal(nudgeClips(project, new Set([bed.id]), "move", 1).clips[2].start, 1 / project.fps);
  const locked = { ...project, tracks: [titles, { ...video, locked: true }, audio] };
  assert.equal(nudgeClips(locked, new Set([first.id]), "head", 1), locked);
  const byId = (timeline, id) => timeline.clips.find((clip) => clip.id === id);
  assert.equal(byId(deleteClips(project, new Set([first.id]), true), second.id).start, 0);
  const independent = { ...project, tracks: [{ ...video, ripple: false }, audio] };
  assert.equal(byId(deleteClips(independent, new Set([first.id]), true), second.id).start, 4);
  assert.equal(byId(deleteClips(project, new Set([first.id]), true), bed.id), bed);
  const pair = sourcePatchClips({ ...first, id: "patch", start: 4 }, asset, audio, "right");
  assert.equal(pair[0].volume, 0);
  assert.equal(pair[1].audioStrip.channel, "right");
  assert.equal(pair[0].linkId, pair[1].linkId);
  assert.equal(pair[1].trackId, audio.id);
  const patched = placeSourceOnTrack(project, pair, false);
  assert.equal(byId(patched, second.id).start, 8);
  assert.equal(byId(patched, pair[1].id).source, first.source);
  const linkSelection = new Set([pair[0].id]);
  const splitPair = splitAt(patched, 6, linkSelection);
  assert.equal(splitPair.right.length, 2);
  const [pictureTail, audioTail] = splitPair.right.map((id) => byId(splitPair.project, id));
  assert.equal(pictureTail.linkId, audioTail.linkId);
  assert.notEqual(pictureTail.linkId, pair[0].linkId);
  const lockedPatch = { ...patched, tracks: patched.tracks.map((track) => track.id === audio.id ? { ...track, locked: true } : track) };
  assert.equal(splitAt(lockedPatch, 6, linkSelection).project, lockedPatch);
  assert.equal(deleteClips(lockedPatch, linkSelection, false), lockedPatch);
  assert.ok(pair.every(({ id }) => !byId(deleteClips(patched, linkSelection, false), id)));
  assert.ok(pair.every(({ id }) => !byId(setClipLinks(patched, linkSelection, false), id).linkId));
  const syncProject = { ...project, tracks: project.tracks.map((track) => track.id === audio.id ? { ...track, syncLock: true } : track) };
  const syncInserted = placeSourceOnTrack(syncProject, { ...first, id: "insert", start: 4 }, false);
  assert.ok(syncInserted.clips.some((clip) => clip.trackId === audio.id && clip.start === 8 && clip.source === 4));
  const rippleSync = deleteClips(syncProject, new Set([first.id]), true);
  assert.equal(byId(rippleSync, bed.id).start, 0);
  assert.equal(byId(rippleSync, bed.id).source, 4);
  assert.equal(byId(rippleSync, bed.id).length, 4);
  const rolled = advancedTrim(project, new Set([second.id]), "roll", 15);
  assert.equal(endOf(byId(rolled, first.id)), 4.5);
  assert.equal(byId(rolled, second.id).start, 4.5);
  assert.equal(byId(rolled, second.id).source, 0.5);
  assert.equal(endOf(byId(rolled, second.id)), 8);
  assert.ok(byId(rolled, second.id).transition);
  const third = { ...newClip(video, 8, asset), length: 3 };
  const slide = advancedTrim({ ...project, clips: [...project.clips, third] }, new Set([second.id]), "slide", 15);
  assert.equal(byId(slide, second.id).start, 4.5);
  assert.equal(byId(slide, second.id).source, 0);
  assert.equal(byId(slide, third.id).start, 8.5);
  const slipped = advancedTrim(project, new Set([first.id]), "slip", -30);
  assert.equal(byId(slipped, first.id).source, 1);
  assert.equal(byId(slipped, first.id).start, first.start);
  assert.throws(() => advancedTrim(project, new Set([second.id]), "roll", -15), /source handles/);
  const rippled = advancedTrim(project, new Set([first.id]), "ripple-tail", -30);
  assert.equal(byId(rippled, second.id).start, 3);
  assert.equal(byId(rippled, bed.id).start, 0);
  const joined = styleSelectedCuts(project, new Set([first.id, second.id]),
    [{ kind: "dissolve", duration: 0.6 }, { kind: "wipe", duration: 1 }], () => 0.9);
  assert.equal(byId(joined.project, second.id).transition.kind, "wipe");
  const copied = transferKeyframes(second, first.keys, 0.5, 0.5, project.fps);
  assert.deepEqual(copied.keys.map(({ at }) => at), [0.5, 2.5]);
  const ranges = { start: 1, end: 3 };
  const fitted = fourPointEdit(project, { ...newClip(video, 0, asset), id: "fit", length: 6, source: 2 }, ranges, "fit");
  assert.equal(byId(fitted, "fit").rate, 3);
  assert.equal(byId(fitted, "fit").length, 2);
  const replaced = fourPointEdit(project, { ...newClip(video, 0, asset), id: "cut", length: 1 }, ranges, "ripple");
  assert.equal(byId(replaced, second.id).start, 3);

  const { parseExportProfile } = await vite.ssrLoadModule("/src/export-variants.ts");
  const profile = { id: "preset", name: "Review", format: "prores", size: "custom", fps: "24",
    quality: "high", width: "1920", height: "1080", bitrate: "" };
  assert.equal(parseExportProfile(profile).format, "prores");
  assert.throws(() => parseExportProfile({ ...profile, width: "1919" }), /unsupported/);
  const { captureClipPreset, applyClipPreset, parseClipPreset } = await vite.ssrLoadModule("/src/clip-presets.ts");
  const style = captureClipPreset({ ...first, look: "blue", effects: ["glow"],
    motions: [{ id: "a001", asset: "external", speed: 2 }] }, "video", "Night", "Grade", ["cool"], ["contrast", "strength"]);
  assert.equal(style.style.motions[0].asset, undefined);
  const loaded = parseClipPreset(JSON.parse(JSON.stringify(style)));
  const styled = applyClipPreset({ ...second, length: 2 }, loaded, { contrast: 32, strength: 48 });
  assert.equal(styled.assetId, second.assetId);
  assert.equal(styled.source, second.source);
  assert.equal(styled.keys[1].at, 2);
  assert.equal(styled.contrast, 32);
  assert.equal(styled.motions[0].strength, 48);
  assert.throws(() => parseClipPreset({ ...loaded, style: { ...loaded.style, effects: ["url(file://a)"] } }), /unsupported/);
  const { splitDetectedShots } = await vite.ssrLoadModule("/src/visual-analysis.tsx");
  const cutProject = { ...project, clips: [{ ...first, rate: 2 }] };
  const shots = splitDetectedShots(cutProject, cutProject.clips[0], asset, [2, 4], true);
  assert.equal(shots.count, 2);
  assert.deepEqual(shots.project.assets.filter((item) => item.initialRange).map((item) => item.initialRange),
    [{ start: 2, end: 4 }, { start: 4, end: 6 }, { start: 6, end: 10 }]);
  assert.equal(newClip(video, 0, shots.project.assets.at(-1)).length, 4);
  const { fillTemplateSlot, makeProjectTemplate } = await vite.ssrLoadModule("/src/project-templates.ts");
  const { socialSafeZones } = await vite.ssrLoadModule("/src/safe-zones.ts");
  for (const platform of ["shorts", "reels", "tiktok"]) {
    const branded = makeProjectTemplate("ad", 30, "", platform);
    assert.deepEqual([branded.width, branded.height], [1080, 1920]);
    for (const item of branded.clips.filter(({ text }) => text)) {
      const zone = socialSafeZones[platform];
      assert.ok(item.y + item.fontSize / 2 < 50 - zone.bottom);
      assert.ok(item.y - item.fontSize / 2 > zone.top - 50);
      assert.ok(item.x < 50 - zone.right);
    }
  }
  const { poseAt } = await vite.ssrLoadModule("/src/model.ts");
  const eased = { ...first, x: 0, keys: [{ at: 4, x: 100, y: 20, curves: { x: [0, 0] } }] };
  assert.equal(poseAt(eased, 2).x, 12.5);
  assert.equal(poseAt(eased, 2).y, 10);
  const section = sliceClip(eased, .5, 2.5);
  for (const point of [0, .25, 1, 1.8, 2.5]) {
    assert.ok(Math.abs(poseAt(section, point).x - poseAt(eased, point + .5).x) < 1e-7);
  }

  const ad = makeProjectTemplate("ad", 30, "Launch video");
  const slots = ad.clips.filter((item) => item.templateSlot);
  assert.equal(slots.length, 4);
  assert.equal(endOf(slots.at(-1)), 15);
  const animation = [{ at: 0, x: 8 }];
  const filled = fillTemplateSlot({ ...slots[1], keys: animation }, asset, { start: 2, end: 5 });
  assert.equal(filled.length, 6);
  assert.equal(filled.source, 2);
  assert.equal(filled.rate, 0.5);
  assert.deepEqual(filled.keys, animation);
  const qa = checkCaptions({ ...project, clips: [
    { ...newClip(titles, 0), caption: true, text: "A long line that is difficult to read in one second", length: 1 },
    { ...newClip(titles, 0.5), caption: true, text: "Overlap", length: 1 },
    { ...newClip(titles, 2), caption: true, text: "", length: 1 },
  ] }, [{ text: "Missing dialogue", start: 3, end: 4 }]);
  assert.deepEqual(qa.map((issue) => issue.kind), ["Fast reading", "Long line", "Overlap", "Missing caption", "Missing caption"]);
  const cue = { ...newClip(titles, 0), caption: true, text: "Four short words here", length: 0.5 };
  const captionFormat = formatCaptions({ ...project, clips: [first, cue, { ...newClip(titles, 1.5), caption: true, text: "Next cue", length: 1 }] }, 12, 10, new Set([cue.id]));
  assert.equal(captionFormat.count, 1);
  assert.equal(captionFormat.tooFast, 1);
  assert.equal(captionFormat.project.clips[1].text, "Four short\nwords here");
  assert.equal(captionFormat.project.clips[1].length, 1.5);

  const paired = dissolveCuts(project, new Set([first.id, second.id]));
  assert.equal(paired.count, 1);
  assert.equal(paired.project.clips[1].transition.duration, 0.6);
  assert.equal(paired.project.clips[1].start, second.start);
  assert.equal(dissolveCuts(project, new Set([first.id])).count, 0);
  assert.equal(dissolveCuts(locked, new Set([first.id, second.id])).count, 0);

  const { addMediaBin, defaultLibraryFilter, libraryMatches, removeMediaBin, renameMediaBin } =
    await vite.ssrLoadModule("/src/media-library.ts");
  const parent = addMediaBin(project, " Camera  ");
  const child = addMediaBin(parent.project, "Selects", parent.id);
  const favorite = { ...asset, organization: { binId: child.id, rating: 5, favorite: true, addedAt: 1760000000000 } };
  const organized = { ...child.project, assets: [favorite, { ...asset, id: "other", height: 480 }] };
  assert.deepEqual(libraryMatches(organized.assets, organized.bins,
    { ...defaultLibraryFilter, bin: parent.id, favorites: true, rating: 4, resolution: 1080 }), [favorite]);
  assert.deepEqual(libraryMatches(organized.assets, organized.bins,
    { ...defaultLibraryFilter, bin: "unfiled", resolution: 1080 }), []);
  assert.equal(addMediaBin({ ...parent.project, bins: [{ ...parent.project.bins[0], parentId: null }] }, "camera").id, undefined);
  assert.equal(renameMediaBin(organized, child.id, "Best shots").bins[1].name, "Best shots");
  const cleaned = removeMediaBin(organized, parent.id);
  assert.equal(cleaned.bins.length, 0);
  assert.equal(cleaned.assets[0].organization.binId, undefined);
  assert.equal(cleaned.assets[0].organization.rating, 5);

  const { compareProjectVersions } = await vite.ssrLoadModule("/src/project-versions.tsx");
  const revised = { ...project, clips: [{ ...first, start: 0.3, length: 3.7, volume: 90 }, bed] };
  assert.deepEqual(compareProjectVersions(revised, project, { path: [] }).map(({ kind }) => kind),
    ["Removed", "Moved", "Trimmed", "Edited"]);
  const sequence = { id: "new", name: "New sequence", tracks: [video], clips: [first] };
  assert.deepEqual(compareProjectVersions({ ...project, sequences: [sequence] }, project, { path: [], sequence: sequence.id })
    .map(({ kind }) => kind), ["Added"]);
  const soloed = renderClips({ ...project, tracks: [titles, video, { ...audio, solo: true }] });
  assert.equal(soloed.find(({ clip }) => clip.id === first.id).track.hidden, false);
  assert.equal(soloed.find(({ clip }) => clip.id === first.id).track.muted, true);
  assert.equal(soloed.find(({ clip }) => clip.id === bed.id).track.muted, false);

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

  const laidOut = { ...project, clips: [{ ...first, start: 3 }, { ...second, start: 9, transition: undefined },
    { ...bed, start: 4, length: 1 }] };
  const tidy = tidyTimeline(laidOut);
  assert.deepEqual(tidy.clips.map(({ start }) => start), [0, 4, 1]);
  assert.deepEqual(tidy.tracks.map(({ id }) => id), [video.id, audio.id]);
  const tidyLocked = tidyTimeline({ ...laidOut, tracks: [titles, { ...video, locked: true }, audio] });
  assert.deepEqual(tidyLocked.clips.map(({ start }) => start), [3, 9, 4]);

  const { clipboardMedia, resolveClipboardMedia, insertClips } = await vite.ssrLoadModule("/src/sequences.ts");
  const alternate = { ...asset, id: "alternate", path: "a different camera.webm", organization: { binId: "original bin", rating: 4 } };
  const dragCopy = { ...first, assetId: alternate.id, transition: { matteAsset: asset.id } };
  assert.deepEqual(clipboardMedia([dragCopy], [asset, alternate]), [asset, alternate]);
  const destination = { ...emptyProject(), assets: [{ ...alternate, path: "a name collision.webm" }] };
  const bundle = { clips: [dragCopy], tracks: [video], assets: [asset, alternate] };
  const resolved = resolveClipboardMedia(destination, bundle, () => "new-asset");
  assert.equal(resolved.clips[0].assetId, "new-asset");
  assert.equal(resolved.assets.find(({ id }) => id === "new-asset").organization.binId, undefined);
  const otherTimeline = insertClips(destination, { ...bundle, clips: resolved.clips }, 1, () => "new-clip");
  assert.equal(otherTimeline.added[0].start, 1);
  assert.equal(otherTimeline.added[0].assetId, "new-asset");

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
  const { recordEdit, redoEdit, restoreHistory, saveHistory, undoEdit } = await vite.ssrLoadModule("/src/project-history.ts");
  let history = { past: [], current: project, future: [] };
  for (let i = 0; i < 160; i++) history = recordEdit(history, (p) => ({ ...p, name: `Take ${i + 1}` }));
  assert.equal(history.past.length, 160);
  history = undoEdit(undoEdit(history));
  const packed = JSON.parse(JSON.stringify(saveHistory(history)));
  assert.equal(packed.assets.length, 1);
  assert.equal(packed.clips.length, project.clips.length);
  const reopened = restoreHistory(JSON.parse(JSON.stringify(history.current)), packed);
  assert.equal(undoEdit(reopened).current.name, "Take 157");
  assert.equal(redoEdit(reopened).current.name, "Take 159");
  assert.equal(recordEdit(reopened, (p) => ({ ...p, name: "Alternate edit" })).future.length, 0);
  const corrupt = { ...packed, past: [{ ...packed.past[0], assets: [999] }] };
  assert.equal(restoreHistory(project, corrupt).past.length, 0);

  const { speechSentences, pauseCuts, sentenceBlocks, trimSpeech, reorderSpeech, changeSentenceOrder } =
    await vite.ssrLoadModule("/src/speech-edit.ts");
  const sentences = speechSentences([
    { start: 0, end: 1.4, text: "um first first", words: [
      { start: 0.1, end: 0.25, text: "Um," }, { start: 0.4, end: 0.65, text: "first" }, { start: 0.72, end: 1.1, text: "first" },
    ] },
    { start: 2, end: 3.5, text: "Second" },
  ], 1);
  assert.deepEqual(sentences[0].words.map(({ suggestion }) => suggestion), ["Filler", undefined, "Repeat"]);
  assert.deepEqual(pauseCuts([{ start: 1, end: 3 }], 2, 0.2), [{ start: 0.6, end: 1.4 }]);
  const blocks = sentenceBlocks(sentences, first.length, project.fps);
  assert.equal(blocks.length, 2);
  const ordered = changeSentenceOrder(["0", "1"], "1", "0");
  const remixed = reorderSpeech(project, first, blocks, ordered);
  assert.equal(remixed.clips[0].source, first.source + blocks[1].start);
  assert.equal(endOf(remixed.clips[1]), endOf(first));
  assert.equal(remixed.clips[2].transition.from, remixed.clips[1].id);

  const voiced = { ...newClip(titles, 0), caption: true, length: 4, text: "Keep um words", wordTiming: [
    { start: 0.1, end: 0.8, text: "Keep" }, { start: 1.25, end: 1.6, text: "um" },
    { start: 2.3, end: 3.1, text: "words" },
  ] };
  const timeline = { ...project, clips: [...project.clips, voiced], rangeIn: 3, rangeOut: 7 };
  const tightened = trimSpeech(timeline, first, [{ start: 1, end: 2 }, { start: 6, end: 8 }]);
  assert.equal(tightened.clips.find(({ id }) => id === second.id).start, 3);
  assert.equal(tightened.clips.find(({ id }) => id === second.id).transition.from, tightened.clips[1].id);
  assert.deepEqual(captionClips(tightened).map(({ text }) => text), ["Keep", "words"]);
  assert.equal(tightened.rangeIn, 2);
  assert.equal(tightened.rangeOut, 6);
  assert.throws(() => trimSpeech({ ...timeline, tracks: [video, { ...audio, locked: true }, titles] },
    first, [{ start: 1, end: 2 }]), /Unlock tracks/);
  assert.throws(() => trimSpeech(timeline, first, [{ start: 0, end: 4 }]), /Leave at least one frame/);
  assert.equal(timeline.clips[0], first);
  const { reframeClip, reframeSourcePoint } = await vite.ssrLoadModule("/src/reframe.ts");
  const centered = { ...first, keys: [], fit: "contain" };
  assert.deepEqual(reframeSourcePoint(centered, asset, 1920, 1080, 20, 10), { x: 20, y: 10 });
  assert.throws(() => reframeSourcePoint(centered, asset, 1080, 1920, 0, 45), /inside the footage/);
  const portrait = reframeClip(centered, asset, [{ at: 0, x: 0, y: 0 }, { at: 1, x: 49, y: 10 }], 1080, 1920);
  assert.equal(portrait.fit, "contain");
  assert.ok(Math.abs(portrait.scale - 316.04938271604937) < 0.00001);
  assert.equal(portrait.keys[1].y, 0);
  assert.ok(portrait.keys[1].x < 0);
  assert.ok(Math.abs(portrait.keys[1].x) <= (1920 / 1080 * 16 / 9 - 1) * 50);
  console.log("Blueprint project, history, source edits, subtitles, speech, and reframe checks passed.");
} finally {
  await vite.close();
}
