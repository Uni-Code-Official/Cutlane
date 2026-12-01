import {
  ArrowRight,
  Clapperboard,
  Crosshair,
  Film,
  FolderOpen,
  History,
  House,
  Image as ImageIcon,
  Keyboard,
  LayoutGrid,
  List,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

export type Recent = {
  name: string;
  path: string;
  at: number;
  cover?: string;
};
export type HomeTool = "Photo" | "Tracking" | "Motion" | "Color";
type Destination = "home" | "tools" | "projects";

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
              typeof item?.at === "number" &&
              Number.isFinite(item.at),
          )
          .slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export async function projectCover(
  source: string,
): Promise<string | undefined> {
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = source;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 150;
    const context = canvas.getContext("2d");
    if (!context) return;
    const scale = Math.max(
      canvas.width / image.naturalWidth,
      canvas.height / image.naturalHeight,
    );
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(
      image,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
    return canvas.toDataURL("image/webp", 0.78);
  } catch {
    return undefined;
  }
}

function ProjectTile({
  name,
  detail,
  cover,
  draft,
  open,
  title,
  disabled,
}: {
  name: string;
  detail: string;
  cover?: string;
  draft?: boolean;
  open: () => void;
  title?: string;
  disabled: boolean;
}) {
  const [failedCover, setFailedCover] = useState<string>();
  return (
    <button
      type="button"
      className={`home-project ${draft ? "home-project-draft" : ""}`}
      aria-label={draft ? `Restore draft ${name}` : `Open project ${name}`}
      onClick={open}
      disabled={disabled}
      title={title ?? name}
    >
      <span className="home-project-cover" aria-hidden="true">
        {draft ? <History size={26} /> : <Film size={26} />}
        {cover && failedCover !== cover && (
          <img
            src={cover}
            loading="lazy"
            alt=""
            onError={() => setFailedCover(cover)}
          />
        )}
        {draft && (
          <span className="home-draft-badge">
            <History size={12} /> Draft
          </span>
        )}
      </span>
      <span className="home-project-info">
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
    </button>
  );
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
  recover?: { name: string; cover?: string };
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
  tool: (name: HomeTool) => void;
}) {
  const [section, setSection] = useState<Destination>("home");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const scroll = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLElement>(null);
  const projects = useRef<HTMLElement>(null);
  const filter = query.trim().toLocaleLowerCase();
  const matches = (name: string) => name.toLocaleLowerCase().includes(filter);
  const draft = recover && matches(recover.name) ? recover : undefined;
  const filtered = recent.filter((item) => matches(item.name));

  function navigate(next: Destination) {
    setSection(next);
    if (next === "home") scroll.current?.scrollTo({ top: 0 });
    const target =
      next === "tools"
        ? tools.current
        : next === "projects"
          ? projects.current
          : null;
    if (target) {
      target.scrollIntoView({ block: "nearest" });
      target.focus({ preventScroll: true });
    }
  }

  const links: { id: Destination; label: string; icon: ReactNode }[] = [
    { id: "home", label: "Home", icon: <House size={17} /> },
    { id: "projects", label: "Projects", icon: <FolderOpen size={17} /> },
    { id: "tools", label: "Tools", icon: <LayoutGrid size={17} /> },
  ];

  return (
    <div className="home-screen">
      <aside className="home-rail" aria-label="Cutlane workspace">
        <button
          type="button"
          className="home-logo"
          onClick={() => navigate("home")}
          aria-label="Cutlane Home"
        >
          <span>
            <Clapperboard size={18} />
          </span>{" "}
          <strong>Cutlane</strong>
        </button>
        <nav aria-label="Workspace navigation">
          {links.map(({ id, label, icon }) => (
            <button
              type="button"
              key={id}
              className="home-nav-link"
              aria-current={id === section ? "location" : undefined}
              onClick={() => navigate(id)}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="home-nav-link home-settings-link"
          onClick={settings}
        >
          <Settings2 size={17} />
          <span>Settings</span>
        </button>
      </aside>
      <div className="home-pane">
        <header className="home-topbar">
          <div className="home-location">
            {links.find(({ id }) => id === section)?.label}
          </div>
          <div className="home-topbar-actions">
            {resume && (
              <button
                type="button"
                className="subtle"
                onClick={continueEdit}
                title={resume}
              >
                Return to editor <ArrowRight size={14} />
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
              onClick={shortcuts}
            >
              <Keyboard size={17} />
            </button>
          </div>
        </header>
        <div className="home-scroll" ref={scroll}>
          <div className="home-content">
            <section className="home-launch" aria-label="Project actions">
              <div className="home-create-stack">
                <button
                  type="button"
                  className="home-create"
                  onClick={create}
                  disabled={!!busy}
                >
                  <span className="home-create-label">
                    <Plus size={20} />
                    Create project
                  </span>
                  <span className="home-create-art" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </button>
                <div className="home-quick">
                  <button
                    type="button"
                    className="home-quick-card home-quick-open"
                    onClick={open}
                    disabled={!!busy}
                  >
                    <FolderOpen size={16} />
                    <span>Open project</span>
                    <span
                      className="home-quick-decoration"
                      aria-hidden="true"
                    >
                      <FolderOpen />
                    </span>
                  </button>
                  <button
                    type="button"
                    className="home-quick-card home-quick-photo"
                    onClick={() => tool("Photo")}
                    disabled={!!busy}
                  >
                    <ImageIcon size={16} />
                    <span>Photo editor</span>
                    <span
                      className="home-quick-decoration"
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    className="home-quick-card home-quick-motion"
                    onClick={() => tool("Motion")}
                    disabled={!!busy}
                  >
                    <Sparkles size={16} />
                    <span>Motion graphics</span>
                    <span
                      className="home-quick-decoration"
                      aria-hidden="true"
                    >
                      <Sparkles />
                    </span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="home-feature"
                onClick={() => tool("Tracking")}
                disabled={!!busy}
              >
                <span className="home-feature-image" aria-hidden="true">
                  <span className="home-reticle">
                    <Crosshair size={26} />
                  </span>
                </span>
                <span className="home-feature-footer">
                  <span>
                    <strong>Object tracking</strong>
                    <small>Follow a target in your footage</small>
                  </span>
                  <ArrowRight size={16} />
                </span>
              </button>
            </section>
            {(busy || notice) && (
              <p className="home-notice" role="status">
                {busy || notice}
              </p>
            )}
            <section
              className="home-tools"
              tabIndex={-1}
              ref={tools}
              aria-labelledby="home-tools-title"
            >
              <h2 id="home-tools-title">More tools</h2>
              <div className="home-tool-strip">
                <button
                  type="button"
                  onClick={() => tool("Photo")}
                  disabled={!!busy}
                >
                  <span>
                    <ImageIcon size={19} />
                  </span>
                  Photos
                </button>
                <button
                  type="button"
                  onClick={() => tool("Tracking")}
                  disabled={!!busy}
                >
                  <span>
                    <Crosshair size={19} />
                  </span>
                  Track object
                </button>
                <button
                  type="button"
                  onClick={() => tool("Motion")}
                  disabled={!!busy}
                >
                  <span>
                    <Sparkles size={19} />
                  </span>
                  Motion presets
                </button>
                <button
                  type="button"
                  onClick={() => tool("Color")}
                  disabled={!!busy}
                >
                  <span>
                    <SlidersHorizontal size={19} />
                  </span>
                  Color grading
                </button>
                <button type="button" onClick={shortcuts}>
                  <span>
                    <Keyboard size={19} />
                  </span>
                  Shortcuts
                </button>
                <button type="button" onClick={settings}>
                  <span>
                    <Settings2 size={19} />
                  </span>
                  Workspace settings
                </button>
              </div>
            </section>
            <section
              className="home-recent"
              ref={projects}
              tabIndex={-1}
              aria-labelledby="home-projects-title"
            >
              <div className="home-recent-heading">
                <h2 id="home-projects-title">Recent projects</h2>
                {(recover || recent.length > 0) && (
                  <div className="home-project-controls">
                    <label className="home-project-search">
                      <Search size={15} />
                      <input
                        type="search"
                        aria-label="Search recent projects"
                        placeholder="Search projects"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>
                    <div
                      className="home-layout-choice"
                      aria-label="Project view"
                      role="group"
                    >
                      <button
                        type="button"
                        aria-label="Grid view"
                        title="Grid view"
                        aria-pressed={layout === "grid"}
                        onClick={() => setLayout("grid")}
                      >
                        <LayoutGrid size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="List view"
                        title="List view"
                        aria-pressed={layout === "list"}
                        onClick={() => setLayout("list")}
                      >
                        <List size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {draft || filtered.length ? (
                <div className={`home-projects home-projects-${layout}`}>
                  {draft && (
                    <ProjectTile
                      name={draft.name}
                      detail="Recovery draft"
                      cover={draft.cover}
                      draft
                      open={restore}
                      disabled={!!busy}
                    />
                  )}
                  {filtered.map((item) => (
                    <ProjectTile
                      key={item.path}
                      name={item.name}
                      detail={new Date(item.at).toLocaleDateString()}
                      title={item.path}
                      cover={item.cover}
                      open={() => openRecent(item.path)}
                      disabled={!!busy}
                    />
                  ))}
                </div>
              ) : (
                <p className="home-project-empty">
                  {filter
                    ? "No matching projects."
                    : "Projects you open or save appear here."}
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
