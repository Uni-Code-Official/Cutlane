import { useRef, type PointerEvent } from "react";
import { clamp, poseAt, type Clip } from "./model";
import { maskAt, type Mask, type Geometry } from "./mask";

export type MaskEdit = {
  clip: Clip;
  mask: Mask;
  update: (change: Partial<Geometry> | null, commit: boolean) => void;
};
export function MaskHandles({
  clip,
  mask,
  update,
  time,
  width,
  height,
}: MaskEdit & { time: number; width: number; height: number }) {
  const pose = poseAt(clip, time - clip.start);
  const g = maskAt(mask, time - clip.start);
  const short = Math.min(width, height);
  const equal = mask.shape === "circle" || mask.shape === "square";
  const rx = (g.width * short) / 200,
    ry = ((equal ? g.width : g.height) * short) / 200;
  const cx = (width * g.x) / 100,
    cy = (height * g.y) / 100;
  const edge = 2 * Math.hypot(width, height);
  const band = mask.shape === "strip";
  const corner = (Math.min(rx, ry) * g.rounding) / 100;
  const outline =
    mask.shape === "circle" || mask.shape === "ellipse" ? (
      <ellipse rx={rx} ry={ry} />
    ) : mask.shape === "diamond" ? (
      <polygon points={`0,${-ry} ${rx},0 0,${ry} ${-rx},0`} />
    ) : mask.shape === "triangle" ? (
      <polygon points={`0,${-ry} ${rx},${ry} ${-rx},${ry}`} />
    ) : mask.shape === "split" ? (
      <line x1={-edge} x2={edge} y1={0} y2={0} />
    ) : (
      <rect
        x={band ? -edge : -rx}
        y={-ry}
        width={2 * (band ? edge : rx)}
        height={2 * ry}
        rx={band ? 0 : corner}
      />
    );
  const drag = useRef<{
    mode: "move" | "size";
    x: number;
    y: number;
    rect: DOMRect;
    start: Geometry;
    last?: Partial<Geometry>;
  } | null>(null);
  function down(e: PointerEvent<SVGCircleElement>, mode: "move" | "size") {
    if (e.button !== 0) return;
    const canvas = e.currentTarget.closest(".viewer-canvas");
    if (!canvas) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      mode,
      x: e.clientX,
      y: e.clientY,
      rect: canvas.getBoundingClientRect(),
      start: g,
    };
  }
  function move(e: PointerEvent<SVGCircleElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = ((e.clientX - d.x) * width) / d.rect.width,
      dy = ((e.clientY - d.y) * height) / d.rect.height;
    const a = (pose.rotation * Math.PI) / 180,
      s = pose.scale / 100;
    const u =
      ((dx * Math.cos(a) + dy * Math.sin(a)) / s) * (clip.flipX ? -1 : 1);
    const v =
      ((-dx * Math.sin(a) + dy * Math.cos(a)) / s) * (clip.flipY ? -1 : 1);
    if (d.mode === "move")
      d.last = {
        x: clamp(d.start.x + (u * 100) / width, -100, 200),
        y: clamp(d.start.y + (v * 100) / height, -100, 200),
      };
    else {
      const r = (d.start.rotation * Math.PI) / 180;
      const x = ((u * Math.cos(r) + v * Math.sin(r)) * 200) / short,
        y = ((-u * Math.sin(r) + v * Math.cos(r)) * 200) / short;
      d.last = {
        ...(band
          ? {}
          : {
              width: clamp(d.start.width + (equal ? (x + y) / 2 : x), 1, 200),
            }),
        ...(!equal ? { height: clamp(d.start.height + y, 1, 200) } : {}),
      };
    }
    update(d.last, false);
  }
  function finish(commit: boolean) {
    const last = drag.current?.last;
    drag.current = null;
    update(commit ? (last ?? null) : null, commit);
  }
  const events = {
    onPointerMove: move,
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  };
  return (
    <svg
      className="mask-guide"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-label="Mask handles"
      style={{
        transform: `translate(${pose.x}%,${pose.y}%) rotate(${pose.rotation}deg) scale(${(pose.scale / 100) * (clip.flipX ? -1 : 1)},${(pose.scale / 100) * (clip.flipY ? -1 : 1)})`,
      }}
    >
      <g transform={`translate(${cx} ${cy}) rotate(${g.rotation})`}>
        <g className="mask-outline">{outline}</g>
        <circle
          className="mask-handle mask-move"
          r={short * 0.018}
          onPointerDown={(e) => down(e, "move")}
          {...events}
        >
          <title>Move mask</title>
        </circle>
        {mask.shape !== "split" && (
          <circle
            className="mask-handle mask-size"
            r={short * 0.016}
            cx={band ? 0 : rx}
            cy={ry}
            onPointerDown={(e) => down(e, "size")}
            {...events}
          >
            <title>Resize mask</title>
          </circle>
        )}
      </g>
    </svg>
  );
}
