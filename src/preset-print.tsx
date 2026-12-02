import { useMemo } from "react";
import effects from "./preset-effects.json";

type Ink = { angle: number; source: number[]; color?: string };
export type Print = {
  cells: number; marks: "dots" | "stipple" | "grooves" | "cross" | "brush"; inks: Ink[];
  paper: string; levels?: number; outline?: boolean;
};
const presets = effects as Record<string, { print?: Print }>;
export const printFor = (id: string) => presets[id]?.print;

const clamp = (x: number) => Math.max(0,Math.min(1,x));
const frac = (x: number) => x - Math.floor(x);
const hash = (x: number,y: number) => frac(Math.sin(x*81.91+y*127.1)*43758.5453);

function screen(print: Print, ink: Ink) {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 288;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(canvas.width,canvas.height);
  const angle = Math.PI * ink.angle / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i=0;i<image.width*image.height;i++) {
    const u=(i%image.width+.5)/image.width, v=(Math.floor(i/image.width)+.5)/image.height;
    const x=(c*u-s*v*.5625)*print.cells, y=(s*u+c*v*.5625)*print.cells;
    const jitter = print.marks === "stipple" ? .4 : 0;
    const xx=frac(x)-.5-jitter*(hash(Math.floor(x),Math.floor(y))-.5);
    const yy=frac(y)-.5-jitter*(hash(Math.floor(x)+17,Math.floor(y))-.5);
    const rank = print.marks === "grooves" ? 2*Math.abs(frac(y+.16*Math.sin(x*.67))-.5)
      : print.marks === "cross" ? .24 + 1.48*Math.min(Math.abs(xx),Math.abs(yy))
      : print.marks === "brush" ? Math.min(1, Math.hypot(xx*.65, yy*2.4)*1.5+.08*Math.sin(x*11+y*5))
      : Math.min(1, 2*(xx*xx+yy*yy));
    image.data[4*i+3]=Math.round(clamp(rank)*255);
  }
  context.putImageData(image,0,0);
  return canvas.toDataURL();
}

function PrintFilter({ id, print, strength }: { id:string; print: Print; strength: number }) {
  const screens = useMemo(() => print.inks.map((ink)=>screen(print,ink)),[print]);
  const output = print.outline ? "illustration" : `printed-${print.inks.length-1}`;
  return <filter id={id} x="0" y="0" width="1" height="1"
    filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
    <feFlood floodColor={print.paper} result="paper" />
    {print.levels && <feComponentTransfer in="SourceGraphic" result="poster">
      {["R","G","B"].map((channel) => {
        const Fn = channel === "R" ? "feFuncR" : channel === "G" ? "feFuncG" : "feFuncB";
        const steps = Array.from({length:print.levels!},(_,i)=>(i/(print.levels!-1)).toFixed(4)).join(" ");
        return <Fn key={channel} type="discrete" tableValues={steps} />;
      })}
    </feComponentTransfer>}
    {print.inks.map((ink,index)=> {
      const density = `${-ink.source[0]} ${-ink.source[1]} ${-ink.source[2]} 0 1`;
      return [
        <feColorMatrix key={`a-${index}`} in="SourceGraphic" type="matrix"
          values={`0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${density}`} result={`density-${index}`} />,
        <feImage key={`screen-${index}`} href={screens[index]} x="0" y="0" width="1" height="1"
          preserveAspectRatio="none" result={`screen-${index}`} />,
        <feComposite key={`compare-${index}`} in={`density-${index}`} in2={`screen-${index}`} operator="arithmetic"
          k2={1} k3={-1} result={`compare-${index}`} />,
        <feComponentTransfer key={`threshold-${index}`} in={`compare-${index}`} result={`dabs-${index}`}>
          <feFuncA type="linear" slope={34} />
        </feComponentTransfer>,
        ink.color && <feFlood key={`pigment-${index}`} floodColor={ink.color} result={`pigment-${index}`} />,
        <feComposite key={`ink-${index}`} in={ink.color ? `pigment-${index}` : print.levels ? "poster" : "SourceGraphic"}
          in2={`dabs-${index}`} operator="in" result={`ink-${index}`}/>,
        <feBlend key={`printed-${index}`} in={index ? `printed-${index-1}` : "paper"} in2={`ink-${index}`}
          mode="multiply" result={`printed-${index}`} />,
      ];
    })}
    {print.outline && <>
      <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="brightness" />
      <feConvolveMatrix in="brightness" order={3} kernelMatrix="0 -1 0 -1 4 -1 0 -1 0" preserveAlpha="true" result="edge" />
      <feColorMatrix in="edge" type="matrix" values="0 0 0 0 .04 0 0 0 0 .06 0 0 0 0 .09 2.2 0 0 0 -.12" result="outline" />
      <feComposite in="outline" in2={`printed-${print.inks.length-1}`} operator="over" result="illustration" />
    </>}
    <feComposite in={output} in2="SourceAlpha" operator="in" result="printed" />
    {strength < 1 && <feComposite in="SourceGraphic" in2="printed" operator="arithmetic" k2={1-strength} k3={strength} />}
  </filter>;
}

export function PrintFilters({ effects, prefix, extras = [] }: {
  effects:string[]; prefix:string; extras?: { id:string; print:Print; strength:number }[];
}) {
  const layers = effects.flatMap((effect,index)=> {
    const print=printFor(effect);
    return print ? [{print,index}] : [];
  });
  if (!layers.length && !extras.length) return null;
  return <svg width="0" height="0" aria-hidden="true" className="filter-defs">
    <defs>
      {layers.map(({print,index}) => <PrintFilter key={index} id={`${prefix}-print-${index}`} print={print} strength={1} />)}
      {extras.map(({id,print,strength})=><PrintFilter key={id} id={id} print={print} strength={strength} />)}
    </defs>
  </svg>;
}
