import { invoke } from "@tauri-apps/api/core";
import { renderClips, type Project } from "./model";
import { paintAdvancedTitle } from "./title-canvas";
import { titleTiming } from "./title-timing";

type FramePlan = { layer: number; clipId: string; origin: number; first: number; count: number };
export type ExportStart = { id: string; titles: FramePlan[] };

function equal(a: Uint8Array | undefined, b: Uint8Array) {
  return a?.length === b.length && a.every((byte,i) => byte === b[i]);
}

export async function prepareExportTitles(project: Project, start: ExportStart) {
  if (!start.titles.length) return;
  await document.fonts.ready;
  const canvas = typeof OffscreenCanvas === "undefined"
    ? Object.assign(document.createElement("canvas"), { width: project.width, height: project.height })
    : new OffscreenCanvas(project.width,project.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not start the text animation renderer.");
  const layers = renderClips(project);
  const empty = new Uint8Array(0);
  for (const plan of start.titles) {
    const item = layers.find(({ clip, track }) => track.kind === "text" && clip.id === plan.clipId && Math.abs(clip.start-plan.origin) < .000001);
    if (!item) throw new Error("An animated title is missing from the export timeline.");
    const timing = titleTiming(project,layers,item);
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

    for (let index=0;index<plan.count;index++) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      paintAdvancedTitle(ctx,item.clip,Math.max(0,(plan.first+index)/project.fps-plan.origin),timing);
      const png = "convertToBlob" in canvas
        ? await canvas.convertToBlob({ type:"image/png" })
        : await new Promise<Blob>((resolve,reject) => canvas.toBlob((image) => image
          ? resolve(image) : reject(new Error("The text animation frame could not be encoded."))));
      const frame = new Uint8Array(await png.arrayBuffer());
      const part = equal(previous,frame) ? empty : frame;
      if (batch.length >= 20 || bytes+part.length > 8*1024*1024) await flush();
      batch.push(part);
      bytes += part.length+4;
      previous = frame;
    }
    await flush();
  }
}
