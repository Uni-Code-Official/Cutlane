import { useLayoutEffect, useRef, useState } from "react";
import type { LumaCut } from "./preset-cut-preview";
import { maskAlphaAt, type Mask } from "./mask";

type Source = HTMLCanvasElement | HTMLImageElement | HTMLVideoElement;
type MatteInput = { url?: string; kind?: string; text?: string; shape?: Mask; duration?: number };
const isSource = (value: Element | null | undefined): value is Source =>
  value instanceof HTMLCanvasElement || value instanceof HTMLImageElement || value instanceof HTMLVideoElement;

function mediaSize(source: Source) {
  if (source instanceof HTMLImageElement) return [source.naturalWidth, source.naturalHeight];
  if (source instanceof HTMLVideoElement) return [source.videoWidth, source.videoHeight];
  return [source.width, source.height];
}

const ease = (p: number) => p * p * (3 - 2 * p);
const expand = (size: number, p: number) => p < .64
  ? 1 + (size - 1) * ease(p / .64)
  : size + (200 - size) * ease((p - .64) / .36);

export function useLumaCut(cut: LumaCut | undefined, owner: string | undefined,
  progress: number, width: number, height: number, input: MatteInput) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const media = useRef<HTMLImageElement | HTMLVideoElement | undefined>(undefined);
  const [mask, setMask] = useState<string>();
  const url = input.url;
  const kind = input.kind;

  useLayoutEffect(() => {
    if (!url || !cut) return;
    const asset = kind === "video" ? document.createElement("video") : new Image();
    if (asset instanceof HTMLVideoElement) {
      asset.muted = true;
      asset.playsInline = true;
      asset.preload = "auto";
    }
    asset.crossOrigin = "anonymous";
    media.current = asset;
    asset.src = url;
    return () => {
      media.current = undefined;
      asset.removeAttribute("src");
      if (asset instanceof HTMLVideoElement) asset.load();
    };
  }, [cut, url, kind]);

  useLayoutEffect(() => {
    if (!cut || progress >= 1 || progress <= 0) {
      setMask(undefined);
      return;
    }
    const vector = cut.source === "shape" || cut.source === "path";
    const letters = cut.source === "text";
    const asset = media.current;
    const original = owner ? document.querySelector(`[data-view-key="${CSS.escape(owner)}"]`) : null;
    const source = asset ?? (isSource(original) ? original : undefined);
    if (!vector && !letters && !source) {
      setMask(undefined);
      return;
    }
    const draw = () => {
      const output = canvas.current ?? (canvas.current = document.createElement("canvas"));
      const ratio = Math.min(1, (vector ? 120 : 192) / Math.max(width, height));
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (output.width !== w || output.height !== h) { output.width = w; output.height = h; }
      const ctx = output.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      const area = ctx.createImageData(w,h);
      try {
        if (letters) {
          const text = (input.text ?? "CUTLANE").trim().slice(0,40);
          const size = Math.min(.25*h, 1.53*w / Math.max(text.length,1));
          ctx.clearRect(0,0,w,h);
          ctx.fillStyle = "white";
          ctx.font = `700 ${Math.max(6,size*(.55+.55*progress))}px Arial, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text,w/2,h/2,w*.96);
        } else if (!vector && source) {
          const [mw,mh] = mediaSize(source);
          if (!mw || !mh || source instanceof HTMLVideoElement && source.readyState < 2) return;
          const style = asset ? undefined : window.getComputedStyle(source);
          const fit = !style || style.objectFit === "contain" ? Math.min : Math.max;
          const factor = fit(w/mw,h/mh);
          ctx.clearRect(0,0,w,h);
          ctx.save();
          ctx.translate(w/2,h/2);
          if (style && style.transform !== "none") {
            const matrix = new DOMMatrixReadOnly(style.transform);
            const sx = w / (parseFloat(style.width) || w), sy = h / (parseFloat(style.height) || h);
            ctx.transform(matrix.a,matrix.b*sy/sx,matrix.c*sx/sy,matrix.d,matrix.e*sx,matrix.f*sy);
          }
          try { ctx.drawImage(source,-mw*factor/2,-mh*factor/2,mw*factor,mh*factor); }
          finally { ctx.restore(); }
        }
        const alphaSource = ["alpha","tracked","logo"].includes(cut.source ?? "");
        const raster = vector ? undefined : ctx.getImageData(0,0,w,h);
        const shape = vector && input.shape ? [{
          ...input.shape, keys: [],
          width:expand(input.shape.width,progress),height:expand(input.shape.height,progress),
        }] : undefined;
        for (let pos=0; pos<w*h; pos++) {
          const i = pos*4;
          let value = 0;
          if (shape) value = maskAlphaAt(shape,0,(pos%w+.5)/w,(Math.floor(pos/w)+.5)/h,width,height);
          else if (raster) {
            const [r,g,b,a] = raster.data.subarray(i,i+4);
            value = alphaSource || letters ? a/255 : (.2126*r+.7152*g+.0722*b)*a/65025;
          }
          const threshold = .5 + ((cut.reverse ? value : 1-value)-.5)*cut.span;
          const alpha = Math.max(0,Math.min(1,(progress*(1+cut.soft)-threshold)/cut.soft));
          area.data[i+3] = Math.round(255*(cut.blend*progress+(1-cut.blend)*alpha));
        }
        ctx.putImageData(area,0,0);
        setMask(output.toDataURL());
      } catch {
        // The renderer can continue while a local source is being replaced or decoded.
        setMask(undefined);
      }
    };
    if (asset instanceof HTMLVideoElement && Number.isFinite(asset.duration)) {
      const at = Math.min(Math.max(0,asset.duration-.002),progress * (input.duration ?? 1));
      if (Math.abs(asset.currentTime-at) > .012 && !asset.seeking) asset.currentTime = at;
    }
    draw();
    const events = ["load","loadeddata","seeked"];
    events.forEach((event)=>source?.addEventListener(event,draw));
    return () => events.forEach((event)=>source?.removeEventListener(event,draw));
  }, [cut,owner,progress,width,height,url,input.text,input.shape,input.duration]);
  return mask;
}
