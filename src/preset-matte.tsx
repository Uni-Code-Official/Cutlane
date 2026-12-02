import records from "./preset-effects.json";

type Matte = { invert?: boolean; blur?: number; expand?: number; close?: number };
const presets: Record<string, { name: string; matte?: Matte }> = records;

export function matteLayers(effects: string[]) {
  return effects.flatMap((id, index) => {
    const matte = Object.hasOwn(presets, id) && presets[id].matte;
    return matte ? [{ matte, index }] : [];
  });
}

export function MatteFilters({ layers, prefix, ratio }: {
  layers: ReturnType<typeof matteLayers>; prefix: string; ratio: number;
}) {
  if (!layers.length) return null;
  const size = (pixels: number) => `${pixels / (1080 * ratio)} ${pixels / 1080}`;
  return <svg width="0" height="0" aria-hidden="true" className="filter-defs"><defs>
    {layers.map(({ matte, index }) => {
      const original = matte.invert ? "inverted" : "SourceAlpha";
      let alpha = original;
      if (matte.close) alpha = "closed";
      if (matte.expand) alpha = "spread";
      const output = matte.blur ? "softened" : alpha;
      return <filter key={index} id={`${prefix}-matte-${index}`} x="0" y="0" width="1" height="1"
        filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        {matte.invert && <feComponentTransfer in="SourceAlpha" result="inverted">
          <feFuncA type="linear" slope={-1} intercept={1} />
        </feComponentTransfer>}
        {!!matte.close && <>
          <feMorphology in={original} operator="dilate" radius={size(matte.close)} result="closed-holes" />
          <feMorphology in="closed-holes" operator="erode" radius={size(matte.close)} result="closed" />
        </>}
        {!!matte.expand && <feMorphology in={matte.close ? "closed" : original} operator={matte.expand > 0 ? "dilate" : "erode"}
          radius={size(Math.abs(matte.expand))} result="spread" />}
        {!!matte.blur && <feGaussianBlur in={alpha} stdDeviation={size(matte.blur)} result="softened" />}
        <feColorMatrix in="SourceGraphic" type="matrix"
          values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="color" />
        <feComposite in="color" in2={output} operator="in" />
      </filter>;
    })}
  </defs></svg>;
}
