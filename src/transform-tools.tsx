import { useState } from "react";
import { keyChannels, type Clip, type KeyChannel, type Project } from "./model";
import { expressionLabel, parseTransformExpression } from "./transform-expressions";
import { Select } from "./select";

export function TransformTools({ clip, project, apply }: { clip: Clip; project: Project; apply: (fields: Partial<Clip>) => void }) {
  const [parent, setParent] = useState(clip.motionParent ?? "");
  const [notice, setNotice] = useState("");
  const [formulas, setFormulas] = useState(() => Object.fromEntries(keyChannels.map((channel) =>
    [channel, expressionLabel(clip.transformExpressions?.[channel])])) as Record<KeyChannel, string>);
  const ids = new Map(project.clips.map((item) => [item.id, item]));
  const eligible = new Set(project.tracks.filter(({ kind }) => kind === "video" || kind === "text").map(({ id }) => id));
  const possible = project.clips.filter((item) => {
    if (!eligible.has(item.trackId) || item.compound) return false;
    const seen = new Set([clip.id]);
    let cursor: Clip | undefined = item;
    while (cursor) {
      if (seen.has(cursor.id) || seen.size > 8) return false;
      seen.add(cursor.id);
      cursor = cursor.motionParent ? ids.get(cursor.motionParent) : undefined;
    }
    return true;
  });
  return <form className="editor-form" onSubmit={(event) => {
    event.preventDefault();
    try {
      const transformExpressions: Clip["transformExpressions"] = {};
      for (const channel of keyChannels) {
        const value = parseTransformExpression(formulas[channel]);
        if (value) transformExpressions[channel] = value;
      }
      const next = possible.some(({ id }) => id === parent) ? parent : undefined;
      apply({ motionParent: next, motionParentAt: next && next === clip.motionParent ? clip.motionParentAt : undefined,
        transformExpressions: Object.keys(transformExpressions).length ? transformExpressions : undefined,
        expressionOffset: clip.expressionOffset });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }}>
    <label className="field"><span>Follow layer</span>
      <Select aria-label="Follow layer" value={possible.some(({ id }) => id === parent) ? parent : ""} onChange={setParent}>
        <option value="">Independent</option>{possible.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </Select></label>
    <p className="minor-copy">A child follows changes in the parent’s position, scale and rotation. Its starting transform stays editable.</p>
    <fieldset><legend>Expressions</legend>
      {keyChannels.map((channel) => <label className="field" key={channel}><span>{channel}</span>
        <input aria-label={`${channel} expression`} value={formulas[channel]} autoComplete="off" spellCheck={false} maxLength={72}
          onChange={(event) => setFormulas({ ...formulas, [channel]: event.currentTarget.value })} />
      </label>)}
      <p className="minor-copy"><code>wiggle(2, 5)</code> moves irregularly, <code>loop(3, 5)</code> oscillates every 3 seconds and <code>link(x, 0.5, 0)</code> follows the underlying X position.</p>
    </fieldset>
    {notice && <p className="error" role="alert">{notice}</p>}
    <button type="submit" className="primary">Apply transform settings</button>
  </form>;
}
