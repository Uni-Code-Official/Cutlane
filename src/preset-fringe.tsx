import effects from "./preset-effects.json";

type Fringe = { offsets: number[][] };
type Layer = { id: string; fringe: Fringe; strength: number };
const records = effects as Record<string,{ fringe?: Fringe }>;
export const fringeFor = (id: string) => records[id]?.fringe;

export function FringeFilters({ layers }: { layers: Layer[] }) {
  if (!layers.length) return null;
  return <svg width="0" height="0" className="filter-defs" aria-hidden="true"><defs>
    {layers.map(({ id, fringe, strength }) => (
      <filter key={id} id={id} x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox"
        primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        {fringe.offsets.map(([x,y],i) => [
          <feColorMatrix key={`channel-${i}`} in="SourceGraphic" values={Array.from({length:20},(_,j)=>
            Number(j === i*6 || j === 18)).join(" ")} result={`channel-${i}`} />,
          <feOffset key={`move-${i}`} in={`channel-${i}`} dx={x*strength} dy={y*strength} result={`shift-${i}`} />,
        ])}
        <feBlend in="shift-0" in2="shift-1" mode="screen" result="red-green" />
        <feBlend in="red-green" in2="shift-2" mode="screen" result="split" />
        <feComposite in="split" in2="SourceAlpha" operator="in" />
      </filter>
    ))}
  </defs></svg>;
}

export function fringeLayers(effects: string[], prefix: string) {
  return effects.flatMap((id,index) => {
    const fringe = fringeFor(id);
    return fringe ? [{ id:`${prefix}-fringe-${index}`,fringe,strength:1 }] : [];
  });
}
