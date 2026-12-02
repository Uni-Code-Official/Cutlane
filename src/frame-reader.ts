import { mediaUrl } from "./desktop";
import { paintChroma } from "./chroma";
import { frameClock, frameHistoryNeeded, frameType, paintFrameEffects, resetMemory } from "./frame-effects";
import type { Asset, Clip } from "./model";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function waitForMedia(element: HTMLMediaElement, event: string, signal: AbortSignal) {
  return new Promise<void>((resolve,reject) => {
    const remove = () => {
      clearTimeout(timeout);
      element.removeEventListener(event,ready);
      element.removeEventListener("error",failed);
      signal.removeEventListener("abort",failed);
    };
    const ready = () => { remove(); resolve(); };
    const failed = () => { remove(); reject(new Error("Could not decode the preset source frame.")); };
    const timeout = setTimeout(failed,20000);
    element.addEventListener(event,ready,{once:true});
    element.addEventListener("error",failed,{once:true});
    signal.addEventListener("abort",failed,{once:true});
    if (signal.aborted) failed();
  });
}

function reader(asset: Asset, signal: AbortSignal) {
  const url = mediaUrl(asset.path);
  if (!url) throw new Error("Preset source media is offline.");
  if (asset.kind === "image") {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    const decoded = image.decode();
    return { source: image, async seek() { await decoded; }, dispose() { image.removeAttribute("src"); } };
  }
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto";
  video.crossOrigin = "anonymous";
  const decoded = waitForMedia(video,"loadeddata",signal);
  video.src = url;
  return {
    source: video,
    async seek(time: number) {
      await decoded;
      const target = Math.max(0,Math.min(time,video.duration-.001));
      if (Math.abs(target-video.currentTime) < .001 && !video.seeking) return;
      const sought = waitForMedia(video,"seeked",signal);
      video.currentTime = target;
      await sought;
    },
    dispose() { video.removeAttribute("src"); video.load(); },
  };
}

function draw(ctx: Context, picture: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, fit: string) {
  const [iw,ih] = picture instanceof HTMLVideoElement ? [picture.videoWidth,picture.videoHeight]
    : picture instanceof HTMLImageElement ? [picture.naturalWidth,picture.naturalHeight] : [picture.width,picture.height];
  const {width:w,height:h} = ctx.canvas;
  ctx.clearRect(0,0,w,h);
  if (!iw || !ih) return;
  if (fit === "stretch") { ctx.drawImage(picture,0,0,w,h); return; }
  const scale = (fit === "cover" ? Math.max : Math.min)(w/iw,h/ih);
  ctx.drawImage(picture,(w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale);
}

export function makeFrameReader(asset: Asset, assets: Asset[], width: number, height: number, fps: number, size: number) {
  const abort = new AbortController();
  const primary = reader(asset,abort.signal);
  const mapReaders = new Map<string,ReturnType<typeof reader>>();
  const maps = new Map<string,ImageData>();
  const picture = document.createElement("canvas");
  const factor = Math.min(1,size/Math.max(width,height));
  picture.width = Math.max(1,Math.round(width*factor)); picture.height = Math.max(1,Math.round(height*factor));
  const context = picture.getContext("2d",{willReadFrequently:true})!;
  const map = document.createElement("canvas");
  map.width = picture.width; map.height = picture.height;
  const mapContext = map.getContext("2d",{willReadFrequently:true})!;
  const keyed = document.createElement("canvas");
  let memory = resetMemory();

  async function drawSource(clip: Clip, ids: string[], time: number) {
    await primary.seek(clip.source + frameClock(ids,time,fps)*clip.rate);
    let source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement = primary.source;
    if (clip.chromaKey) {
      paintChroma(keyed,primary.source,clip.chromaKey,size);
      source = keyed;
    }
    draw(context,source,clip.fit);
  }

  return {
    picture,
    async paint(clip: Clip, time: number, prepareHistory = false) {
      const ids = clip.effects.filter(frameType);
      const activeAssets = new Set(ids.map(id=>clip.frameInputs?.[id]?.asset));
      for (const [id,input] of mapReaders) {
        if (!activeAssets.has(id)) { input.dispose(); mapReaders.delete(id); }
      }
      time = Math.max(0,Math.min(time,clip.length-1/(fps*4)));
      if (prepareHistory && frameHistoryNeeded(ids) && (memory.previous.length === 0 || memory.at === undefined || time < memory.at || time-memory.at > .20)) {
        memory=resetMemory();
        for (let n=7;n>=1;n--) {
          const at = time-n/fps;
          if (at<0) continue;
          await drawSource(clip,ids,at);
          paintFrameEffects(context,ids,clip.frameInputs,maps,at,memory,fps);
        }
      }
      await drawSource(clip,ids,time);
      maps.clear();
      for (const id of ids) {
        const assetId = clip.frameInputs?.[id]?.asset;
        const auxiliary = assets.find((item)=>item.id===assetId && item.kind!=="audio");
        if (!auxiliary) continue;
        let input = mapReaders.get(auxiliary.id);
        if (!input) { input=reader(auxiliary,abort.signal); mapReaders.set(auxiliary.id,input); }
        await input.seek(time);
        draw(mapContext,input.source,"stretch");
        maps.set(id,mapContext.getImageData(0,0,map.width,map.height));
      }
      paintFrameEffects(context,ids,clip.frameInputs,maps,time,memory,fps);
    },
    dispose() {
      abort.abort();
      primary.dispose();
      for (const input of mapReaders.values()) input.dispose();
    },
  };
}
