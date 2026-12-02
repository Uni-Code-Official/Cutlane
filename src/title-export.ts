import { effectStyleUsesAudio } from "./effect-styles";
import { makeSceneReader } from "./scene-reader";
import { cutScene } from "./preset-cut-preview";
import { makeFrameReader } from "./frame-reader";
import { invoke } from "@tauri-apps/api/core";
import { animationScale, opacityAt, poseAt, renderClips, type Project, type RenderClip } from "./model";
import { paintAdvancedTitle } from "./title-canvas";
import { titleTiming } from "./title-timing";
import { cutProgram, effectProgram, paintProgram, programCutWeight, programUsesAudio } from "./preset-programs";
import { audioAt, type ProgramAudio } from "./timeline-signal";

type FramePlan = { layer: number; clipId: string; origin: number; first: number; count: number; raster?: boolean };
export type ExportStart = { id: string; titles: FramePlan[] };

function equal(a: Uint8Array | undefined, b: Uint8Array) {
  return a?.length === b.length && a.every((byte,i) => byte === b[i]);
}

function drawOverlay(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  item: RenderClip, time: number, fps: number, audio?: ProgramAudio) {
  const { clip, cut, track } = item;
  const age = Math.max(0, Math.min(time, clip.length));
  const { width, height } = ctx.canvas;
  ctx.save();
  if (track.kind === "video") {
    const pose = poseAt(clip, age);
    const scale = pose.scale * animationScale(clip, age) / 100;
    ctx.translate(width * (.5 + pose.x / 100), height * (.5 + pose.y / 100));
    ctx.rotate(pose.rotation * Math.PI / 180);
    ctx.scale(scale * (clip.flipX ? -1 : 1), scale * (clip.flipY ? -1 : 1));
    ctx.translate(-width / 2, -height / 2);
    ctx.globalAlpha = opacityAt(clip, age);
    if (clip.crop) {
      const inset = clip.crop / 100;
      ctx.beginPath();
      ctx.rect(width * inset, height * inset, width * (1 - 2 * inset), height * (1 - 2 * inset));
      ctx.clip();
    }
  }
  for (const effect of clip.effects) {
    const program = effectProgram(effect);
    if (program) paintProgram(ctx, program, age, fps, 1, audio);
  }
  ctx.restore();
  const program = cutProgram(cut?.kind);
  if (program && cut) {
    const progress = time / cut.duration + (cut.centered ? .5 : 0);
    paintProgram(ctx, program, progress * cut.duration, fps, programCutWeight(progress), audio);
  }
}

export async function prepareExportTitles(project: Project, start: ExportStart) {
  if (!start.titles.length) return;
  await document.fonts.ready;
  const canvas = typeof OffscreenCanvas === "undefined"
    ? Object.assign(document.createElement("canvas"), { width: project.width, height: project.height })
    : new OffscreenCanvas(project.width,project.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not start the preset frame renderer.");
  const layers = renderClips(project);
  const empty = new Uint8Array(0);
  for (const plan of start.titles) {
    const item = layers.find(({ clip }) => clip.id === plan.clipId && Math.abs(clip.start-plan.origin) < .000001);
    if (!item) throw new Error("An animated preset is missing from the export timeline.");
    const timing = item.track.kind === "text" ? titleTiming(project,layers,item) : undefined;
    const rasterSource=plan.raster && project.assets.find((asset)=>asset.id===item.clip.assetId);
    if (plan.raster && !rasterSource) throw new Error("The source for a frame effect is offline.");
    const sceneMode=!plan.raster && cutScene(item.cut?.kind);
    const scene=sceneMode ? makeSceneReader(project,layers,item,720) : undefined;
    if(sceneMode && !scene) throw new Error("A transition source is offline.");
    const raster=rasterSource ? makeFrameReader(rasterSource,project.assets,canvas.width,canvas.height,project.fps,720) : undefined;
    const rasterAudio = item.clip.effects.some(effectStyleUsesAudio);
    const reactive = item.clip.effects.some((effect) => programUsesAudio(effectProgram(effect)))
      || programUsesAudio(cutProgram(item.cut?.kind));
    let previous: Uint8Array | undefined;
    let batch: Uint8Array[] = [];
    let bytes = 0;
    let offset = 0;

    async function flush() {
      if (!batch.length) return;
      const payload = new Uint8Array(bytes);
      const header = new DataView(payload.buffer);
      let cursor = 0;
      for (const frame of batch) {
        header.setUint32(cursor,frame.length,true);
        payload.set(frame,cursor+4);
        cursor += frame.length+4;
      }
      await invoke<void>("upload_title_frames",payload.buffer,{
        headers: {
          "x-cutlane-job": start.id,
          "x-cutlane-layer": String(plan.layer),
          "x-cutlane-offset": String(offset),
        },
      });
      offset += batch.length;
      batch = [];
      bytes = 0;
    }

    try {
      for (let index=0;index<plan.count;index++) {
        ctx.clearRect(0,0,canvas.width,canvas.height);
        const time = (plan.first + index) / project.fps - (raster ? 0 : plan.origin);
        if (raster) {
          await raster.paint(item.clip,time,false,rasterAudio ? audioAt(project,layers,time+plan.origin) : undefined,project.reduceClipMotion);
          ctx.drawImage(raster.picture,0,0,canvas.width,canvas.height);
        } else if (scene && item.cut && time >= (item.cut.centered ? -item.cut.duration/2 : 0) &&
            time < item.cut.duration*(item.cut.centered ? .5 : 1)) {
          await scene.paint(time+plan.origin);
          ctx.drawImage(scene.picture,0,0,canvas.width,canvas.height);
        } else if (item.track.kind === "text") paintAdvancedTitle(ctx,item.clip,Math.max(0,time),timing);
        else drawOverlay(ctx,item,time,project.fps,reactive ? audioAt(project,layers,time + plan.origin) : undefined);
        const png = "convertToBlob" in canvas
          ? await canvas.convertToBlob({ type:"image/png" })
          : await new Promise<Blob>((resolve,reject) => canvas.toBlob((image) => image
            ? resolve(image) : reject(new Error("The preset frame could not be encoded."))));
        const frame = new Uint8Array(await png.arrayBuffer());
        const part = equal(previous,frame) ? empty : frame;
        if (batch.length >= 20 || bytes+part.length > 8*1024*1024) await flush();
        batch.push(part);
        bytes += part.length+4;
        previous = frame;
      }
      await flush();
    } finally {
      raster?.dispose();
      scene?.dispose();
    }
  }
}
