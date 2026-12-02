import effects from "./preset-effects.json";

type Layer = { x: number; y: number; spread: number; opacity: number };
type Silhouette = { color: string; layers: Layer[]; drift?: number; bevel?: boolean };
const presets = effects as Record<string,{ silhouette?: Silhouette }>;
export const silhouetteFor = (id: string) => presets[id]?.silhouette;

export function SilhouetteFilters({ effects, prefix, time }: { effects: string[]; prefix: string; time: number }) {
  const profiles = effects.flatMap((id, index)=>{
    const effect = silhouetteFor(id);
    return effect ? [{ effect,index }] : [];
  });
  if (!profiles.length) return null;
  return <svg width="0" height="0" className="filter-defs" aria-hidden="true"><defs>
    {profiles.map(({ effect,index }) => {
      const swing = 1 + (effect.drift ?? 0) * Math.sin(time * 5);
      return <filter key={index} id={`${prefix}-silhouette-${index}`} x="0" y="0" width="1" height="1"
        filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        {effect.bevel ? <>
          <feOffset in="SourceAlpha" dx="0.013" dy="0.021" result="dark-shift" />
          <feOffset in="SourceAlpha" dx="-0.013" dy="-0.021" result="light-shift" />
          <feComposite in="SourceAlpha" in2="dark-shift" operator="out" result="light-mask" />
          <feComposite in="SourceAlpha" in2="light-shift" operator="out" result="dark-mask" />
          <feFlood floodColor="#fff1cf" floodOpacity=".79" result="light-pigment" />
          <feFlood floodColor="#14172a" floodOpacity=".76" result="dark-pigment" />
          <feComposite in="light-pigment" in2="light-mask" operator="in" result="bevel-light" />
          <feComposite in="dark-pigment" in2="dark-mask" operator="in" result="bevel-dark" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="bevel-dark" /><feMergeNode in="bevel-light" /></feMerge>
        </> : <>
          {effect.layers.map((layer,i) => [
            <feOffset key={`offset-${i}`} in="SourceAlpha" dx={layer.x * swing} dy={layer.y * swing} result={`offset-${i}`} />,
            layer.spread > 0 && <feGaussianBlur key={`spread-${i}`} in={`offset-${i}`} stdDeviation={layer.spread}
              result={`spread-${i}`} />,
            <feFlood key={`color-${i}`} floodColor={effect.color} floodOpacity={layer.opacity} result={`color-${i}`} />,
            <feComposite key={`layer-${i}`} in={`color-${i}`} in2={`${layer.spread ? "spread" : "offset"}-${i}`} operator="in" result={`layer-${i}`} />,
          ])}
          <feMerge>
            {effect.layers.map((_,i)=><feMergeNode key={i} in={`layer-${i}`} />)}
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </>}
      </filter>;
    })}
  </defs></svg>;
}
