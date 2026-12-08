import type { CanvasContext } from "./title-canvas";

export const backgroundModes = ["Gradient", "Film grain", "Bokeh", "Particles"] as const;

export function paintAnimatedBackground(ctx: CanvasContext, mode: string, time: number, period: number, color: string, opacity: number) {
  const { width, height } = ctx.canvas;
  const turn = 2 * Math.PI;
  const phase = (time % period) / period * turn;
  const size = Math.min(width, height);
  const seed = (index: number) => {
    const n = Math.sin(index * 13.451 + 4.2) * 43758.5453;
    return n - Math.floor(n);
  };
  ctx.save();
  ctx.globalAlpha = opacity;
  if (mode === "Gradient") {
    const dx = width * .52 * Math.cos(phase), dy = height * .52 * Math.sin(phase);
    const gradient = ctx.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
    gradient.addColorStop(0, "#0b1021");
    gradient.addColorStop(.58, color);
    gradient.addColorStop(1, "#141125");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = "#10121a";
    ctx.fillRect(0, 0, width, height);
    if (mode === "Film grain") {
      const cell = Math.max(2, Math.round(size / 45));
      const tick = Math.floor((time % period) / period * 36);
      const columns = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      for (let i = 0; i < columns * rows; i++) {
        const shade = seed(i * 11 + tick * 719);
        ctx.globalAlpha = opacity * (.035 + shade * .11);
        ctx.fillStyle = shade > .55 ? color : "#000000";
        ctx.fillRect((i % columns) * cell, Math.floor(i / columns) * cell, cell, cell);
      }
    } else {
      const bokeh = mode === "Bokeh";
      for (let i = 0; i < (bokeh ? 22 : 75); i++) {
        const angle = phase + seed(i * 7 + 6) * turn;
        const x = width * (seed(i * 7 + 1) + .055 * Math.sin(angle));
        const y = height * (seed(i * 7 + 2) + .07 * Math.cos(angle));
        const r = Math.max(1, size * (bokeh ? .025 + .072 * seed(i * 7 + 3) : .0015 + .0042 * seed(i * 7 + 3)));
        ctx.globalAlpha = opacity * (.16 + .38 * (.5 + .5 * Math.sin(angle)));
        if (bokeh) {
          const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
          glow.addColorStop(0, color);
          glow.addColorStop(1, `${color}00`);
          ctx.fillStyle = glow;
        } else ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, turn);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
