import type { AnimationConfigWithData, AnimationItem } from "lottie-web";
import { opacityAt, poseAt, type Clip } from "./model";
import type { CanvasContext } from "./title-canvas";

export type LottieGraphic = {
  w: number; h: number; fr: number; ip: number; op: number; layers: unknown[];
  assets?: { layers?: unknown[]; p?: string; u?: string; e?: number }[];
  fonts?: { list?: { fPath?: string }[] };
  segments?: unknown[];
};

export function parseLottie(text: string): LottieGraphic {
  if (text.length > 3_000_000) throw new Error("Choose a Lottie JSON file under 3 MB.");
  const value = JSON.parse(text) as LottieGraphic;
  if (!value || typeof value !== "object" || !Array.isArray(value.layers) || !value.layers.length ||
      ![value.w, value.h].every((size) => Number.isInteger(size) && size > 0 && size <= 4096) ||
      ![value.fr, value.ip, value.op].every(Number.isFinite) || value.fr < 1 || value.fr > 120 ||
      value.op <= value.ip || lottieDuration(value) > 300) throw new Error("Choose a valid Lottie animation up to five minutes long.");
  if (value.segments?.length || value.fonts?.list?.some(({ fPath }) => fPath) || value.assets?.some((asset) =>
    asset.p !== undefined && (asset.u || asset.e !== 1 || !/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(asset.p)))) {
    throw new Error("Embed the animation’s image assets. Linked files, external fonts and streamed segments are unsupported.");
  }
  const layers = [...value.layers, ...(value.assets ?? []).flatMap((asset) => Array.isArray(asset.layers) ? asset.layers : [])];
  if (layers.length > 1200 || layers.some((layer) => !layer || typeof layer !== "object" ||
      "ty" in layer && (layer.ty === 6 || layer.ty === 15))) throw new Error("Choose a visual Lottie animation without audio or embedded video layers.");
  return value;
}

export function lottieDuration(data: LottieGraphic) { return (data.op - data.ip) / data.fr; }

export async function loadLottie(data: LottieGraphic, maximum = 1600) {
  data = parseLottie(JSON.stringify(data));
  const { default: player } = await import("lottie-web/build/player/lottie_light_canvas");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, maximum / Math.max(data.w, data.h));
  canvas.width = Math.max(1, Math.round(data.w * scale));
  canvas.height = Math.max(1, Math.round(data.h * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not initialize the Lottie canvas.");
  // A supplied canvas context is the renderer target in the absence of a wrapper element.
  const config = { renderer: "canvas", autoplay: false, loop: false, animationData: structuredClone(data),
    rendererSettings: { context, clearCanvas: true, dpr: 1 } } as AnimationConfigWithData<"canvas">;
  const animation: AnimationItem = player.loadAnimation(config);
  try {
    await new Promise<void>((resolve, reject) => {
      if (animation.isLoaded) { resolve(); return; }
      const finish = (error?: Error) => {
        clearTimeout(watchdog);
        animation.removeEventListener("DOMLoaded", ready);
        animation.removeEventListener("data_failed", failed);
        if (error) reject(error); else resolve();
      };
      const ready = () => finish();
      const failed = () => finish(new Error("The Lottie animation could not be rendered."));
      const watchdog = setTimeout(failed, 8000);
      animation.addEventListener("DOMLoaded", ready);
      animation.addEventListener("data_failed", failed);
    });
  } catch (error) { animation.destroy(); throw error; }
  return {
    paint(context: CanvasContext, clip: Clip, at: number) {
      animation.goToAndStop(Math.max(0, Math.min(animation.totalFrames - 1, (clip.source + at * clip.rate) * data.fr)), true);
      const { width, height } = context.canvas;
      const fit = Math.min(width / canvas.width, height / canvas.height);
      const w = canvas.width * fit, h = canvas.height * fit;
      const pose = poseAt(clip, at);
      context.save();
      context.translate(width * (.5 + pose.x / 100), height * (.5 + pose.y / 100));
      context.rotate(pose.rotation * Math.PI / 180);
      context.scale(pose.scale / 100, pose.scale / 100);
      context.globalAlpha = opacityAt(clip, at);
      context.drawImage(canvas, -w / 2, -h / 2, w, h);
      context.restore();
    },
    dispose() { animation.destroy(); canvas.width = 0; },
  };
}
