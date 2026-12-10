import type { ExportFormat } from "./export-variants";
import { socialPlatformNames } from "./safe-zones";

export type SocialExportTarget = keyof typeof socialPlatformNames;
export const socialLoudnessTarget = -14;

type DeliveryCheck = {
  seconds: number;
  width: number;
  height: number;
  fps: number;
  format: ExportFormat;
  estimatedBytes?: number;
  maxSizeBytes?: number;
  loudness?: number | null;
  loudnessTarget?: number;
};

export const socialUploadSpecs = {
  shorts: { maxBytes: 256_000_000_000, guide: "https://support.google.com/youtube/answer/15424877" },
  reels: { maxBytes: 1_000_000_000, guide: "https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api" },
  tiktok: { maxBytes: 4_000_000_000, guide: "https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide" },
};

export function checkSocialExport(platform: SocialExportTarget, output: DeliveryCheck) {
  const { seconds, width, height, fps, format, estimatedBytes, maxSizeBytes, loudness, loudnessTarget } = output;
  const maxBytes = socialUploadSpecs[platform].maxBytes;
  const warnings: string[] = [];
  if (platform === "shorts") {
    if (seconds > 180) warnings.push("Trim to 3 minutes or less to qualify as a Short.");
    if (width > height) warnings.push("Shorts need a square or vertical frame.");
  } else {
    if (fps < 23 || fps > 60) warnings.push("Choose a frame rate from 23 to 60 fps for API uploads.");
    if (platform === "reels") {
      if (seconds < 3 || seconds > 900) warnings.push("The Reels publishing API accepts 3 seconds to 15 minutes.");
      if (width > 1920) warnings.push("The Reels publishing API accepts up to 1920 pixels wide.");
    } else {
      if (seconds > 600) warnings.push("The TikTok upload API accepts up to 10 minutes.");
      else if (seconds > 180) warnings.push("Check the TikTok account's duration limit for videos over 3 minutes.");
      if (Math.min(width, height) < 360 || Math.max(width, height) > 4096)
        warnings.push("The TikTok upload API accepts dimensions from 360 to 4096 pixels.");
    }
  }
  if (width > 0 && height > 0 && width * 16 !== height * 9 && !(platform === "shorts" && width === height))
    warnings.push("Use 1080 × 1920 for a standard vertical frame.");
  if (format !== "h264") warnings.push("MP4 (H.264) is the recommended preset format.");
  if ((estimatedBytes !== undefined && estimatedBytes > maxBytes) || (maxSizeBytes !== undefined && maxSizeBytes > maxBytes))
    warnings.push(`The export could exceed the ${maxBytes / 1_000_000_000} GB upload limit.`);
  if (loudness === null) warnings.push("The selected range has no measurable audio.");
  const level = loudnessTarget ?? loudness;
  if (level != null && Math.abs(level - socialLoudnessTarget) > 2)
    warnings.push(`${loudnessTarget === undefined ? "Mix measured at" : "Export target is"} ${level.toFixed(1)} LUFS. The Cutlane social preset targets −14 LUFS.`);
  return warnings;
}
