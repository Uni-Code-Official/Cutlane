import { Fragment } from "react";
import records from "./preset-effects.json";

type GlowPass = {
  threshold: number;
  radiusX: number;
  radiusY: number;
  opacity: number;
  tint: number[];
  gain: number;
  edge: boolean;
};

const effects: Record<string, { glow?: GlowPass[] }> = records as Record<string, { glow?: GlowPass[] }>;

export function glowLayers(ids: string[]) {
  return ids.flatMap((id, index) => {
    const passes = effects[id]?.glow;
    return passes?.length ? [{ index, passes }] : [];
  });
}

export function GlowFilters({ layers, prefix }: { layers: ReturnType<typeof glowLayers>; prefix: string }) {
  if (!layers.length) return null;
  return (
    <svg width="0" height="0" aria-hidden="true" className="filter-defs">
      <defs>
        {layers.map(({ index, passes }) => (
          <filter key={index} id={`${prefix}-${index}`} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
            {passes.map((pass, step) => {
              const input = step ? `merged${step - 1}` : "SourceGraphic";
              const source = pass.edge ? `edges${step}` : input;
              const { threshold, tint: [r, g, b], gain } = pass;
              const steepness = 1 / (1 - threshold);
              const matrix = `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${.2126 * steepness} ${.7152 * steepness} ${.0722 * steepness} 0 ${-threshold * steepness}`;
              return (
                <Fragment key={step}>
                  {pass.edge && (
                    <feConvolveMatrix in={input} order={3} kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" result={source} />
                  )}
                  <feColorMatrix in={source} type="matrix" values={matrix} result={`threshold${step}`} />
                  <feComponentTransfer in={source} result={`tint${step}`}>
                    <feFuncR type="linear" slope={r * gain} />
                    <feFuncG type="linear" slope={g * gain} />
                    <feFuncB type="linear" slope={b * gain} />
                  </feComponentTransfer>
                  <feComposite in={`tint${step}`} in2={`threshold${step}`} operator="in" result={`highlight${step}`} />
                  <feGaussianBlur in={`highlight${step}`} stdDeviation={`${Math.max(.25, pass.radiusX / 2)} ${Math.max(.25, pass.radiusY / 2)}`} result={`blur${step}`} />
                  <feComponentTransfer in={`blur${step}`} result={`glow${step}`}>
                    <feFuncA type="linear" slope={pass.opacity} />
                  </feComponentTransfer>
                  <feBlend in={input} in2={`glow${step}`} mode="screen" result={`merged${step}`} />
                </Fragment>
              );
            })}
            <feComposite in={`merged${passes.length - 1}`} in2="SourceAlpha" operator="in" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
