import type { Project, ProjectActivity } from "./model";

export function readEditorName() { return localStorage.getItem("cutlane.editor-name") ?? ""; }

export function describeProjectEdit(before: Project, after: Project) {
  const changes: string[] = [];
  const describe = (kind: string, from: { id: string }[], to: { id: string }[]) => {
    const previous = new Map(from.map((item) => [item.id, item]));
    const next = new Set(to.map(({ id }) => id));
    for (const item of to) {
      const old = previous.get(item.id);
      if (!old) changes.push(`Added ${kind}: ${itemName(item)}`);
      else if (old !== item && !same(old, item)) changes.push(`Edited ${kind}: ${itemName(item)}`);
    }
    for (const item of from) if (!next.has(item.id)) changes.push(`Removed ${kind}: ${itemName(item)}`);
  };
  if (before.name !== after.name) changes.push(`Renamed project to ${after.name}`);
  if (before.width !== after.width || before.height !== after.height || before.fps !== after.fps)
    changes.push(`Set canvas to ${after.width} × ${after.height} at ${after.fps} fps`);
  describe("clip", before.clips, after.clips);
  describe("track", before.tracks, after.tracks);
  describe("media", before.assets, after.assets);
  describe("marker", before.markers ?? [], after.markers ?? []);
  describe("timeline", before.sequences ?? [], after.sequences ?? []);
  if (!changes.length && before.tracks.some(({ id }, index) => id !== after.tracks[index]?.id)) changes.push("Reordered tracks");
  const summary = changes.slice(0, 4).join(" · ");
  return summary ? `${summary}${changes.length > 4 ? ` · ${changes.length - 4} more` : ""}` : "Changed project settings";
}

export function appendProjectActivity(project: Project, prior: ProjectActivity[], event: ProjectActivity): Project {
  return { ...project, activity: [...prior, event].slice(-500) };
}

function itemName(item: { id: string }) {
  const content = item as { id: string; label?: string; name?: string };
  return content.label || content.name || content.id;
}

function dictionary(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function same(a: unknown, b: unknown): boolean {
  if (a === b || a == null && b == null) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, index) => same(value, b[index]));
  if (!dictionary(a) || !dictionary(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => same(a[key], b[key]));
}

function items(values: unknown): values is ({ id: string } & Record<string, unknown>)[] {
  return Array.isArray(values) && values.every((value) => dictionary(value) && typeof value.id === "string");
}

export function mergeProjectRevisions(base: Project, local: Project, incoming: Project) {
  const conflicts: string[] = [];
  const display = (path: string, property: string) => `${path} / ${property}`;
  function merge(a: unknown, b: unknown, c: unknown, path: string): unknown {
    if (same(a, b)) return c;
    if (same(a, c) || same(b, c)) return b;
    if (items(a) && items(b) && items(c)) {
      const original = new Map(a.map((item) => [item.id, item]));
      const ours = new Map(b.map((item) => [item.id, item]));
      const theirs = new Map(c.map((item) => [item.id, item]));
      const surviving = (values: { id: string }[]) => values.map(({ id }) => id)
        .filter((id) => original.has(id) && ours.has(id) && theirs.has(id));
      const baseOrder = surviving(a), localOrder = surviving(b), incomingOrder = surviving(c);
      const reordered = !same(baseOrder, localOrder), incomingReordered = !same(baseOrder, incomingOrder);
      if (reordered && incomingReordered && !same(localOrder, incomingOrder)) conflicts.push(display(path, "order"));
      const primary = incomingReordered && !reordered ? c : b;
      const secondary = primary === b ? c : b;
      const order = primary.map(({ id }) => id);
      for (let i = 0; i < secondary.length; i++) {
        const id = secondary[i].id;
        if (order.includes(id)) continue;
        const before = secondary.slice(i + 1).find((item) => order.includes(item.id));
        order.splice(before ? order.indexOf(before.id) : order.length, 0, id);
      }
      return order.map((id) => merge(original.get(id), ours.get(id), theirs.get(id),
        display(path, itemName((ours.get(id) ?? theirs.get(id))!)))).filter((item) => item !== undefined);
    }
    if (dictionary(a) && dictionary(b) && dictionary(c)) {
      const fields = new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c)]);
      return Object.fromEntries([...fields].map((key) => [key, merge(a[key], b[key], c[key], display(path, key))]));
    }
    conflicts.push(path);
    return b;
  }
  const { activity: baseActivity, ...prior } = base;
  const { activity: localActivity, ...ours } = local;
  const { activity: remoteActivity, ...remote } = incoming;
  const project = merge(prior, ours, remote, "Project") as Project;
  const activity = new Map((baseActivity ?? []).concat(localActivity ?? [], remoteActivity ?? []).map((event) => [event.id, event]));
  project.activity = [...activity.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-500);
  const inspect = (section: Pick<Project, "clips" | "tracks">, path: string) => {
    const tracks = new Set(section.tracks.map(({ id }) => id)), media = new Set(project.assets.map(({ id }) => id));
    for (const clip of section.clips) {
      if (!tracks.has(clip.trackId) || clip.assetId && !media.has(clip.assetId)) conflicts.push(display(path, `${clip.label} source or track`));
      if (clip.compound) inspect(clip.compound, display(path, clip.label));
    }
  };
  inspect(project, "Main timeline");
  for (const timeline of project.sequences ?? []) inspect(timeline, timeline.name);
  return { project, conflicts: [...new Set(conflicts)] };
}
