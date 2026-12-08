import { useId, useLayoutEffect, useRef, useState } from "react";
import type { Clip } from "./model";
import { paintAdvancedTitle, type TitleTiming } from "./title-canvas";
import { previewRatio, scaledPreview } from "./preview-quality";
import { titleAnimation } from "./title-motion";

export function TitlePreview({ clip, time, width, height, timing, quality }: {
  clip: Clip; time: number; width: number; height: number; timing: TitleTiming; quality: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const effectId = useId();
  const [mask,setMask] = useState<string>();
  const backdrop = titleAnimation(clip.textVisual?.animation?.id)?.backdrop;
  const scale = scaledPreview(quality) ? previewRatio(quality) : quality === "Full" ? 1 : Math.min(1, 960 / Math.max(width,height));
  const w = Math.max(2, Math.round(width * scale));
  const h = Math.max(2, Math.round(height * scale));
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0,0,w,h);
    paintAdvancedTitle(ctx,clip,time,timing);
    if (backdrop) setMask(ref.current!.toDataURL());
  }, [clip,time,w,h,timing,backdrop]);
  return <>
    {!!backdrop && !!mask && <>
      <svg width="0" height="0" aria-hidden="true" className="filter-defs">
        <filter id={effectId} colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={backdrop === "water" ? ".012 .037" : ".018 .026"}
            numOctaves="2" seed={backdrop === "water" ? Math.floor(time*8)%25 : 3} result="ripples" />
          <feDisplacementMap in="SourceGraphic" in2="ripples" scale={backdrop === "prism" ? 18 : 11}
            xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="viewer-layer viewer-title-canvas" style={{
        maskImage:`url("${mask}")`,maskSize:"100% 100%",
        backdropFilter:backdrop === "frost" ? "blur(6px) saturate(.81)" : `url("#${effectId}") contrast(1.09)`,
      }} />
    </>}
    <canvas ref={ref} className="viewer-layer viewer-title-canvas" width={w} height={h}
      style={backdrop ? {opacity:backdrop === "frost" ? .38 : .27} : undefined}
      data-title-style={clip.textVisual?.animation?.id} aria-hidden="true" />
  </>;
}
