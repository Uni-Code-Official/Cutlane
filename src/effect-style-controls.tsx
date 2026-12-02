import { effectStyle } from "./effect-styles";
import type { FrameInput } from "./frame-effects";
import { Select } from "./select";
import type { Clip, Asset } from "./model";

export function EffectStyleControls({id,clip,assets,change,trackPoint}:{
  id:string; clip:Clip; assets:Asset[]; change:(next:FrameInput)=>void; trackPoint:(id:string)=>void;
}) {
  const profile=effectStyle(id);
  const settings=clip.frameInputs?.[id] ?? {};
  const apply=(patch:Partial<FrameInput>)=>change({...settings,...patch});
  const option=(key:string,value:number|string|boolean)=>apply({
    options:{...settings.options,[key]:value},
    ...(key==="x" || key==="y" ? {track:undefined} : {}),
  });
  const range=(key:"amount"|"mix",label:string,defaultValue:number)=><label className="field">
    <span>{label}</span>
    <input type="range" min={0} max={100} value={Math.round((settings[key] ?? defaultValue)*100)}
      onChange={(event)=>apply({[key]:Number(event.currentTarget.value)/100})} />
  </label>;
  return <details className="frame-controls" open>
    <summary>Effect settings</summary>
    {range("amount","Intensity",.82)}
    {range("mix","Mix",1)}
    {profile.behavior!=="static" && <label className="field"><span>Speed</span>
      <input type="number" min={.1} max={5} step={.1} value={settings.speed ?? 1}
        onChange={(event)=>apply({speed:Number(event.currentTarget.value)})} />
    </label>}
    <label className="field"><span>Seed</span>
      <input type="number" min={0} max={99999} step={1} value={settings.seed ?? 1}
        onChange={(event)=>apply({seed:Number(event.currentTarget.value)})} />
    </label>
    <label className="field"><span>Blend</span>
      <Select value={settings.blend ?? "over"} onChange={(blend)=>apply({blend})}>
        {["Over","Screen","Multiply","Add","Difference"].map(mode=><option key={mode} value={mode.toLowerCase()}>{mode}</option>)}
      </Select>
    </label>
    {profile.map && <label className="field"><span>{profile.map}</span>
      <Select value={settings.asset ?? ""} onChange={(asset)=>apply({asset:asset || undefined})}>
        <option value="">{profile.map==="Subject matte"?"Use clip transparency":"Estimate from brightness"}</option>
        {assets.filter(({kind})=>kind!=="audio").map(({id,name})=><option key={id} value={id}>{name}</option>)}
      </Select>
    </label>}
    <label className="field"><span>Mask</span>
      <Select value={settings.mask?.id ?? ""} onChange={(id)=>apply({mask:clip.masks?.find(mask=>mask.id===id)})}>
        <option value="">Whole frame</option>
        {clip.masks?.map(({id,shape})=><option key={id} value={id}>{shape}</option>)}
      </Select>
    </label>
    {profile.options.map(spec=>{
      const v=settings.options?.[spec.key] ?? spec.default;
      return <label className="field" key={spec.key}><span>{spec.label}</span>
        {spec.choices ? <Select value={String(v)} onChange={(value)=>option(spec.key,value)}>
          {spec.choices.map(choice=><option key={choice}>{choice}</option>)}
        </Select> : typeof spec.default==="boolean" ? <input type="checkbox" checked={!!v} onChange={(event)=>option(spec.key,event.currentTarget.checked)} />
        : spec.text || spec.color ? <input type={spec.color?"color":"text"} maxLength={24} value={String(v)} onChange={(event)=>option(spec.key,event.currentTarget.value)} />
        : <input type="number" min={spec.min} max={spec.max} step={spec.step} value={Number(v)}
          onChange={(event)=>option(spec.key,Number(event.currentTarget.value))} />}
      </label>;
    })}
    {profile.track && <>
      {id==="fx100" && (["x","y"] as const).map(axis=><label className="field" key={axis}><span>{axis.toUpperCase()} position (%)</span>
        <input type="range" min={0} max={100} value={Math.round((settings[axis] ?? .5)*100)}
          onChange={(event)=>apply({[axis]:Number(event.currentTarget.value)/100,track:undefined})} />
      </label>)}
      {assets.some(({id,kind})=>id===clip.assetId && kind==="video") &&
        <button className="wide" type="button" onClick={()=>trackPoint(id)}>Track from first frame</button>}
    </>}
  </details>;
}
