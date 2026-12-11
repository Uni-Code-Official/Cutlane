export const exportVariants = {
  landscape: { name: "Landscape 16:9", width: 1920, height: 1080 },
  portrait: { name: "Portrait 9:16", width: 1080, height: 1920 },
  square: { name: "Square 1:1", width: 1080, height: 1080 },
};

export type ExportVariant = keyof typeof exportVariants;

export const exportFormats = {
  h264: { label: "MP4 (H.264)", kind: "video" },
  hevc: { label: "MP4 (H.265 / HEVC)", kind: "video" },
  hevc10: { label: "MP4 (H.265, 10-bit)", kind: "video" },
  av1: { label: "MP4 (AV1, 10-bit)", kind: "video" },
  prores: { label: "MOV (ProRes 422 HQ, 10-bit)", kind: "video" },
  prores4444: { label: "MOV (ProRes 4444 + transparency)", kind: "video" },
  dnxhr: { label: "MOV (DNxHR HQX, 10-bit)", kind: "video" },
  frames: { label: "PNG image sequence", kind: "sequence" },
  webm: { label: "WebM (VP9)", kind: "video" },
  webmalpha: { label: "WebM (VP9 + transparency)", kind: "video" },
  gif: { label: "Animated GIF", kind: "animation" },
  webp: { label: "Animated WebP", kind: "animation" },
  apng: { label: "Animated PNG (APNG)", kind: "animation" },
  png: { label: "PNG at playhead", kind: "still" },
  jpg: { label: "JPEG at playhead", kind: "still" },
  mp3: { label: "MP3 audio", kind: "audio" },
  wav: { label: "WAV audio", kind: "audio" },
} as const;

export type ExportFormat = keyof typeof exportFormats;

export const exportResolutions = {
  hd: { label: "YouTube · 1920 × 1080", width: 1920, height: 1080 },
  uhd: { label: "YouTube 4K · 3840 × 2160", width: 3840, height: 2160 },
  vertical: { label: "Vertical · 1080 × 1920", width: 1080, height: 1920 },
  square: { label: "Square · 1080 × 1080", width: 1080, height: 1080 },
};

export type ExportResolution = keyof typeof exportResolutions | "project" | "half" | "custom";

export function resolveExportSize(
  size: ExportResolution, project: { width: number; height: number }, width: string, height: string,
) {
  if (size === "project") return { width: project.width, height: project.height };
  if (size === "custom") return { width: Number(width), height: Number(height) };
  if (size === "half") {
    const half = (dimension: number) => Math.max(240, Math.round(dimension / 4) * 2);
    return { width: half(project.width), height: half(project.height) };
  }
  return exportResolutions[size];
}

export function estimatedExportBytes(seconds: number, format: ExportFormat, quality: string, videoKbps?: number, surround = false) {
  if (format === "wav") return seconds * (surround ? 576000 : 192000);
  if (format === "mp3") return seconds * (quality === "high" ? 320 : quality === "fast" ? 128 : 192) * 125;
  if (videoKbps === undefined || !Number.isFinite(videoKbps)) return undefined;
  const audioKbps = format === "webm" || format === "webmalpha" ? 128 : 192;
  return seconds * (videoKbps + audioKbps * (surround ? 2 : 1)) * 125;
}

export function approximateVideoBitrate(format: ExportFormat, quality: string, pixels: number, fps: number) {
  if (!["h264", "hevc", "hevc10", "webm", "webmalpha", "av1"].includes(format) ||
      !Number.isFinite(pixels) || pixels < 1 || fps <= 0) return undefined;
  const base = quality === "high" ? 14000 : quality === "fast" ? 4000 : 8000;
  const efficiency = format === "h264" || format === "webmalpha" ? 1 : 0.65;
  return Math.round(base * efficiency * pixels / (1920 * 1080) * fps / 30);
}

export type DeliveryExtras = {
  review: { timecode: boolean; safeAreas: boolean; watermark: string };
  chapters: boolean;
  author: string;
  description: string;
  maxSizeBytes?: number;
  loudnessLufs?: number;
  frameConversion?: "standard" | "frameBlend" | "opticalFlow" | "inverseTelecine";
  surround?: boolean;
  keywords?: string;
  embeddedSubtitles?: boolean;
  broadcastCaptions?: boolean;
  broadcast708?: boolean;
  hdrPq?: boolean;
};

export type ExportProfile = {
  id: string;
  name: string;
  format: ExportFormat;
  size: ExportResolution;
  fps: string;
  quality: string;
  width: string;
  height: string;
  bitrate: string;
  maxSizeMb?: string;
};

export function fileSizeLimit(value: string) {
  if (!value.trim()) return undefined;
  const mb = Number(value);
  return Number.isFinite(mb) && mb >= 0.1 && mb <= 100_000 ? Math.round(mb * 1_000_000) : NaN;
}

const exportProfileKey = "cutlane.export-profiles";

export function parseExportProfile(input: unknown): ExportProfile {
  if (!input || typeof input !== "object") throw new Error("Choose a Cutlane export profile.");
  const item = input as Record<string, unknown>;
  const { name, format, size, fps, quality, width, height, bitrate, maxSizeMb } = item;
  const validDimension = (value: string) => /^\d{3,4}$/.test(value) && Number(value) >= 240 && Number(value) <= 3840 && Number(value) % 2 === 0;
  if (typeof name !== "string" || !name.trim() || name.length > 70 ||
      typeof format !== "string" || !Object.hasOwn(exportFormats, format) ||
      typeof size !== "string" || (!Object.hasOwn(exportResolutions, size) && !["project", "half", "custom"].includes(size)) ||
      typeof fps !== "string" || !["", "15", "24", "25", "30", "50", "60"].includes(fps) ||
      typeof quality !== "string" || !["fast", "balanced", "high"].includes(quality) ||
      typeof width !== "string" || typeof height !== "string" ||
      (size === "custom" && (!validDimension(width) || !validDimension(height))) ||
      typeof bitrate !== "string" || (bitrate !== "" && (!/^\d{3,6}$/.test(bitrate) || Number(bitrate) > 100000)) ||
      (maxSizeMb !== undefined && (typeof maxSizeMb !== "string" || Number.isNaN(fileSizeLimit(maxSizeMb)))))
    throw new Error("The export profile contains unsupported settings.");
  return { id: typeof item.id === "string" ? item.id.slice(0, 100) : crypto.randomUUID(), name: name.trim(),
    format: format as ExportFormat, size: size as ExportResolution, fps, quality, width, height, bitrate, maxSizeMb };
}

export function readExportProfiles(): ExportProfile[] {
  try {
    const items = JSON.parse(localStorage.getItem(exportProfileKey) ?? "[]");
    if (!Array.isArray(items)) return [];
    return items.flatMap((item) => {
      try { return [parseExportProfile(item)]; } catch { return []; }
    });
  } catch { return []; }
}

export function storeExportProfiles(profiles: ExportProfile[]) {
  localStorage.setItem(exportProfileKey, JSON.stringify(profiles));
}
