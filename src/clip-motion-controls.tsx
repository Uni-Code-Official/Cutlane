import { PresetCurveControls } from "./preset-curve-controls";
import { clipMotionProfile, type ClipMotion } from "./clip-motion";
import type { Asset } from "./model";
import { Select } from "./select";

export function ClipMotionControls({motions,length,assets,snap,change}:{
  motions:ClipMotion[]; length:number; assets:Asset[]; snap:(motion:ClipMotion)=>number|undefined; change:(next:ClipMotion[])=>void;
}) {
  return <>
    <div className="section-label">Clip animations</div>
    {motions.map((settings,at)=>{
      const profile=clipMotionProfile(settings.id);
      if(!profile) return null;
      const apply=(patch:Partial<ClipMotion>)=>change(motions.map((item,i)=>i===at?{...settings,...patch}:item));
      const snapped=profile.phase==="hit"||profile.phase==="camera"?snap(settings):undefined;
      const option=(key:string,value:number|string)=>apply({options:{...settings.options,[key]:value}});
      return <details key={settings.id+"-"+at} className="frame-controls" open>
        <summary>{profile.name}</summary>
        <label className="field title-motion-slider"><span>Strength (%)</span>
          <input type="range" min={0} max={175} value={settings.strength ?? 100}
            onChange={(event)=>apply({strength:event.currentTarget.valueAsNumber})} />
          <output>{settings.strength ?? 100}</output>
        </label>
        <label className="field title-motion-slider"><span>Speed</span>
          <input type="range" min={.15} max={5} step={.05} value={settings.speed ?? 1}
            onChange={(event)=>apply({speed:event.currentTarget.valueAsNumber})} />
          <output>{settings.speed ?? 1}×</output>
        </label>
        <PresetCurveControls value={settings.strengthKeys} length={length} change={(strengthKeys)=>apply({strengthKeys})} />
        {settings.duration !== undefined && <label className="field"><span>Base duration (s)</span>
          <input type="number" min={0.01} max={length} step={0.01} value={settings.duration}
            onChange={(event) => {
              const duration = event.currentTarget.valueAsNumber;
              if (Number.isFinite(duration) && duration > 0) apply({ duration: Math.min(length, duration) });
            }} />
        </label>}
        <label className="field"><span>Delay (s)</span>
          <input type="number" min={0} max={length} step={.03} value={settings.delay ?? 0}
            onChange={(event)=>apply({delay:Number(event.currentTarget.value)})} />
        </label>
        {snapped!==undefined && <button className="wide" type="button" onClick={()=>apply({delay:snapped})}>Snap to beat</button>}
        {profile.depth && <label className="field"><span>Depth map</span>
          <Select value={settings.asset ?? ""} onChange={(asset)=>apply({asset:asset || undefined})}>
            <option value="">Estimate from the clip</option>
            {assets.filter(({kind})=>kind!=="audio").map(({id,name})=><option key={id} value={id}>{name}</option>)}
          </Select>
        </label>}
        <label className="field"><span>Easing</span>
          <Select value={settings.ease ?? "Default"} onChange={(ease)=>apply({ease})}>
            {["Default","Linear","In","Out","Smooth","Bounce"].map((ease)=><option key={ease}>{ease}</option>)}
          </Select>
        </label>
        <label className="field"><span>Seed</span>
          <input type="number" min={0} max={99999} value={settings.seed ?? 1}
            onChange={(event)=>apply({seed:Number(event.currentTarget.value)})} />
        </label>
        {profile.options.map((spec)=><label className="field" key={spec.key}><span>{spec.label}</span>
          {spec.choices ? <Select value={String(settings.options?.[spec.key] ?? spec.default)} onChange={(value)=>option(spec.key,value)}>
            {spec.choices.map((choice)=><option key={choice}>{choice}</option>)}
          </Select> : spec.color ? <input type="color" value={String(settings.options?.[spec.key] ?? spec.default)}
            onChange={(event)=>option(spec.key,event.currentTarget.value)} />
          : <input type="number" min={spec.min} max={spec.max} step={spec.step} value={settings.options?.[spec.key] ?? spec.default}
            onChange={(event)=>option(spec.key,Number(event.currentTarget.value))} />}
        </label>)}
        <button className="wide" type="button" onClick={()=>change(motions.filter((_,i)=>i!==at))}>Remove {profile.name}</button>
      </details>;
    })}
  </>;
}
