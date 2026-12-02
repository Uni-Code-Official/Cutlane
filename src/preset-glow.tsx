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
  pulse?: number[];
  offset?: number[];
  glitter?: boolean;
};

const effects: Record<string, { glow?: GlowPass[] }> = records as Record<string, { glow?: GlowPass[] }>;

export function glowLayers(ids: string[]) {
  return ids.flatMap((id, index) => {
    const passes = effects[id]?.glow;
    return passes?.length ? [{ index, passes }] : [];
  });
}

export function GlowFilters({ layers, prefix, time = 0 }: { layers: ReturnType<typeof glowLayers>; prefix: string; time?: number }) {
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
              const [hz, minimum] = pass.pulse ?? [0, 1];
              const amount = pass.opacity * (minimum + (1 - minimum) * (.5 + .5 * Math.sin(2 * Math.PI * hz * time)));
              const origin = pass.offset ? `offset${step}` : `blur${step}`;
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
                  {pass.glitter && <>
                    <feTurbulence baseFrequency=".22" numOctaves={1} seed={1+Math.floor(time*12)%31} result={`grain${step}`} />
                    <feColorMatrix in={`grain${step}`} values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.7 0 0 0 -.34"
                      result={`sparkle${step}`} />
                    <feComposite in={`highlight${step}`} in2={`sparkle${step}`} operator="in" result={`speckle${step}`} />
                  </>}
                  <feGaussianBlur in={pass.glitter ? `speckle${step}` : `highlight${step}`}
                    stdDeviation={`${Math.max(.25, pass.radiusX / 2)} ${Math.max(.25, pass.radiusY / 2)}`} result={`blur${step}`} />
                  {pass.offset && <feOffset in={`blur${step}`} dx={pass.offset[0]} dy={pass.offset[1]} result={origin} />}
                  <feComponentTransfer in={origin} result={`glow${step}`}>
                    <feFuncA type="linear" slope={amount} />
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
