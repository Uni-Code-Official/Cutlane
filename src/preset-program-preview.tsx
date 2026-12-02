import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { paintProgram, type ProgramAudio } from "./preset-programs";

export function ProgramPreview({ programs, time, fps, width, height, audio, style }: {
  programs: { id: Parameters<typeof paintProgram>[1]; weight?: number; time?: number }[];
  time: number; fps: number; width: number; height: number; audio?: ProgramAudio; style?: CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    programs.forEach((program) => paintProgram(ctx,program.id,program.time ?? time,fps,program.weight,audio));
  }, [programs, time, fps, width, height, audio]);
  if (!programs.length) return null;
  const ratio = Math.min(1, 960 / Math.max(width, height));
  return <canvas ref={canvas} className="viewer-effect" aria-hidden="true"
    style={style} width={Math.max(1,Math.round(width*ratio))} height={Math.max(1,Math.round(height*ratio))} />;
}
