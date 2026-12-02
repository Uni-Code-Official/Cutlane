import { Select } from "./select";
import type { Asset, Clip, CutTransition } from "./model";
import { createMask, shapes, type Shape } from "./mask";
import { cutVisual } from "./preset-cut-preview";

const assetFields: Record<string, string> = {
  asset:"Matte image or video", logo:"Logo with transparency", image:"Luma image or video",
  depth:"Depth map", subject:"Subject matte", sky:"Sky matte",
};

export function initialMatte(id: CutTransition["kind"], outgoing: Clip, incoming: Clip) {
  const model = cutVisual(id);
  if (model?.mode !== "luma") return {};
  if (model.source === "text") return { matteText:"CUTLANE" };
  if (model.source === "path" || model.source === "shape") {
    const shapes = [...(outgoing.masks ?? []),...(incoming.masks ?? [])];
    const existing = shapes.find((mask)=>mask.enabled && (model.source !== "path" || mask.shape === "custom"));
    if (existing) return { matteShape:existing };
    if (model.source === "shape") return { matteShape:createMask("diamond") };
  }
  return {};
}

export function TransitionMatteControls({ cut, model, assets, clips, incoming, change }: {
  cut: CutTransition; model: ReturnType<typeof cutVisual>; assets: Asset[]; clips: Clip[]; incoming:Clip;
  change: (matte: Pick<CutTransition, "matteAsset" | "matteText" | "matteShape">) => void;
}) {
  if (model?.mode !== "luma" || !model.source) return null;
  const method = model.source;
  if (method === "text") return <label className="field">
    <span>Mask text</span>
    <input type="text" maxLength={40} defaultValue={cut.matteText ?? "CUTLANE"}
      onBlur={(event)=>change({ matteText:event.currentTarget.value.trim() || "CUTLANE" })}
      onKeyDown={(event)=> { if (event.key === "Enter") event.currentTarget.blur(); }} />
  </label>;
  if (Object.hasOwn(assetFields,method)) return <label className="field">
    <span>{assetFields[method]}</span>
    <Select value={cut.matteAsset ?? ""} onChange={(id)=>change({ matteAsset:id || undefined })}>
      <option value="">Choose imported matte</option>
      {assets.filter(({kind})=>kind !== "audio").map(({id,name})=><option key={id} value={id}>{name}</option>)}
    </Select>
  </label>;
  if (method !== "shape" && method !== "path") return null;
  const from = clips.find(({id})=>id === cut.from);
  const available = [...(from?.masks ?? []),...(incoming.masks ?? [])].filter((mask)=>mask.enabled &&
    (method !== "path" || mask.shape === "custom" && (mask.points?.length ?? 0) >= 3));
  const selected = cut.matteShape && (available.some(({id})=>id===cut.matteShape?.id)
    ? cut.matteShape.id : cut.matteShape.shape);
  return <>
    <label className="field">
      <span>{method === "path" ? "Clip path" : "Reveal shape"}</span>
      <Select value={selected ?? ""} onChange={(id)=> {
        const saved = available.find((mask)=>mask.id===id);
        change({ matteShape:saved ?? (id ? createMask(id as Shape) : undefined) });
      }}>
        {!selected && <option value="">{method === "path" ? "Choose a custom mask" : "Choose a shape"}</option>}
        {method === "shape" && shapes.filter((shape)=>shape !== "Custom").map((shape)=>
          <option key={shape} value={shape.toLowerCase()}>{shape}</option>)}
        {available.map((mask,index)=><option key={mask.id} value={mask.id}>Clip mask {index+1} · {mask.shape}</option>)}
        {selected === "custom" && <option value="custom">Saved custom path</option>}
      </Select>
    </label>
    {method === "path" && !available.length && !selected && <p className="quiet">Draw a custom mask on one of the clips first.</p>}
  </>;
}
