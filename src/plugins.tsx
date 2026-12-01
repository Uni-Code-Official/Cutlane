import { FolderOpen, PanelLeft, PanelRight, Puzzle, Trash2, X } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { capabilities, parsePlugin, pluginFileLimit, type Plugin, type PluginAction, type PanelSlot } from "./plugin-schema";

type Installed = { plugin: Plugin; enabled: boolean };
export type OpenPluginPanel = { plugin: Plugin; panel: Plugin["panels"][number] };
const storageKey = "cutlane.plugins.v1";
const dockNames: Record<PanelSlot, string> = { library: "Library", inspector: "Inspector", toolbar: "Toolbar" };

export function loadPlugins(): Installed[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 24).flatMap((item) => {
      try {
        return [{ plugin: parsePlugin(item.plugin), enabled: item.enabled === true }];
      } catch { return []; }
    });
  } catch { return []; }
}

export function savePlugins(plugins: Installed[]) {
  localStorage.setItem(storageKey, JSON.stringify(plugins));
}

export function PluginManager({
  installed, change, open,
}: {
  installed: Installed[];
  change: (installed: Installed[]) => void;
  open: (panel: OpenPluginPanel) => void;
}) {
  const [candidate, setCandidate] = useState<Plugin>();
  const [error, setError] = useState("");

  async function inspect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setCandidate(undefined);
    setError("");
    try {
      if (file.size > pluginFileLimit) throw new Error("Plugin manifest exceeds 64 KB.");
      const plugin = parsePlugin(JSON.parse(await file.text()));
      if (installed.length >= 24 && !installed.some((item) => item.plugin.id === plugin.id))
        throw new Error("Remove an installed plugin before adding another.");
      setCandidate(plugin);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return (
    <div className="plugin-manager">
      <label className="plugin-import"><FolderOpen size={15} /> Open plugin manifest
        <input type="file" accept=".json,application/json" onChange={(event) => void inspect(event)} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      {candidate && (
        <section className="plugin-record">
          <strong>{candidate.name} <small>{candidate.version}</small></strong>
          <p>This plugin requests these permissions.</p>
          <ul>{candidate.permissions.map((permission) => <li key={permission}>{capabilities[permission]}</li>)}</ul>
          <div className="plugin-actions">
            <button className="primary" onClick={() => {
              change([...installed.filter((item) => item.plugin.id !== candidate.id), { plugin: candidate, enabled: true }]);
              setCandidate(undefined);
            }}>{installed.some(({ plugin }) => plugin.id === candidate.id) ? "Approve update" : "Approve and install"}</button>
            <button onClick={() => setCandidate(undefined)}>Cancel</button>
          </div>
        </section>
      )}
      {!installed.length && <p className="quiet">No plugins installed.</p>}
      {installed.map(({ plugin, enabled }) => (
        <section className="plugin-record" key={plugin.id}>
          <strong><Puzzle size={15} /> {plugin.name} <small>{plugin.version}</small></strong>
          <div className="plugin-actions">
            <button aria-pressed={enabled} onClick={() => change(installed.map((item) =>
              item.plugin.id === plugin.id ? { ...item, enabled: !enabled } : item,
            ))}>{enabled ? "Disable" : "Enable"}</button>
            <button onClick={() => change(installed.filter((item) => item.plugin.id !== plugin.id))}>
              <Trash2 size={13} /> Remove
            </button>
          </div>
          {enabled && <div className="plugin-actions">{plugin.panels.map((panel) => (
            <button key={panel.id} onClick={() => open({ plugin, panel })}>
              {panel.slot === "inspector" ? <PanelRight size={13} /> : panel.slot === "library" ? <PanelLeft size={13} /> : <Puzzle size={13} />}
              {panel.title} <small>{dockNames[panel.slot]}</small>
            </button>
          ))}</div>}
          <details><summary>Permissions</summary><ul>{plugin.permissions.map((permission) => (
            <li key={permission}>{capabilities[permission]}</li>
          ))}</ul></details>
        </section>
      ))}
    </div>
  );
}

export function PluginPanel({ opened, close, run, busy, canTranscribe }: {
  opened: OpenPluginPanel;
  close: () => void;
  run: (action: PluginAction, input?: string) => void;
  busy: boolean;
  canTranscribe: boolean;
}) {
  const [failure, setFailure] = useState("");
  const { plugin, panel } = opened;
  const library = plugin.libraries.find(({ id }) => id === panel.library)!;

  async function importFile(action: PluginAction, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFailure("");
    try {
      if (file.size > 256_000) throw new Error("Choose an SRT or WebVTT file under 256 KB.");
      run(action, await file.text());
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  }

  return <section className="plugin-panel" aria-label={panel.title}>
    <header className="panel-header"><Puzzle size={15} /> {panel.title}
      <button aria-label="Close plugin panel" onClick={close}><X size={15} /></button>
    </header>
    <div>
      {panel.actions.map((key) => {
        const action = library.actions[key];
        return action.type === "captions.import" ? (
          <label className="plugin-import" aria-disabled={busy} key={key}>
            <FolderOpen size={14} /> {action.label}
            <input disabled={busy} type="file" accept=".srt,.vtt" onChange={(event) => void importFile(action, event)} />
          </label>
        ) : <button key={key} disabled={busy || (action.type === "captions.transcribe" && !canTranscribe)}
          onClick={() => run(action)}>{action.label}</button>;
      })}
      {panel.actions.some((key) => library.actions[key].type === "captions.transcribe") && (
        <p className="quiet">{canTranscribe ? "Uses the local Windows speech recognizer."
          : "Select an unlocked audio or video clip in the Windows editor."}</p>
      )}
      {failure && <p role="alert" className="error">{failure}</p>}
    </div>
  </section>;
}
