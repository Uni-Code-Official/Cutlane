import {
  ArrowRight,
  Clapperboard,
  Crosshair,
  Film,
  FolderOpen,
  History,
  Image,
  Keyboard,
  Plus,
  Settings2,
  Sparkles,
} from "lucide-react";

export type Recent = { name: string; path: string; at: number };
export function recentProjects(): Recent[] {
  try {
    const items: unknown = JSON.parse(
      localStorage.getItem("cutlane.recent") ?? "[]",
    );
    return Array.isArray(items)
      ? items
          .filter(
            (item) =>
              typeof item?.path === "string" &&
              typeof item?.name === "string" &&
              typeof item?.at === "number",
          )
          .slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export function Dashboard({
  recent,
  recover,
  resume,
  notice,
  busy,
  create,
  open,
  openRecent,
  restore,
  continueEdit,
  settings,
  shortcuts,
  tool,
}: {
  recent: Recent[];
  recover?: string;
  resume?: string;
  notice?: string;
  busy?: string;
  create: () => void;
  open: () => void;
  openRecent: (path: string) => void;
  restore: () => void;
  continueEdit: () => void;
  settings: () => void;
  shortcuts: () => void;
  tool: (name: "Photo" | "Tracking" | "Motion") => void;
}) {
  return (
    <div className="home-screen">
      <header className="home-header">
        <span className="home-logo">
          <Clapperboard size={20} /> Cutlane
        </span>
        <div>
          {resume && (
            <button onClick={continueEdit}>
              Return to editor <ArrowRight size={14} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Keyboard shortcuts"
            onClick={shortcuts}
          >
            <Keyboard />
          </button>
          <button
            className="icon-button"
            aria-label="Settings"
            onClick={settings}
          >
            <Settings2 />
          </button>
        </div>
      </header>
      <div className="home-scroll">
        <main className="home-content">
          <div className="home-hero">
            <div className="home-film" aria-hidden="true" />
            <div className="home-hero-content">
              <h1>Start editing</h1>
              <div className="home-buttons">
                <button className="primary" onClick={create}>
                  <Plus size={17} /> New project
                </button>
                <button className="home-open" onClick={open}>
                  <FolderOpen size={17} /> Open project
                </button>
              </div>
            </div>
            <div className="home-trim" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </div>
          {recover && (
            <div className="recovery-card">
              <History size={19} />
              <div>
                <strong>Recover your draft</strong>
                <span>{recover}</span>
              </div>
              <button onClick={restore}>
                Restore draft <ArrowRight size={14} />
              </button>
            </div>
          )}
          {(busy || notice) && (
            <p className="home-notice" role="status">
              {busy || notice}
            </p>
          )}
          <section className="home-tools">
            <h2>More tools</h2>
            <div>
              <button onClick={() => tool("Photo")}>
                <span>
                  <Image />
                </span>
                <strong>Photo editor</strong>
                <ArrowRight size={15} />
              </button>
              <button onClick={() => tool("Tracking")}>
                <span>
                  <Crosshair />
                </span>
                <strong>Object tracking</strong>
                <ArrowRight size={15} />
              </button>
              <button onClick={() => tool("Motion")}>
                <span>
                  <Sparkles />
                </span>
                <strong>Motion graphics</strong>
                <ArrowRight size={15} />
              </button>
            </div>
          </section>
          <section className="home-recent">
            <h2>Recent projects</h2>
            {recent.length ? (
              <div>
                {recent.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => openRecent(item.path)}
                    title={item.path}
                  >
                    <span>
                      <Film size={19} />
                    </span>
                    <div>
                      <strong>{item.name}</strong>
                      <small>{new Date(item.at).toLocaleDateString()}</small>
                    </div>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            ) : (
              <p>Projects you open or save appear here.</p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
