import { Move, MoveDiagonal } from "lucide-react";
import { useRef, type PointerEvent } from "react";
import { clamp, poseAt, type Clip } from "./model";
import {
  maskAt,
  maxMaskPoints,
  type Mask,
  type Geometry,
  type MaskPoint,
} from "./mask";

export type MaskEdit = {
  clip: Clip;
  mask: Mask;
  update: (change: Partial<Geometry> | null, commit: boolean) => void;
  draw?: MaskPoint[];
  addPoint: (point: MaskPoint) => void;
  editPoint: (
    index: number,
    point: MaskPoint | null,
    commit: boolean,
  ) => void;
};

export function MaskHandles({
  clip,
  mask,
  update,
  draw,
  addPoint,
  editPoint,
  time,
  width,
  height,
}: MaskEdit & { time: number; width: number; height: number }) {
  const pose = poseAt(clip, time - clip.start);
  const g = maskAt(mask, time - clip.start);
  const short = Math.min(width, height);
  const equal = mask.shape === "circle" || mask.shape === "square";
  const ellipse = mask.shape === "circle" || mask.shape === "ellipse";
  const rx = (g.width * short) / 200;
  const ry = ((equal ? g.width : g.height) * short) / 200;
  const cx = (width * g.x) / 100,
    cy = (height * g.y) / 100;
  const edge = 2 * Math.hypot(width, height);
  const band = mask.shape === "strip",
    split = mask.shape === "split";
  const custom = mask.shape === "custom";
  const vertices = draw ?? mask.points ?? [];
  const points = vertices.map(([x, y]) => `${x * rx},${y * ry}`).join(" ");
  const corner = (Math.min(rx, ry) * g.rounding) / 100;
  const outline = ellipse ? (
    <ellipse rx={rx} ry={ry} />
  ) : custom ? (
    draw ? (
      <polyline points={points} />
    ) : (
      <polygon points={points} />
    )
  ) : mask.shape === "diamond" ? (
    <polygon points={`0,${-ry} ${rx},0 0,${ry} ${-rx},0`} />
  ) : mask.shape === "triangle" ? (
    <polygon points={`0,${-ry} ${rx},${ry} ${-rx},${ry}`} />
  ) : split ? (
    <line x1={-edge} x2={edge} />
  ) : (
    <rect
      x={band ? -edge : -rx}
      y={-ry}
      width={2 * (band ? edge : rx)}
      height={2 * ry}
      rx={band ? 0 : corner}
    />
  );
  const transform = useRef<SVGGElement>(null);
  const drag = useRef<{
    mode: "move" | "size" | number;
    matrix: DOMMatrix;
    pointer: number;
    origin: DOMPoint;
    start: Geometry;
    last?: Partial<Geometry>;
    point?: MaskPoint;
  } | null>(null);
  const factor = ellipse ? Math.SQRT1_2 : mask.shape === "diamond" ? 0.5 : 1;
  const handleSize = Math.min(70, Math.max(34, short * 0.065));

  function down(e: PointerEvent<SVGElement>, mode: "move" | "size" | number) {
    if (e.button !== 0 || draw) return;
    const matrix = (
      mode === "move"
        ? (transform.current?.parentElement as SVGGraphicsElement | null)
        : transform.current
    )
      ?.getScreenCTM()
      ?.inverse();
    if (!matrix || !Number.isFinite(matrix.a)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      mode,
      matrix,
      pointer: e.pointerId,
      origin: new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix),
      start: g,
    };
  }
  function move(e: PointerEvent<SVGElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      d.matrix,
    );
    const dx = point.x - d.origin.x,
      dy = point.y - d.origin.y;
    if (typeof d.mode === "number") {
      d.point = [clamp(point.x / rx, -20, 20), clamp(point.y / ry, -20, 20)];
      editPoint(d.mode, d.point, false);
      return;
    }
    if (d.mode === "move") {
      d.last = {
        x: clamp(d.start.x + (dx * 100) / width, -100, 200),
        y: clamp(d.start.y + (dy * 100) / height, -100, 200),
      };
    } else {
      const x = (dx * 200) / (short * factor),
        y = (dy * 200) / (short * factor);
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
  function finish(e: PointerEvent<SVGElement>, commit: boolean) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    if (typeof d.mode === "number")
      editPoint(d.mode, commit ? (d.point ?? null) : null, commit);
    else update(commit ? (d.last ?? null) : null, commit);
  }
  const events = {
    onPointerMove: move,
    onPointerUp: (e: PointerEvent<SVGElement>) => finish(e, true),
    onLostPointerCapture: (e: PointerEvent<SVGElement>) => finish(e, false),
  };
  function handle(x: number, y: number, mode: "move" | "size") {
    const Icon = mode === "move" ? Move : MoveDiagonal;
    return (
      <g
        transform={`translate(${x} ${y})`}
        className={`mask-handle mask-${mode}`}
        onPointerDown={(e) => down(e, mode)}
        {...events}
      >
        <title>{mode === "move" ? "Move mask" : "Resize mask"}</title>
        <rect
          x={-handleSize / 2}
          y={-handleSize / 2}
          width={handleSize}
          height={handleSize}
          rx={handleSize * 0.22}
        />
        <Icon
          x={-handleSize * 0.32}
          y={-handleSize * 0.32}
          width={handleSize * 0.64}
          height={handleSize * 0.64}
        />
      </g>
    );
  }
  return (
    <svg
      className={`mask-guide ${draw ? "drawing" : ""}`}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-label={draw ? "Draw custom mask" : "Mask handles"}
      onPointerDown={(e) => {
        if (!draw || e.button !== 0) return;
        e.stopPropagation();
        const matrix = transform.current?.getScreenCTM()?.inverse();
        if (!matrix || draw.length >= maxMaskPoints) return;
        const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          matrix,
        );
        addPoint([point.x / rx, point.y / ry]);
      }}
    >
      <g
        transform={
          `translate(${width * (0.5 + pose.x / 100)} ${height * (0.5 + pose.y / 100)}) ` +
          `rotate(${pose.rotation}) scale(${(pose.scale / 100) * (clip.flipX ? -1 : 1)} ${(pose.scale / 100) * (clip.flipY ? -1 : 1)}) ` +
          `translate(${-width / 2} ${-height / 2})`
        }
      >
        <g
          ref={transform}
          transform={`translate(${cx} ${cy}) rotate(${g.rotation})`}
        >
          {split && !draw && (
            <rect
              className="mask-hit"
              x={-edge}
              y={-edge}
              width={2 * edge}
              height={edge}
              onPointerDown={(e) => down(e, "move")}
              {...events}
            />
          )}
          <g
            className={`mask-outline ${draw ? "" : "mask-hit"}`}
            onPointerDown={(e) => down(e, "move")}
            {...events}
          >
            {outline}
          </g>
          {(!custom || (!draw && vertices.length >= 3)) && !draw && (
            <>
              {handle(0, 0, "move")}
              {!split && handle(band ? 0 : rx * factor, ry * factor, "size")}
            </>
          )}
          {custom &&
            vertices.map(([x, y], index) => (
              <rect
                key={index}
                className={`mask-vertex ${draw ? "" : "editable"}`}
                x={x * rx - handleSize / 4}
                y={y * ry - handleSize / 4}
                width={handleSize / 2}
                height={handleSize / 2}
                rx={handleSize / 10}
                onPointerDown={(e) => down(e, index)}
                {...events}
              />
            ))}
        </g>
      </g>
    </svg>
  );
}
