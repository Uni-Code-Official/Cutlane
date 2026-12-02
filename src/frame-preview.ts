import { useEffect, useRef, useState } from "react";
import { makeFrameReader } from "./frame-reader";
import type { Asset, Clip } from "./model";

export function useFramePreview(asset: Asset, assets: Asset[], clip: Clip, at: number, active: boolean,
  width: number, height: number, fps: number, playing: boolean) {
  const surface = useRef<HTMLCanvasElement>(null);
  const [ready,setReady] = useState(false);
  const state = useRef({ clip,at,playing });
  const wake = useRef<() => void>(() => {});
  const assetInputs = useRef(assets);
  state.current = { clip,at,playing };
  assetInputs.current = assets;
  useEffect(() => {
    setReady(false);
    const canvas = surface.current;
    if (!active || !canvas) return;
    const output = canvas.getContext("2d");
    if (!output) return;
    const renderer = makeFrameReader(asset,assetInputs.current,width,height,fps,480);
    canvas.width = renderer.picture.width; canvas.height = renderer.picture.height;
    let disposed = false, working = false, pending = false;
    async function render() {
      pending=true;
      if (working) return;
      working=true;
      while (pending && !disposed) {
        pending=false;
        const {clip,at,playing} = state.current;
        try {
          await renderer.paint(clip,at,!playing);
          if (disposed) break;
          output!.clearRect(0,0,canvas!.width,canvas!.height);
          output!.drawImage(renderer.picture,0,0);
          setReady(true);
        } catch {
          if (!disposed) setReady(false);
        }
      }
      working=false;
    }
    wake.current = () => { void render(); };
    wake.current();
    return () => {
      disposed=true;
      renderer.dispose();
      wake.current=()=>{};
    };
  },[active,asset,width,height,fps]);
  useEffect(()=>{ wake.current(); },[at,clip,playing]);
  return {surface,ready:active && ready};
}
