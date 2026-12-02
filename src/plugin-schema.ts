export const capabilities = {
  "timeline.markers": "Add a marker at the playhead in the current timeline",
  "timeline.captions": "Add editable caption clips to the current timeline",
  "media.transcribe": "Read the selected clip’s audio for local speech recognition",
} as const;
export type Capability = keyof typeof capabilities;
export type Caption = { start: number; end: number; text: string; words?: import("./model").CaptionWord[] };
export type PluginAction =
  | { type: "timeline.marker"; label: string; name: string; color: string }
  | { type: "captions.import"; label: string }
  | { type: "captions.transcribe"; label: string };
export type PanelSlot = "library" | "inspector" | "toolbar";
export type Plugin = {
  apiVersion: 1;
  id: string;
  name: string;
  version: string;
  permissions: Capability[];
  libraries: { id: string; actions: Record<string, PluginAction> }[];
  panels: { id: string; title: string; slot: PanelSlot; library: string; actions: string[] }[];
};

export const pluginFileLimit = 64 * 1024;
const identifier = /^[a-z][a-z0-9-]{0,59}$/;
const id = (value: unknown): value is string => typeof value === "string" && identifier.test(value);
const label = (value: unknown): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= 100 && !/[\u0000-\u001f]/.test(value);
const own = (value: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(value, key);

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a JSON object.");
  return value as Record<string, unknown>;
}

function items(value: unknown, min: number, max: number) {
  if (!Array.isArray(value) || value.length < min || value.length > max)
    throw new Error(`Expected ${min}–${max} entries.`);
  return value as unknown[];
}

export function parsePlugin(value: unknown): Plugin {
  const source = record(value);
  if (source.apiVersion !== 1 || !id(source.id) || !label(source.name) ||
      typeof source.version !== "string" || !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(source.version))
    throw new Error("Use plugin API 1, a lowercase ID, a name and a major.minor.patch version.");
  const permissions = items(source.permissions, 1, 3).map((permission) => {
    if (typeof permission !== "string" || !own(capabilities, permission))
      throw new Error("Unknown plugin permission.");
    return permission as Capability;
  });
  if (new Set(permissions).size !== permissions.length) throw new Error("Permissions must be unique.");
  const used = new Set<Capability>();
  const libraries: Plugin["libraries"] = items(source.libraries, 1, 8).map((value) => {
    const library = record(value);
    if (!id(library.id)) throw new Error("Every library needs a lowercase ID.");
    const actions: Record<string, PluginAction> = Object.create(null);
    const entries = Object.entries(record(library.actions));
    if (!entries.length || entries.length > 12) throw new Error("A library needs 1–12 actions.");
    for (const [key, value] of entries) {
      const action = record(value);
      if (!id(key) || !label(action.label)) throw new Error("Each action needs an ID and a label.");
      if (action.type === "timeline.marker") {
        if (!label(action.name) || typeof action.color !== "string" || !/^#[0-9a-f]{6}$/i.test(action.color))
          throw new Error("A marker action needs a name and a hex color.");
        used.add("timeline.markers");
        actions[key] = { type: action.type, label: action.label, name: action.name, color: action.color };
      } else if (action.type === "captions.import" || action.type === "captions.transcribe") {
        used.add("timeline.captions");
        if (action.type === "captions.transcribe") used.add("media.transcribe");
        actions[key] = { type: action.type, label: action.label };
      } else {
        throw new Error("Unknown editor action.");
      }
    }
    return { id: library.id, actions };
  });
  if (new Set(libraries.map((library) => library.id)).size !== libraries.length)
    throw new Error("Library IDs must be unique.");
  const panels: Plugin["panels"] = items(source.panels, 1, 8).map((value) => {
    const panel = record(value);
    if (!id(panel.id) || !label(panel.title) ||
        (panel.slot !== "library" && panel.slot !== "inspector" && panel.slot !== "toolbar"))
      throw new Error("A panel needs an ID, a title and a supported dock.");
    const library = libraries.find(({ id }) => id === panel.library);
    if (!library) throw new Error("A panel references an unknown library.");
    const actions = items(panel.actions, 1, 12).map((key) => {
      if (!id(key) || !own(library.actions, key)) throw new Error("A panel references an unknown action.");
      return key;
    });
    if (new Set(actions).size !== actions.length) throw new Error("Panel actions must be unique.");
    return { id: panel.id, title: panel.title, slot: panel.slot, library: library.id, actions };
  });
  if (new Set(panels.map((panel) => panel.id)).size !== panels.length)
    throw new Error("Panel IDs must be unique.");
  if (permissions.length !== used.size || !permissions.every((permission) => used.has(permission)))
    throw new Error("Declare exactly the permissions used by the plugin’s actions.");
  return {
    apiVersion: 1, id: source.id, name: source.name, version: source.version, permissions, libraries, panels,
  };
}
