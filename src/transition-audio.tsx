import { useEffect, useRef } from "react";
import { applyPreviewStrip, previewStrip, releasePreviewStrip } from "./audio-mix";
import type { Project, RenderClip } from "./model";

const whoosh = new URL("./transition-whoosh.wav", import.meta.url).href;

export function CutAudio({ entry, time, project, playing, rate }: {
  entry: RenderClip;
  time: number;
  project: Project;
  playing: boolean;
  rate: number;
}) {
  const element = useRef<HTMLAudioElement>(null);
  const cut = entry.cut!;
  const start = entry.clip.start - (cut.centered ? cut.duration / 2 : 0);
  const sourceLength = .56;
  const origin = start + (cut.duration - sourceLength) / 2;
  const from = Math.max(start, origin, entry.from);
  const to = Math.min(start + cut.duration, origin + sourceLength, entry.to);
  useEffect(() => {
    const audio = element.current;
    if (!audio) return;
    return () => { audio.pause(); releasePreviewStrip(audio); };
  }, []);
  useEffect(() => {
    const audio = element.current;
    if (!audio) return;
    if (!playing || rate <= 0 || time < from || time >= to || entry.track.muted || entry.track.hidden) {
      if (!audio.paused) audio.pause();
      return;
    }
    const at = Math.max(0, time - origin);
    const fade = Math.min(.035, (to - from) / 3);
    const gain = .32 * Math.min(1, (time - from) / fade, (to - time) / fade);
    const strip = previewStrip(project, { ...entry.clip, audioRole: "effects", audioStrip: undefined, audioAutomation: undefined },
      entry.track, entry.audioOwner);
    applyPreviewStrip(audio, gain * strip.left, gain * strip.right);
    audio.playbackRate = Math.max(.0625, Math.min(16, rate));
    if (audio.paused || Math.abs(audio.currentTime - at) > .095) audio.currentTime = at;
    if (audio.paused) void audio.play().catch(() => {});
  }, [entry, from, origin, playing, project, rate, time, to]);
  return <audio ref={element} src={whoosh} crossOrigin="anonymous" preload="auto" aria-hidden="true" />;
}
