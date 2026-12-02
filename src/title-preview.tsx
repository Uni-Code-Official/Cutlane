import { useLayoutEffect, useRef } from "react";
import type { Clip } from "./model";
import { paintAdvancedTitle, type TitleTiming } from "./title-canvas";

export function TitlePreview({ clip, time, width, height, timing, quality }: {
  clip: Clip; time: number; width: number; height: number; timing: TitleTiming; quality: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(1, (quality === "Full" ? 1640 : 960) / Math.max(width,height));
  const w = Math.max(2, Math.round(width * scale));
  const h = Math.max(2, Math.round(height * scale));
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0,0,w,h);
    paintAdvancedTitle(ctx,clip,time,timing);
  }, [clip,time,w,h,timing]);
  return <canvas ref={ref} className="viewer-layer viewer-title-canvas" width={w} height={h}
    data-title-style={clip.textVisual?.animation?.id} aria-hidden="true" />;
}
