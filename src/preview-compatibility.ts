import type { Asset } from "./model";

export function mayNeedPreviewCopy(asset: Asset) {
  const name = asset.path.split(/[\\/]/).at(-1) ?? "";
  if (asset.kind === "audio") return /\.(?:aac|aiff?|caf|wma|flac)$/i.test(name);
  if (asset.kind !== "video") return false;
  if (!asset.alphaVideo && !asset.inputColor?.cameraLog && asset.inputColor?.signal && asset.inputColor.signal !== "rec709") return true;
  if (/\.(?:avi|mkv|mxf|mts|m2ts|wmv|mpg|mpeg|ts)$/i.test(name)) return true;
  return !!asset.videoCodec && !["h264", "vp8", "vp9", "av1", "hevc"].includes(asset.videoCodec);
}

export function compatibilityPreview(asset: Asset, requested: boolean) {
  return (requested || mayNeedPreviewCopy(asset) || asset.videoCodec === "gif" ||
    (asset.alphaVideo && asset.videoCodec === "prores")) ? asset.proxy ?? asset.optimized : undefined;
}
