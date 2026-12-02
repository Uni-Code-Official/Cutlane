import { useMemo } from "react";
import records from "./preset-effects.json";

export type Geometry = {
  x: string;
  y: string;
  shade?: string;
  dynamic?: boolean;
  detail?: number;
  paint?: { rgb: string[]; alpha: string };
  samples?: number[][];
};
type Formula = (u: number, v: number, t: number) => number;
type Layer = { field: Geometry; id: string; time: number; strength: number };

const presets: Record<string, { name: string; geometry?: Geometry; audio?: string }> = records;
export const geometryAudio = (id: string) => presets[id]?.audio;
export const geometryFor = (id?: string): Geometry | undefined => id && Object.hasOwn(presets, id) ? presets[id].geometry : undefined;

const functions: Record<string, (...args: number[]) => number> = {
  abs: Math.abs, exp: Math.exp, log: Math.log, sqrt: Math.sqrt, hypot: Math.hypot, atan2: Math.atan2,
  sin: Math.sin, cos: Math.cos, floor: Math.floor, ceil: Math.ceil, pow: Math.pow,
  min: Math.min, max: Math.max,
  mod: (value, divisor) => value - Math.floor(value/divisor)*divisor,
  clip: (value, min, max) => Math.min(max,Math.max(min,value)),
  lt: (a,b) => Number(a<b), lte: (a,b) => Number(a<=b), gt: (a,b) => Number(a>b), gte: (a,b) => Number(a>=b),
  eq: (a,b) => Number(a===b), between: (value,from,to) => Number(value>=from && value<=to),
};
const variables: Record<string, Formula> = { u: (u) => u, v: (_,v) => v, t: (_,__,t) => t, PI: () => Math.PI };

const formulas = new Map<string, Formula>();
function compile(source: string): Formula {
  const known = formulas.get(source);
  if (known) return known;
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?|[A-Za-z][A-Za-z0-9_]*|[^\s]/gi) ?? [];
  let index = 0;
  const peek = () => tokens[index];
  const take = () => tokens[index++];
  const expect = (token: string) => {
    if (take() !== token) throw new Error(`Invalid spatial preset expression: ${source}`);
  };
  function atom(): Formula {
    const token = take();
    if (token === "-" || token === "+") {
      const value = atom();
      return (u,v,t) => token === "-" ? -value(u,v,t) : value(u,v,t);
    }
    if (token === "(") {
      const sub = expression(0); expect(")"); return sub;
    }
    if (token && /^[\d.]/.test(token)) {
      const number = Number(token);
      return () => number;
    }
    if (Object.hasOwn(variables,token)) return variables[token];
    if (token === "if" || Object.hasOwn(functions,token)) {
      expect("(");
      const args = [expression(0)];
      while (peek() === ",") { take(); args.push(expression(0)); }
      expect(")");
      if (token === "if") {
        const [test, yes, no] = args;
        return (u,v,t) => test(u,v,t) ? yes(u,v,t) : no(u,v,t);
      }
      const fn = functions[token];
      return (u,v,t) => fn(...args.map((arg) => arg(u,v,t)));
    }
    throw new Error(`Unknown token in spatial preset: ${token}`);
  }
  function expression(minimum: number): Formula {
    let left = atom();
    const rank = (token: string | undefined) => token === "+" || token === "-" ? 1 : token === "*" || token === "/" ? 2 : -1;
    while (rank(peek()) >= minimum) {
      const op = take(), right = expression(rank(op)+1), previous = left;
      left = (u,v,t) => {
        const a=previous(u,v,t), b=right(u,v,t);
        if (op === "+") return a+b;
        if (op === "-") return a-b;
        if (op === "*") return a*b;
        return a/b;
      };
    }
    return left;
  }
  const output = expression(0);
  if (index !== tokens.length) throw new Error(`Invalid spatial preset expression: ${source}`);
  formulas.set(source,output);
  return output;
}

type FieldMap = { map: string; shade?: string; paint?: string; scale: number };
const maps = new Map<string, FieldMap>();

function fieldMap({ field, id, time, strength }: Layer, fraction: number, withShading: boolean): FieldMap {
  const tick = field.dynamic ? Math.round(time * 18) : 0;
  const mix = Math.round(strength * 64) / 64;
  const key = `${id}:${tick}:${mix}:${fraction}:${withShading}`;
  const known = maps.get(key);
  if (known) return known;
  // Pixel and scanline maps retain more rows than smooth optical fields.
  const width = field.detail ?? 56, height = field.detail ?? 34;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const draw = canvas.getContext("2d")!;
  const data=draw.createImageData(width,height), shadeData=withShading && field.shade ? draw.createImageData(width,height) : undefined;
  const paintData=withShading && field.paint ? draw.createImageData(width,height) : undefined;
  const x=compile(field.x.replace(/\bq\b/g,`(${fraction})`));
  const y=compile(field.y.replace(/\bq\b/g,`(${fraction})`));
  const light=field.shade ? compile(field.shade) : undefined;
  const paint=field.paint?.rgb.map(compile), coverage=field.paint ? compile(field.paint.alpha) : undefined;
  const byte = (value: number) => Math.round(Math.max(0,Math.min(1,value))*255);
  const sx=new Float64Array(width*height), sy=new Float64Array(width*height);
  let scale = .003;
  for (let i=0;i<sx.length;i++) {
    const u=(i%width+.5)/width, v=(Math.floor(i/width)+.5)/height, time=tick/18;
    const offsetX=(x(u,v,time)-u)*mix, offsetY=(y(u,v,time)-v)*mix;
    sx[i]=Number.isFinite(offsetX) ? Math.max(-2,Math.min(2,offsetX)) : 0;
    sy[i]=Number.isFinite(offsetY) ? Math.max(-2,Math.min(2,offsetY)) : 0;
    scale=Math.max(scale,2*Math.abs(sx[i]),2*Math.abs(sy[i]));
    if (shadeData && light) {
      const value=byte((1+(light(u,v,time)-1)*mix)/2);
      shadeData.data.set([value,value,value,255],4*i);
    }
    if (paintData && paint && coverage) paintData.data.set([
      byte(paint[0](u,v,time)), byte(paint[1](u,v,time)), byte(paint[2](u,v,time)), byte(coverage(u,v,time)*mix),
    ],4*i);
  }
  // Zero displacement is encoded at the midpoint of the displacement map.
  for (let i=0;i<sx.length;i++) data.data.set([Math.round((.5+sx[i]/scale)*255),
    Math.round((.5+sy[i]/scale)*255),128,255],4*i);
  draw.putImageData(data,0,0);
  const output: FieldMap={map:canvas.toDataURL(),scale};
  if (shadeData) { draw.putImageData(shadeData,0,0); output.shade=canvas.toDataURL(); }
  if (paintData) { draw.putImageData(paintData,0,0); output.paint=canvas.toDataURL(); }
  if (maps.size>=108) maps.delete(maps.keys().next().value!);
  maps.set(key,output);
  return output;
}

function FieldFilter({ layer, prefix }: { layer: Layer; prefix: string }) {
  const taps = useMemo(() => (layer.field.samples ?? [[1, 1]]).map(([fraction, weight], index) => ({
    ...fieldMap(layer, fraction, index === 0), weight,
  })), [layer.field, layer.id, layer.time, layer.strength]);
  const { shade, paint } = taps[0];
  const result = taps.length === 1 ? "sample-0" : `sum-${taps.length - 1}`;
  return <filter id={`${prefix}-${layer.id}`} x="0" y="0" width="1" height="1"
    filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
    {taps.map(({ map, scale, weight }, index) => [
      <feImage key={`map-${index}`} href={map} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result={`field-${index}`} />,
      <feDisplacementMap key={`sample-${index}`} in="SourceGraphic" in2={`field-${index}`} scale={scale}
        xChannelSelector="R" yChannelSelector="G" result={`sample-${index}`} />,
      index > 0 && <feComposite key={`sum-${index}`} in={index === 1 ? "sample-0" : `sum-${index - 1}`}
        in2={`sample-${index}`} operator="arithmetic" k2={index === 1 ? taps[0].weight : 1} k3={weight} result={`sum-${index}`} />,
    ])}
    {shade && <>
      <feImage href={shade} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="lighting" />
      <feBlend mode="multiply" in={result} in2="lighting" result="shaded" />
      <feComponentTransfer in="shaded" result="exposed">
        <feFuncR type="linear" slope={2} />
        <feFuncG type="linear" slope={2} />
        <feFuncB type="linear" slope={2} />
      </feComponentTransfer>
      <feComposite in="exposed" in2={result} operator="in" result="lit" />
    </>}
    {paint && <>
      <feImage href={paint} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="coating" />
      <feComposite in="coating" in2={shade ? "lit" : result} operator="atop" />
    </>}
  </filter>;
}

export function SpatialFilters({ layers, prefix }: { layers: Layer[]; prefix: string }) {
  return layers.length ? <svg width="0" height="0" aria-hidden="true" className="filter-defs">
    <defs>{layers.map((layer) => <FieldFilter layer={layer} prefix={prefix} key={layer.id} />)}</defs>
  </svg> : null;
}
