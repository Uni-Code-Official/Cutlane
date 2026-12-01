import type { CSSProperties } from "react";
import type { Key } from "./model";

export const textStyles = [
  "stroke", "shadow", "sticker", "neon", "extrude", "rgb", "raised", "inset", "glow",
] as const;
export const textReveals = ["characters", "words", "lines", "erase"] as const;

export type TextVisual = {
  style?: (typeof textStyles)[number];
  layout?: "headline";
  align?: "left";
  font?: "mono" | "sans";
  plate?: string;
  boxColor?: string;
  reveal?: (typeof textReveals)[number];
  revealTime?: number;
  scrollPeriod?: number;
  count?: "timestamp" | "countdown" | "counter";
};

export function textParts(content: string, reveal: TextVisual["reveal"]) {
  if (reveal === "lines") return content.match(/[^\n]+(?:\n|$)|\n/g) ?? [];
  if (reveal === "words") return content.match(/\S+\s*|\s+/g) ?? [];
  return Array.from(content);
}

export function revealText(content: string, settings: TextVisual, time: number) {
  if (settings.count === "timestamp") {
    const elapsed = Math.max(0, Math.floor(time));
    return [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60]
      .map((value) => String(value).padStart(2, "0")).join(":");
  }
  if (settings.count && /^\d{1,6}$/.test(content.trim())) {
    const target = Number(content.trim());
    const value = settings.count === "countdown"
      ? Math.max(0, target - Math.floor(Math.max(0, time)))
      : Math.floor(target * Math.min(1, Math.max(0, time / 1.2)));
    return String(value).padStart(settings.count === "counter" ? content.trim().length : 1, "0");
  }
  if (!settings.reveal) return content;
  const units = textParts(content, settings.reveal);
  const group = Math.ceil(units.length / 80);
  if (!group) return content;
  const steps = Math.ceil(units.length / group);
  const progress = Math.min(1, Math.max(0, time / (settings.revealTime ?? 1)));
  const step = Math.floor(progress * steps);
  const end = settings.reveal === "erase" ? units.length - step * group : step * group;
  return units.slice(0, Math.max(0, end)).join("");
}

export function validTextVisual(value: unknown): value is TextVisual {
  if (!value || typeof value !== "object") return false;
  const variant = value as TextVisual;
  const color = (input?: string) => input === undefined || /^#[0-9a-f]{6}$/i.test(input);
  return (variant.style === undefined || textStyles.includes(variant.style))
    && (variant.layout === undefined || variant.layout === "headline")
    && (variant.align === undefined || variant.align === "left")
    && (variant.font === undefined || variant.font === "mono" || variant.font === "sans")
    && color(variant.plate) && color(variant.boxColor)
    && (variant.reveal === undefined || textReveals.includes(variant.reveal))
    && (variant.count === undefined || ["timestamp", "countdown", "counter"].includes(variant.count))
    && (variant.scrollPeriod === undefined || (Number.isFinite(variant.scrollPeriod) && variant.scrollPeriod >= 1 && variant.scrollPeriod <= 30))
    && (variant.revealTime === undefined || (Number.isFinite(variant.revealTime) && variant.revealTime >= .1 && variant.revealTime <= 8));
}

const limits = { x: [-150, 150], y: [-150, 150], scale: [5, 400], rotation: [-720, 720], opacity: [0, 100] } as const;
export function validTextKeys(keys: unknown, duration: number): keys is Key[] {
  return Array.isArray(keys) && keys.length <= 24 && keys.every((key, i) =>
    !!key && Number.isFinite(key.at)
    && key.at >= 0 && key.at <= duration && (i === 0 || keys[i - 1].at < key.at)
    && Object.entries(limits).every(([name, [min, max]]) =>
      key[name] === undefined || (Number.isFinite(key[name]) && min <= key[name] && key[name] <= max),
    ),
  );
}

export function titleStyle(style: TextVisual["style"], color: string): CSSProperties {
  switch (style) {
    case "stroke": return { color: "transparent", WebkitTextStroke: `0.045em ${color}` };
    case "sticker": return { WebkitTextStroke: "0.051em #fff", paintOrder: "stroke fill", textShadow: ".06em .08em #231c24" };
    case "shadow": return { textShadow: ".04em .07em .035em #000d" };
    case "neon": return { textShadow: `0 0 .08em ${color},0 0 .28em ${color}` };
    case "glow": return { WebkitTextStroke: `0.025em ${color}`, textShadow: `0 0 .24em ${color}` };
    case "extrude": return { textShadow: Array.from({ length: 8 }, (_, i) => `${(i + 1) / 48}em ${(i + 1) / 48}em #352831`).join(",") };
    case "rgb": return { textShadow: "-.045em .015em #ff3355,.045em -.015em #16ecec" };
    case "raised": return { textShadow: "-.023em -.023em #fff,.027em .031em #20252c" };
    case "inset": return { textShadow: "-.023em -.023em #20252c,.027em .031em #fff" };
    default: return {};
  }
}
