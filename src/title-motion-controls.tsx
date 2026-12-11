import { PresetCurveControls } from "./preset-curve-controls";
import { Select } from "./select";
import { titleAnimation, type MotionOrder, type TitleAnimation } from "./title-motion";

export function TitleMotionControls({ animation, length, onChange }: {
  animation: TitleAnimation;
  length: number;
  onChange: (next: TitleAnimation | undefined) => void;
}) {
  const profile = titleAnimation(animation.id);
  if (!profile) return null;
  const edit = (next: Partial<TitleAnimation>) => onChange({ ...animation, ...next });
  const slider = (name: string, key: "strength" | "speed" | "stagger" | "delay" | "amount",
    value: number, min: number, max: number, step: number,
  ) => (
    <label className="field title-motion-slider">
      <span>{name}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(event) => edit({ [key]: Number(event.currentTarget.value) })} />
      <output>{Number(value.toFixed(2))}</output>
    </label>
  );
  const amount = profile.adjust;
  const setParameter = (key: string, value: string | number) =>
    edit({ parameters: { ...animation.parameters, [key]: value } });
  const direction = profile.direction === "horizontal" ? ["Left to right", "Right to left"]
    : profile.direction === "vertical" ? ["Down", "Up"] : ["Bottom edge", "Top edge"];
  return <>
    <div className="section-label">{profile.name}</div>
    {slider("Strength", "strength", animation.strength ?? 1, 0, 2, .05)}
    {slider("Speed", "speed", animation.speed ?? 1, .25, 4, .05)}
    <PresetCurveControls value={animation.strengthKeys} length={length} change={(strengthKeys) => edit({ strengthKeys })} />
    {slider("Delay (s)", "delay", animation.delay ?? 0, 0, 10, .01)}
    {profile.unit !== "block" && <>
      {slider("Stagger (s)", "stagger", animation.stagger ?? profile.stagger, 0, 2, .01)}
      <label className="field">
        <span>Order</span>
        <Select value={animation.order ?? "forward"} onChange={(value) => edit({ order: value as MotionOrder })}>
          <option value="forward">{profile.unit === "line" ? "Top to bottom" : "Reading order"}</option>
          <option value="reverse">{profile.unit === "line" ? "Bottom to top" : "Reverse reading order"}</option>
          <option value="center">Center out</option>
          <option value="random">Random</option>
        </Select>
      </label>
      {animation.order === "random" && <label className="field">
        <span>Random seed</span>
        <input type="number" min={0} max={65535} value={animation.seed ?? 0}
          onChange={(event) => edit({ seed: Math.min(65535, Math.max(0, Math.trunc(Number(event.currentTarget.value)))) })} />
      </label>}
    </>}
    {profile.direction && <label className="field">
      <span>{profile.direction === "hinge" ? "Hinge edge" : "Direction"}</span>
      <Select value={animation.reverse ? "reverse" : "forward"} onChange={(value) => edit({ reverse: value === "reverse" })}>
        <option value="forward">{direction[0]}</option>
        <option value="reverse">{direction[1]}</option>
      </Select>
    </label>}
    {amount && slider(amount.label, "amount", animation.amount ?? amount.default, amount.min, amount.max, amount.step)}
    {profile.options?.map((option) => {
      const value = animation.parameters?.[option.key] ?? option.default;
      if (option.type === "number") return (
        <label key={option.key} className="field title-motion-slider">
          <span>{option.label}</span>
          <input type="range" min={option.min} max={option.max} step={option.step} value={value}
            onChange={(event) => setParameter(option.key, Number(event.currentTarget.value))} />
          <output>{value}</output>
        </label>
      );
      return <label key={option.key} className="field">
        <span>{option.label}</span>
        {option.type === "select" ? <Select value={String(value)} onChange={(next) => setParameter(option.key, next)}>
          {option.values?.map((item) => <option key={item} value={item}>{item}</option>)}
        </Select> : <input type={option.type} maxLength={200} value={value}
          onChange={(event) => setParameter(option.key, event.currentTarget.value)} />}
      </label>;
    })}
    {profile.tint && <label className="field">
      <span>Tint</span>
      <input type="color" value={animation.tint ?? profile.color ?? "#ffffff"}
        onChange={(event) => edit({ tint: event.currentTarget.value })} />
    </label>}
    {profile.cursor && <label className="field">
      <span>Cursor</span>
      <Select value={animation.cursor ?? (profile.typing === "lines" ? "block" : "bar")}
        onChange={(value) => edit({ cursor: value as TitleAnimation["cursor"] })}>
        <option value="bar">Bar</option>
        <option value="block">Block</option>
        <option value="underline">Underline</option>
        <option value="none">Hidden</option>
      </Select>
    </label>}
    <button className="wide" onClick={() => onChange(undefined)}>Remove text animation</button>
  </>;
}
