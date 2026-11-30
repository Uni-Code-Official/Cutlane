import {
  Check,
  ChevronDown,
  RectangleHorizontal,
  RectangleVertical,
  Square,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Asset, Project } from "./model";

export const ratios = [
  ["16:9", 16, 9],
  ["4:3", 4, 3],
  ["2.35:1", 235, 100],
  ["2:1", 2, 1],
  ["1.85:1", 185, 100],
  ["9:16", 9, 16],
  ["3:4", 3, 4],
  ["1:1", 1, 1],
] as const;

const even = (value: number) =>
  Math.max(240, Math.min(3840, Math.round(value / 2) * 2));
export const canvasName = (w: number, h: number) =>
  ratios.find(([, x, y]) => Math.abs(w / h - x / y) < 0.006)?.[0] ?? "Custom";

export function CanvasMenu({
  project,
  original,
  change,
  custom,
}: {
  project: Project;
  original?: Asset;
  change: (width: number, height: number) => void;
  custom: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  const name = canvasName(project.width, project.height);
  function apply(
    width: number,
    height: number,
    longEdge = Math.max(project.width, project.height),
  ) {
    const scale = longEdge / Math.max(width, height);
    change(even(width * scale), even(height * scale));
    setOpen(false);
  }
  return (
    <div ref={root} className="canvas-anchor">
      <button
        className="subtle canvas-ratio"
        aria-label="Canvas ratio"
        aria-expanded={open}
        title="Canvas ratio and resolution"
        onClick={() => setOpen((value) => !value)}
      >
        {name}
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="menu canvas-menu">
          <strong>Canvas ratio</strong>
          <button
            disabled={!original?.width || !original.height}
            onClick={() => {
              if (original)
                apply(
                  original.width,
                  original.height,
                  Math.max(original.width, original.height),
                );
            }}
          >
            Original <span>Match media</span>
          </button>
          <button
            onClick={() => {
              setOpen(false);
              custom();
            }}
          >
            Custom <span>Width × height</span>
          </button>
          <div className="canvas-ratios">
            {ratios.map(([label, width, height]) => {
              const Icon =
                width > height
                  ? RectangleHorizontal
                  : width < height
                    ? RectangleVertical
                    : Square;
              return (
                <button
                  key={label}
                  aria-pressed={name === label}
                  onClick={() => apply(width, height)}
                >
                  {name === label ? <Check size={14} /> : <Icon size={14} />}{" "}
                  {label}
                </button>
              );
            })}
          </div>
          <strong>Canvas resolution</strong>
          <div className="canvas-resolutions">
            {[1280, 1920, 2560, 3840].map((edge) => (
              <button
                key={edge}
                aria-pressed={edge === Math.max(project.width, project.height)}
                onClick={() => apply(project.width, project.height, edge)}
              >
                {
                  (
                    {
                      1280: "720p",
                      1920: "1080p",
                      2560: "1440p",
                      3840: "4K",
                    } as Record<number, string>
                  )[edge]
                }
              </button>
            ))}
          </div>
          <small>
            {project.width} × {project.height} pixels
          </small>
        </div>
      )}
    </div>
  );
}
