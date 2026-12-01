import { Download, LoaderCircle, Play, Plus, Workflow } from "lucide-react";
import { useState } from "react";

export const textPresets = [
  {
    id: "title",
    label: "Basic title",
    sample: "Title",
    color: "#ffffff",
  },
  {
    id: "caption",
    label: "Caption",
    sample: "Caption",
    color: "#ffffff",
  },
  {
    id: "pop",
    label: "Scale reveal",
    sample: "Title reveal",
    color: "#f3d7a6",
  },
  {
    id: "slide",
    label: "Lower third",
    sample: "Lower third",
    color: "#dbf3ed",
  },
  {
    id: "card",
    label: "Title card",
    sample: "Chapter 01",
    color: "#efd19b",
  },
  { id: "credit", label: "Credit", sample: "Directed by", color: "#ffd9a0" },
  { id: "quote", label: "Quote", sample: "“A quote”", color: "#defff2" },
] as const;
export type TextPreset = (typeof textPresets)[number]["id"];

export const transitionPresets = [
  { id: "dissolve", label: "Cross Dissolve", category: "Blend" },
  { id: "wipe", label: "Wipe Right", category: "Wipes" },
  { id: "wipe-left", label: "Wipe Left", category: "Wipes" },
  { id: "wipe-down", label: "Wipe Down", category: "Wipes" },
  { id: "wipe-up", label: "Wipe Up", category: "Wipes" },
] as const;

export const animationPresets = [
  { id: "in", label: "Fade In", category: "In" },
  { id: "out", label: "Fade Out", category: "Out" },
  { id: "both", label: "Fade In & Out", category: "Combo" },
  { id: "zoom-in", label: "Zoom Reveal", category: "In" },
  { id: "zoom-out", label: "Zoom Exit", category: "Out" },
  { id: "zoom-both", label: "Zoom In & Out", category: "Combo" },
] as const;

export type AnimationPreset = (typeof animationPresets)[number]["id"];
export type TransitionPreset = (typeof transitionPresets)[number]["id"] | AnimationPreset;
export function isCutPreset(id: string): id is (typeof transitionPresets)[number]["id"] {
  return transitionPresets.some((preset) => preset.id === id);
}

export function Presets({
  kind,
  query,
  pointer,
  choose,
  state,
  targeted,
}: {
  kind: "text" | "transition" | "animation";
  query: string;
  pointer: (
    event: React.PointerEvent<HTMLButtonElement>,
    id: string,
    label: string,
  ) => void;
  choose: (id: string) => void;
  state: (id: string) => "ready" | "loading" | "download";
  targeted: boolean;
}) {
  const [category, setCategory] = useState("All");
  const categories =
    kind === "text"
      ? ["All", "Titles", "Captions", "Motion"]
      : kind === "animation" ? ["All", "In", "Out", "Combo"] : ["All", "Blend", "Wipes"];
  const cards = kind === "text" ? textPresets : kind === "animation" ? animationPresets : transitionPresets;
  return (
    <div className="preset-browser">
      <nav
        className="preset-categories"
        aria-label={
          kind === "text" ? "Text categories" : kind === "animation" ? "Animation categories" : "Transition categories"
        }
      >
        {categories.map((label) => (
          <button
            key={label}
            aria-pressed={category === label}
            onClick={() => setCategory(label)}
          >
            {label}
          </button>
        ))}
      </nav>
      {kind !== "text" && (
        <p className="preset-hint">
          {kind === "transition"
            ? targeted ? "Choose a preset for the selected cut." : "Drag a downloaded transition onto the + between two clips."
            : "Download a preset, then click or drag it onto a clip."}
        </p>
      )}
      <div className="preset-grid">
        {cards
          .filter((card) =>
            card.label.toLowerCase().includes(query.trim().toLowerCase()),
          )
          .filter((card) => {
            if (category === "All") return true;
            if (kind === "text") {
              if (category === "Motion")
                return card.id === "pop" || card.id === "slide";
              if (category === "Captions")
                return card.id === "caption" || card.id === "slide" || card.id === "credit";
              return (
                card.id === "title" || card.id === "card" || card.id === "pop" || card.id === "quote"
              );
            }
            return "category" in card && card.category === category;
          })
          .map((card) => {
            const status = state(card.id);
            return (
              <button
                className="preset-tile"
                key={card.id}
                title={status === "ready" ? card.label : `Download ${card.label}`}
                aria-label={status === "ready" ? card.label : `Download ${card.label}`}
                disabled={status === "loading"}
                onPointerDown={(event) => {
                  if (status === "ready") pointer(event, card.id, card.label);
                }}
                onClick={() => choose(card.id)}
              >
                {"sample" in card ? (
                  <span
                    className={`preset-preview text-preview ${card.id}`}
                    style={{ color: card.color }}
                  >
                    {card.sample}
                  </span>
                ) : (
                  <span
                    className={`preset-preview transition-preview ${card.id}`}
                  >
                    <i />
                    <i />
                    {kind === "animation" ? <Play size={13} /> : <Workflow size={14} />}
                  </span>
                )}
                <span className="preset-name">
                  {card.label}
                  {status === "loading" ? <LoaderCircle className="spin preset-download" size={12} /> :
                    status === "ready" ? <Plus size={12} /> : <Download className="preset-download" size={12} />}
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
