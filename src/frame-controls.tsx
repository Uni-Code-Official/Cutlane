import { effectStyle } from "./effect-styles";
import { EffectStyleControls } from "./effect-style-controls";
import { useState, type PointerEvent } from "react";
import { frameMap, frameType, readCube, type FrameInput } from "./frame-effects";
import { createMask } from "./mask";
import { Select } from "./select";
import type { Asset, Clip } from "./model";

export function FrameControls({id,clip,assets,clips,change,trackPoint}: {
  id: string; clip: Clip; assets: Asset[]; change: (value: FrameInput) => void; trackPoint: (id: string)=>void;
  clips?: Clip[];
}) {
  const kind = frameType(id);
  const input = clip.frameInputs?.[id] ?? {};
  const [error,setError] = useState("");
  if (!kind) return null;
  if (effectStyle(id)) return <EffectStyleControls id={id} clip={clip} assets={assets} change={change} trackPoint={trackPoint} />;
  const update = (patch: Partial<FrameInput>)=>change({...input,...patch});
  const unit=(value:number)=>Math.max(0,Math.min(1,value));
  const geometry=(event:PointerEvent<HTMLElement>)=>{
    const bounds=event.currentTarget.getBoundingClientRect();
    return [unit((event.clientX-bounds.left)/bounds.width),unit((event.clientY-bounds.top)/bounds.height)];
  };
  const map=frameMap(id);
  const key = kind === "lumakey" || kind === "differencekey";
  const touch = (event: PointerEvent<HTMLDivElement>, reset: boolean) => {
    if (event.target !== event.currentTarget) return;
    if (reset) event.currentTarget.setPointerCapture(event.pointerId);
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    update({brush: [...(reset ? [] : input.brush ?? []),[...geometry(event),1]].slice(-16)});
  };
  return <div className="frame-controls">
    {!["stutter","drop","premul","unpremul","trackmatte"].includes(kind) && <label className="field">
      <span>{key ? "Threshold" : kind === "lut" ? "Blend" : "Strength"}</span>
      <input type="range" min={0} max={100} value={Math.round((input.amount ?? (key ? .16 : .7))*100)}
        onChange={(event)=>update({amount:Number(event.currentTarget.value)/100})} />
    </label>}
    {map && <label className="field">
      <span>{kind === "differencekey" ? "Clean plate" : map === "depth" ? "Depth map" : "Source"}</span>
      <Select value={input.asset ?? ""} onChange={(asset)=>update({asset:asset || undefined})}>
        <option value="">{map === "depth" ? "Estimated from brightness" : "Choose imported media"}</option>
        {assets.filter(({kind})=>kind !== "audio").map(({id,name})=><option key={id} value={id}>{name}</option>)}
      </Select>
    </label>}
    {key && <label className="field"><span>Edge softness</span><input aria-label="Key edge softness" type="range" min={0} max={100}
      value={Math.round(Number(input.options?.softness ?? .08) * 100)}
      onChange={(event) => update({ options: { ...input.options, softness: event.currentTarget.valueAsNumber / 100 } })} /></label>}
    {kind === "lumakey" && <label className="field"><span>Remove</span>
      <Select aria-label="Luma key background" value={input.mode ?? "black"} onChange={(mode) => update({ mode })}>
        <option value="black">Dark background</option><option value="white">Light background</option>
      </Select></label>}
    {kind === "trackmatte" && <label className="field"><span>Matte clip</span>
      <Select aria-label="Track matte source" value={input.matteClip ?? ""} onChange={(matteClip) => update({ matteClip })}>
        <option value="">Choose another picture clip</option>
        {clips?.filter((item) => item.id !== clip.id && item.trackId !== clip.trackId &&
          assets.some((asset) => asset.id === item.assetId && asset.kind !== "audio"))
          .map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </Select></label>}
    {kind === "lut" && <label className="field">
      <span>3D LUT</span>
      <input type="file" accept=".cube" onChange={async (event)=> {
        const file=event.currentTarget.files?.[0];
        if (!file) return;
        try { update({lut:readCube(await file.text())}); setError(""); }
        catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
      }} />
      {error && <small role="alert">{error}</small>}
    </label>}
    {kind === "maskblur" && <label className="field">
      <span>Blur mask</span>
      <Select value={input.mask?.id ?? ""} onChange={(mask)=>update({mask:clip.masks?.find(({id})=>id===mask)})}>
        <option value="">Center circle</option>
        {clip.masks?.map(({id,shape})=><option key={id} value={id}>{shape}</option>)}
      </Select>
    </label>}
    {kind === "maskblur" && assets.find(({ id }) => id === clip.assetId)?.kind === "video" &&
      <button className="wide" type="button" onClick={() => trackPoint(id)}>Track blur mask from first frame</button>}
    {kind === "hslgrade" && <>
      {([
        ["hue", "Hue center", 0, 360, 1, 0], ["width", "Hue tolerance", 1, 180, 1, 35],
        ["minSat", "Minimum saturation", 0, 1, .01, .12], ["lightLow", "Minimum lightness", 0, 1, .01, 0],
        ["lightHigh", "Maximum lightness", 0, 1, .01, 1], ["saturation", "Saturation change", -1, 1, .01, .25],
        ["exposure", "Exposure change", -2, 2, .01, 0],
      ] as const).map(([field, label, min, max, step, fallback]) => <label className="field" key={field}>
        <span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step}
          value={Number(input.options?.[field] ?? fallback)} onChange={(event) =>
            update({ options: { ...input.options, [field]: event.currentTarget.valueAsNumber } })} />
      </label>)}
      <label className="field"><span>Grade region</span><Select aria-label="Grade region" value={input.mask?.shape ?? "full"} onChange={(shape) =>
        update({ mask: shape === "full" ? undefined : { ...createMask(shape === "square" ? "square" : "circle"), feather: 15 } })}>
        <option value="full">Full picture</option><option value="circle">Circle window</option><option value="square">Rectangle window</option>
      </Select></label>
      {input.mask && <>{(["x", "y", "width", "height"] as const).map((axis) => <label className="field" key={axis}>
        <span>Window {axis}</span><input type="range" min={axis === "width" || axis === "height" ? 1 : 0} max={100}
          value={input.mask![axis]} onChange={(event) => update({ mask: { ...input.mask!, keys: [], [axis]: event.currentTarget.valueAsNumber } })} />
      </label>)}
      {assets.find(({ id }) => id === clip.assetId)?.kind === "video" &&
        <button type="button" onClick={() => trackPoint(id)}>Track grade window from first frame</button>}</>}
    </>}
    {["maskblur","setmatte","trackmatte","pixelsort"].includes(kind) && <label className="field">
      <span>{kind === "pixelsort" ? "Light to dark" : "Invert matte"}</span>
      <input type="checkbox" checked={input.reverse ?? false} onChange={(event)=>update({reverse:event.currentTarget.checked})} />
    </label>}
    {(kind === "setmatte" || kind === "trackmatte") && <label className="field">
      <span>Matte channel</span>
      <Select value={input.channel ?? "luma"} onChange={(channel)=>update({channel})}>
        <option value="luma">Luminance</option><option value="alpha">Alpha</option>
      </Select>
    </label>}
    {kind === "merge" && <label className="field">
      <span>Blend mode</span>
      <Select value={input.blend ?? "over"} onChange={(blend)=>update({blend})}>
        {["Over","Screen","Multiply","Add","Difference"].map((mode)=><option key={mode} value={mode.toLowerCase()}>{mode}</option>)}
      </Select>
    </label>}
    {kind === "despill" && <label className="field">
      <span>Screen color</span>
      <Select value={input.mode ?? "green"} onChange={(mode)=>update({mode})}>
        <option value="green">Green</option><option value="blue">Blue</option>
      </Select>
    </label>}
    {kind === "reticle" && <>
      {(["x","y"] as const).map((axis)=><label key={axis} className="field">
        <span>{axis.toUpperCase()} position</span>
        <input type="range" min={0} max={100} value={Math.round((input[axis] ?? .5)*100)}
          onChange={(event)=>update({[axis]:Number(event.currentTarget.value)/100,track:undefined})} />
      </label>)}
      {assets.find(({id})=>id===clip.assetId)?.kind === "video" &&
        <button className="wide" type="button" onClick={()=>trackPoint(id)}>Track reticle from first frame</button>}
    </>}
    {kind === "liquify" && <>
      <label className="field"><span>Brush</span>
        <Select value={input.mode ?? "swirl"} onChange={(mode)=>update({mode})}>
          <option value="swirl">Swirl</option><option value="push">Push</option><option value="pull">Pull</option>
        </Select>
      </label>
      <label className="field"><span>Radius</span>
        <input type="range" min="5" max="50" value={(input.radius ?? .19)*100}
          onChange={(event)=>update({radius:Number(event.currentTarget.value)/100})} />
      </label>
      <div className="frame-warp-grid" aria-label="Liquify brush area" onPointerDown={(event)=>touch(event,true)}
        onPointerMove={(event)=>touch(event,false)}>
        {input.brush?.map(([x,y],i)=><i key={i} style={{left:`${x*100}%`,top:`${y*100}%`}} />)}
      </div>
    </>}
    {kind === "mesh" && <div className="frame-warp-grid" aria-label="Warp mesh">
      {Array.from({length:16},(_,index)=>{
        const x=(index%4+.5)/4,y=(Math.floor(index/4)+.5)/4;
        const [dx,dy]=input.mesh?.[index] ?? [0,0];
        return <button key={index} aria-label={`Warp point ${index+1}`}
          style={{left:`${unit(x-dx)*100}%`,top:`${unit(y-dy)*100}%`}}
          onPointerDown={(event)=>event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={(event)=> {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const box=event.currentTarget.parentElement!.getBoundingClientRect();
            const next=Array.from({length:16},(_,i)=>input.mesh?.[i] ?? [0,0]);
            next[index]=[x-unit((event.clientX-box.left)/box.width),y-unit((event.clientY-box.top)/box.height)];
            update({mesh:next});
          }} />;
      })}
    </div>}
  </div>;
}
