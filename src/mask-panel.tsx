import {
  Circle,
  Copy,
  Diamond,
  Eye,
  EyeOff,
  Move,
  RectangleHorizontal,
  RotateCcw,
  Square,
  Triangle,
  Trash2,
  Minus,
  PanelTop,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { timecode } from "./model";
import {
  createMask,
  defaults,
  editGeometry,
  maskAt,
  shapes,
  toggleMaskKey,
  type Geometry,
  type Mask,
  type Shape,
} from "./mask";

const icons = [
  Circle,
  Circle,
  Square,
  RectangleHorizontal,
  Diamond,
  Triangle,
  Minus,
  PanelTop,
];
const fields: [keyof Geometry, string, number, number][] = [
  ["x", "Position X (%)", -100, 200],
  ["y", "Position Y (%)", -100, 200],
  ["width", "Width (%)", 1, 200],
  ["height", "Height (%)", 1, 200],
  ["rotation", "Rotation (°)", -360, 360],
  ["feather", "Feather (%)", 0, 100],
  ["expansion", "Expansion (%)", -100, 100],
  ["rounding", "Corner roundness (%)", 0, 100],
  ["opacity", "Mask opacity (%)", 0, 100],
];
const shapeName = (shape: Shape) => shape[0].toUpperCase() + shape.slice(1);
const options = () =>
  shapes.map((shape) => (
    <option key={shape} value={shape.toLowerCase()}>
      {shape}
    </option>
  ));

export function MaskPanel({
  masks,
  active,
  select,
  update,
  at,
  length,
  fps,
  seek,
  guides,
  toggleGuides,
}: {
  masks: Mask[];
  active?: string;
  select: (id: string) => void;
  update: (next: Mask[]) => void;
  at: number;
  length: number;
  fps: number;
  seek: (at: number) => void;
  guides: boolean;
  toggleGuides: () => void;
}) {
  const mask = masks.find((item) => item.id === active) ?? masks.at(-1);
  const index = mask ? masks.indexOf(mask) : -1;
  const add = (shape: Shape) => {
    const item = createMask(shape);
    update([...masks, item]);
    select(item.id);
  };
  if (!mask)
    return (
      <div className="mask-panel">
        <p className="quiet">Choose a shape to mask the selected clip.</p>
        <div className="mask-shapes">
          {shapes.map((shape, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={shape}
                onClick={() => add(shape.toLowerCase() as Shape)}
              >
                <Icon size={15} />
                {shape}
              </button>
            );
          })}
        </div>
      </div>
    );
  const valid = at >= 0 && at < length;
  const pose = maskAt(mask, at);
  const exact = mask.keys.some((key) => Math.abs(key.at - at) < 0.0001);
  const patch = (value: Partial<Mask>) =>
    update(
      masks.map((item) => (item.id === mask.id ? { ...item, ...value } : item)),
    );
  const edit = (value: Partial<Geometry>) =>
    patch(editGeometry(mask, valid ? at : -1, value));
  function move(step: number) {
    const target = index + step;
    if (target < 0 || target >= masks.length) return;
    const next = [...masks];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  }
  return (
    <div className="mask-panel">
      <label className="field">
        <span>Mask stack</span>
        <select
          aria-label="Active mask"
          value={mask.id}
          onChange={(e) => select(e.currentTarget.value)}
        >
          {masks.map((item, i) => (
            <option key={item.id} value={item.id}>
              {i + 1}. {shapeName(item.shape)}
            </option>
          ))}
        </select>
      </label>
      <div className="mask-actions">
        <button
          type="button"
          title="Move mask up"
          aria-label="Move mask up"
          disabled={index === 0}
          onClick={() => move(-1)}
        >
          <ChevronUp size={14} />
        </button>
        <button
          type="button"
          title="Move mask down"
          aria-label="Move mask down"
          disabled={index === masks.length - 1}
          onClick={() => move(1)}
        >
          <ChevronDown size={14} />
        </button>
        <button
          type="button"
          title="Duplicate mask"
          aria-label="Duplicate mask"
          onClick={() => {
            const item = { ...mask, id: crypto.randomUUID() };
            update([...masks, item]);
            select(item.id);
          }}
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          title={mask.enabled ? "Disable mask" : "Enable mask"}
          aria-label={mask.enabled ? "Disable mask" : "Enable mask"}
          onClick={() => patch({ enabled: !mask.enabled })}
        >
          {mask.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <button
          type="button"
          title="Remove mask"
          aria-label="Remove mask"
          onClick={() => update(masks.filter((item) => item.id !== mask.id))}
        >
          <Trash2 size={14} />
        </button>
      </div>
      <label className="field">
        <span>Shape</span>
        <select
          aria-label="Mask shape"
          value={mask.shape}
          onChange={(e) => patch({ shape: e.currentTarget.value as Shape })}
        >
          {options()}
        </select>
      </label>
      <label className="field">
        <span>Combine</span>
        <select
          aria-label="Combine masks"
          value={mask.operation}
          onChange={(e) =>
            patch({ operation: e.currentTarget.value as Mask["operation"] })
          }
        >
          <option value="intersect">Intersect</option>
          <option value="add">Add</option>
          <option value="subtract">Subtract</option>
        </select>
      </label>
      <div className="mask-actions">
        <button
          type="button"
          className={mask.inverted ? "on" : ""}
          aria-pressed={mask.inverted}
          onClick={() => patch({ inverted: !mask.inverted })}
        >
          Invert
        </button>
        <button
          type="button"
          className={guides ? "on" : ""}
          aria-pressed={guides}
          onClick={toggleGuides}
        >
          <Move size={14} /> Handles
        </button>
        <button
          type="button"
          title="Reset mask geometry"
          aria-label="Reset mask geometry"
          onClick={() => edit(defaults)}
        >
          <RotateCcw size={14} />
        </button>
      </div>
      {fields
        .filter(([key]) => {
          if (
            key === "width" &&
            (mask.shape === "split" || mask.shape === "strip")
          )
            return false;
          if (
            key === "height" &&
            ["circle", "square", "split"].includes(mask.shape)
          )
            return false;
          return (
            key !== "rounding" || ["square", "rectangle"].includes(mask.shape)
          );
        })
        .map(([key, label, min, max]) => (
          <label className="field" key={key}>
            <span>{label}</span>
            <input
              aria-label={label}
              type="number"
              min={min}
              max={max}
              step={0.1}
              key={`${mask.id}-${key}-${pose[key]}`}
              defaultValue={Number(pose[key].toFixed(2))}
              onBlur={(e) => {
                const raw = e.currentTarget.value;
                const next =
                  raw && Number.isFinite(+raw)
                    ? Math.min(max, Math.max(min, +raw))
                    : pose[key];
                if (next !== pose[key]) edit({ [key]: next });
                e.currentTarget.value = String(next);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
          </label>
        ))}
      <div className="section-label">Mask animation</div>
      <label className="field">
        <span>Interpolation</span>
        <select
          aria-label="Mask interpolation"
          value={mask.interpolation ?? "linear"}
          onChange={(e) =>
            patch({
              interpolation: e.currentTarget.value as Mask["interpolation"],
            })
          }
        >
          <option value="linear">Linear</option>
          <option value="smooth">Smooth</option>
          <option value="hold">Hold</option>
        </select>
      </label>
      <button
        type="button"
        className="wide"
        disabled={!valid}
        onClick={() => patch(toggleMaskKey(mask, at))}
      >
        <Diamond size={14} fill={exact ? "currentColor" : "none"} />{" "}
        {exact ? "Remove mask keyframe" : "Add mask keyframe"}
      </button>
      {!!mask.keys.length && (
        <div className="key-list">
          {mask.keys.map((key) => (
            <button type="button" key={key.at} onClick={() => seek(key.at)}>
              {timecode(key.at, fps)}
            </button>
          ))}
        </div>
      )}
      <label className="field">
        <span>Add another mask</span>
        <select
          aria-label="Add another mask"
          value=""
          onChange={(e) => add(e.currentTarget.value as Shape)}
        >
          <option value="" disabled>
            Choose a shape
          </option>
          {options()}
        </select>
      </label>
    </div>
  );
}
