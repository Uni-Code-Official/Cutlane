import { useEffect, useRef } from "react";
import { makeSceneReader } from "./scene-reader";
import type { Project, RenderClip } from "./model";

export function ScenePreview({project,layers,incoming,time}:{
  project:Project; layers:RenderClip[]; incoming:RenderClip; time:number;
}) {
  const output=useRef<HTMLCanvasElement>(null);
  const clock=useRef(time);
  const wake=useRef<()=>void>(()=>{});
  clock.current=time;
  useEffect(()=>{
    const canvas=output.current;
    const context=canvas?.getContext("2d");
    if(!canvas || !context) return;
    const reader=makeSceneReader(project,layers,incoming,360);
    if(!reader) return;
    canvas.width=reader.picture.width;canvas.height=reader.picture.height;
    let open=true,pending=false,busy=false;
    async function draw(){
      pending=true;
      if(busy) return;
      busy=true;
      while(open && pending) {
        pending=false;
        try {
          await reader!.paint(clock.current);
          if(!open) break;
          context!.clearRect(0,0,canvas!.width,canvas!.height);
          context!.drawImage(reader!.picture,0,0);
        } catch {
          if(open) context!.clearRect(0,0,canvas!.width,canvas!.height);
        }
      }
      busy=false;
    }
    wake.current=()=>{ void draw(); };
    wake.current();
    return ()=>{open=false;wake.current=()=>{};reader.dispose();};
  },[project,layers,incoming]);
  useEffect(()=>wake.current(),[time]);
  return <canvas ref={output} className="viewer-layer" style={{pointerEvents:"none"}} aria-label="Transition preview" />;
}
