import { cutStyleControl } from "./cut-styles";
import { cutEdit, cutScene } from "./preset-cut-preview";
import { endOf, poseAt, type Clip, type CutTransition, type Project } from "./model";
import { Select } from "./select";

const audioModes=new Set(["snare","spectrum","waveform","rhythm","soundwave","pulse","impact"]);
const depthModes=new Set(["parallax","layers","flip","diorama","wire","occluder"]);

export function SceneCutControls({clip,project,change,editClip,track}:{
  clip:Clip; project:Project;
  change:(next:Partial<CutTransition>)=>void;
  editClip:(id:string,delta:Partial<Clip>)=>void;
  track:()=>void;
}) {
  const cut=clip.transition;
  if(!cut) return null;
  const mode=cutScene(cut.kind);
  const edit=cutEdit(cut.kind);
  const from=project.clips.find(({id})=>id===cut.from);
  const canTrack=!!from && project.assets.some(({id,kind})=>id===from.assetId && kind==="video");
  const anchor=cut.scene?.anchor ?? [.5,.5], target=cut.scene?.target ?? [.5,.5];
  function point(label:string,where:"anchor"|"target",value:[number,number]){
    return <div className="frame-cut-point">
      {(["X","Y"] as const).map((axis,i)=><label className="field" key={axis}>
        <span>{label} {axis}</span>
        <input type="range" min={0} max={100} value={Math.round(value[i]*100)}
          onChange={(event)=>{
            const next:[number,number]=[...value];next[i]=Number(event.currentTarget.value)/100;
            change({scene:{...cut!.scene,[where]:next,...(where==="anchor"?{track:undefined}:{})}});
          }} />
      </label>)}
    </div>;
  }
  function slip(item:Clip|undefined,label:string,tail=false){
    const media=project.assets.find(({id})=>id===item?.assetId);
    if(!item || media?.kind!=="video") return null;
    const span=item.length*item.rate;
    const min=tail?span:0, max=tail?media.duration:Math.max(0,media.duration-span);
    const value=item.source+(tail?span:0);
    return <label className="field">
      <span>{label}</span>
      <input type="number" key={value} min={min} max={max} step={1/project.fps} defaultValue={Number(value.toFixed(3))}
        onBlur={(event)=>{
          const value=Number(event.currentTarget.value);
          if(event.currentTarget.value && Number.isFinite(value)) editClip(item.id,{source:Math.max(min,Math.min(max,value))-(tail?span:0)});
        }} onKeyDown={(event)=>{if(event.key==="Enter") event.currentTarget.blur();}} />
    </label>;
  }
  if(edit==="smash") return <p className="quiet">Instant cut. Use contrasting footage or sound on the incoming clip.</p>;
  if(edit==="match" || edit==="time" || edit==="action" || edit==="eyeline") {
    return <>
      {slip(from,edit==="eyeline"?"Gaze frame (s)":edit==="action"?"End action frame (s)":"Outgoing source end (s)",true)}
      {slip(clip,edit==="eyeline"?"Point-of-view start (s)":edit==="action"?"Continue action frame (s)":"Incoming source start (s)")}
      {edit==="match" && <>
        {point("Outgoing anchor","anchor",anchor)}
        {point("Incoming anchor","target",target)}
        <button className="wide" type="button" onClick={()=>{
          const pose=poseAt(clip,0);
          editClip(clip.id,{x:pose.x+(anchor[0]-target[0])*100,y:pose.y+(anchor[1]-target[1])*100,
            keys:clip.keys.map((key)=>({...key,x:key.x===undefined?undefined:key.x+(anchor[0]-target[0])*100,
              y:key.y===undefined?undefined:key.y+(anchor[1]-target[1])*100}))});
          change({scene:{...cut.scene,target:anchor}});
        }}>Align incoming clip</button>
      </>}
      {from && <p className="quiet">Cut at {endOf(from).toFixed(2)} s</p>}
    </>;
  }
  if(!mode) return null;
  const style = cutStyleControl(mode);
  const setOption = (value: number|string) => {
    if (style) change({scene:{...cut.scene,options:{...cut.scene?.options,[style.key]:value}}});
  };
  return <>
    {style && <label className="field"><span>{style.label}</span>
      {typeof style.default === "string" ? <input type="color" value={String(cut.scene?.options?.[style.key] ?? style.default)}
        onChange={(event)=>setOption(event.currentTarget.value)} /> :
        <input type="number" min={style.min} max={style.max} step={style.step ?? 1} value={cut.scene?.options?.[style.key] ?? style.default}
          onChange={(event)=>setOption(Number(event.currentTarget.value))} />}
    </label>}
    {depthModes.has(mode) && <label className="field">
      <span>{mode==="occluder"?"Occluder matte":"Depth map"}</span>
      <Select value={cut.matteAsset ?? ""} onChange={(asset)=>change({matteAsset:asset || undefined})}>
        <option value="">{mode==="occluder"?"Darkness":"Estimate from brightness"}</option>
        {project.assets.filter(({kind})=>kind!=="audio").map(({id,name})=><option key={id} value={id}>{name}</option>)}
      </Select>
    </label>}
    {["object","target"].includes(mode) && <>
      {point("Outgoing anchor","anchor",anchor)}
      {point("Incoming anchor","target",target)}
      {canTrack && <button className="wide" type="button" onClick={track}>Track outgoing point</button>}
    </>}
    {mode==="morph" && <p className="quiet">Uses the first enabled mask on each clip. Without masks, it morphs a diamond into a circle.</p>}
    {audioModes.has(mode) && !project.assets.some((asset)=>asset.audio && asset.signal)
      && <p className="quiet">Import a soundtrack to drive this transition.</p>}
  </>;
}
