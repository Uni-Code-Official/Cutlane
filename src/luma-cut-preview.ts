import { useLayoutEffect, useRef, useState } from "react";
import type { LumaCut } from "./preset-cut-preview";

function mediaSize(source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement) {
  if (source instanceof HTMLImageElement) return [source.naturalWidth,source.naturalHeight];
  if (source instanceof HTMLVideoElement) return [source.videoWidth,source.videoHeight];
  return [source.width,source.height];
}

export function useLumaCut(cut: LumaCut | undefined, owner: string | undefined, progress: number, width: number, height: number) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [mask,setMask] = useState<string>();
  useLayoutEffect(() => {
    if (!cut || !owner || progress >= 1 || progress <= 0) {
      setMask(undefined);
      return;
    }
    const source = document.querySelector<HTMLElement>(`[data-view-key="${CSS.escape(owner)}"]`);
    if (!(source instanceof HTMLCanvasElement || source instanceof HTMLImageElement || source instanceof HTMLVideoElement)) {
      setMask(undefined);
      return;
    }
    const draw = () => {
      const [mw,mh] = mediaSize(source);
      if (!mw || !mh || source instanceof HTMLVideoElement && source.readyState < 2) return;
      const output = canvas.current ?? (canvas.current = document.createElement("canvas"));
      const ratio = Math.min(1,192/Math.max(width,height));
      const w = Math.round(width*ratio), h = Math.round(height*ratio);
      if (output.width !== w || output.height !== h) { output.width=w; output.height=h; }
      const ctx = output.getContext("2d",{ willReadFrequently:true });
      if (!ctx) return;
      const style = window.getComputedStyle(source);
      const fit = style.objectFit === "contain" ? Math.min : Math.max;
      const factor = fit(w/mw,h/mh);
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.translate(w/2,h/2);
      if (style.transform !== "none") {
        const matrix = new DOMMatrixReadOnly(style.transform);
        const sx = w / (parseFloat(style.width) || w), sy = h / (parseFloat(style.height) || h);
        ctx.transform(matrix.a,matrix.b * sy/sx,matrix.c * sx/sy,matrix.d,matrix.e * sx,matrix.f * sy);
      }
      try {
        ctx.drawImage(source,-mw*factor/2,-mh*factor/2,mw*factor,mh*factor);
      } finally {
        ctx.restore();
      }
      try {
        const raster = ctx.getImageData(0,0,w,h);
        for (let i=0;i<raster.data.length;i+=4) {
          const luma=(.2126*raster.data[i]+.7152*raster.data[i+1]+.0722*raster.data[i+2])/255;
          const threshold=.5+((cut.reverse?luma:1-luma)-.5)*cut.span;
          const alpha=Math.max(0,Math.min(1,(progress*(1+cut.soft)-threshold)/cut.soft));
          raster.data[i]=raster.data[i+1]=raster.data[i+2]=0;
          raster.data[i+3]=Math.round(255*(cut.blend*progress+(1-cut.blend)*alpha));
        }
        ctx.putImageData(raster,0,0);
        setMask(output.toDataURL());
      } catch {
        // A reloaded source may not expose pixels until the current frame has decoded.
        setMask(undefined);
      }
    };
    draw();
    ["load","loadeddata","seeked"].forEach((event)=>source.addEventListener(event,draw));
    return () => ["load","loadeddata","seeked"].forEach((event)=>source.removeEventListener(event,draw));
  },[cut,owner,progress,width,height]);
  return mask;
}
