import { Plus, Workflow } from "lucide-react";
import { useState } from "react";

export const textPresets = [
  {
    id: "title",
    label: "Basic title",
    sample: "Title",
    color: "#ffffff",
    size: 7,
    y: 28,
  },
  {
    id: "caption",
    label: "Caption",
    sample: "Caption",
    color: "#ffffff",
    size: 4.5,
    y: 37,
  },
  {
    id: "pop",
    label: "Scale reveal",
    sample: "Title reveal",
    color: "#f3d7a6",
    size: 9,
    y: 0,
  },
  {
    id: "slide",
    label: "Lower third",
    sample: "Lower third",
    color: "#dbf3ed",
    size: 6,
    y: 34,
  },
  {
    id: "card",
    label: "Title card",
    sample: "Chapter 01",
    color: "#efd19b",
    size: 11,
    y: 0,
  },
] as const;
export type TextPreset = (typeof textPresets)[number]["id"];

export const transitionPresets = [
  { id: "dissolve", label: "Cross Dissolve" },
  { id: "wipe", label: "Wipe Right" },
  { id: "in", label: "Fade In" },
  { id: "out", label: "Fade Out" },
  { id: "both", label: "Fade In & Out" },
] as const;
export type TransitionPreset = (typeof transitionPresets)[number]["id"];

export function Presets({
  kind,
  query,
  pointer,
  choose,
}: {
  kind: "text" | "transition";
  query: string;
  pointer: (
    event: React.PointerEvent<HTMLButtonElement>,
    id: string,
    label: string,
  ) => void;
  choose: (id: string) => void;
}) {
  const [category, setCategory] = useState("All");
  const categories =
    kind === "text"
      ? ["All", "Titles", "Captions", "Motion"]
      : ["All", "Between clips", "Fades"];
  const cards = kind === "text" ? textPresets : transitionPresets;
  return (
    <div className="preset-browser">
      <nav
        className="preset-categories"
        aria-label={
          kind === "text" ? "Text categories" : "Transition categories"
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
                return card.id === "caption" || card.id === "slide";
              return (
                card.id === "title" || card.id === "card" || card.id === "pop"
              );
            }
            return (
              (card.id === "dissolve" || card.id === "wipe") ===
              (category === "Between clips")
            );
          })
          .map((card) => (
            <button
              className="preset-tile"
              key={card.id}
              title={card.label}
              aria-label={card.label}
              onPointerDown={(event) => pointer(event, card.id, card.label)}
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
                  <Workflow size={14} />
                </span>
              )}
              <span className="preset-name">
                {card.label}
                <Plus size={12} />
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}
