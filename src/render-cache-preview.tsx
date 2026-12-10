import { useEffect, useRef } from "react";

export function RenderCachePreview({ url, time, fps, rate, failed }: {
  url: string; time: number; fps: number; rate: number; failed: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const failure = useRef(failed);
  failure.current = failed;
  useEffect(() => {
    const player = video.current;
    if (!player || player.readyState === 0) return;
    player.playbackRate = rate;
    if (Math.abs(player.currentTime - time) > Math.max(.15, 3 / fps)) player.currentTime = time;
  }, [time, fps, rate]);
  return <video className="cached-program" ref={video} src={url} aria-label="Rendered program preview" playsInline
    onLoadedMetadata={(event) => {
      const player = event.currentTarget;
      player.currentTime = time;
      player.playbackRate = rate;
      void player.play().catch(() => failure.current());
    }} onError={() => failure.current()} />;
}
