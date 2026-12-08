import { useEffect, useRef, useState, type RefObject } from "react";

export const previewRatio = (quality: string) => quality === "Half" ? .5 : quality === "Quarter" ? .25 : 1;
export const scaledPreview = (quality: string) => quality === "Half" || quality === "Quarter";

export function useScaledPicture(source: RefObject<HTMLMediaElement | null>, image: RefObject<HTMLImageElement | null>,
  active: boolean, ratio: number, width: number, height: number, url?: string) {
  const output = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const canvas = output.current;
    setReady(false);
    if (!canvas || !active || !url) return;
    const context = canvas.getContext("2d");
    const video = source.current instanceof HTMLVideoElement ? source.current : undefined;
    const picture = video ?? image.current;
    if (!picture || !context) return;
    let rendered = false, frame: number | undefined;
    const paint = () => {
      const nativeWidth = video?.videoWidth ?? image.current?.naturalWidth ?? 0;
      const nativeHeight = video?.videoHeight ?? image.current?.naturalHeight ?? 0;
      if (!nativeWidth || !nativeHeight || video && video.readyState < 2) return;
      const scale = Math.min(1, width * ratio / nativeWidth, height * ratio / nativeHeight);
      const w = Math.max(2, Math.round(nativeWidth * scale)), h = Math.max(2, Math.round(nativeHeight * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      context.clearRect(0, 0, w, h);
      context.drawImage(picture, 0, 0, w, h);
      if (!rendered) { rendered = true; setReady(true); }
    };
    const queue = () => {
      if (video?.requestVideoFrameCallback) frame = video.requestVideoFrameCallback(() => { paint(); queue(); });
    };
    picture.addEventListener("load", paint);
    picture.addEventListener("loadeddata", paint);
    picture.addEventListener("seeked", paint);
    if (video && !video.requestVideoFrameCallback) picture.addEventListener("timeupdate", paint);
    paint();
    queue();
    return () => {
      if (frame !== undefined) video?.cancelVideoFrameCallback(frame);
      for (const event of ["load", "loadeddata", "seeked", "timeupdate"]) picture.removeEventListener(event, paint);
    };
  }, [source, image, active, ratio, width, height, url]);
  return { output, ready: active && ready };
}
