import { localOnlyEnabled } from "./local-mode";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, type CloseRequestedEvent } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { Asset, EditRange, Job, Project, SourceCrop } from "./model";
import type { ProjectDocument, SavedHistory } from "./project-history";
import type { ExportStart } from "./title-export";
import type { DeliveryExtras, ExportFormat, ExportVariant } from "./export-variants";
import type { ProjectVersion } from "./project-versions";
import type { LoudnessReport } from "./audio-mix";
import type { AudioEdge, AudioEdgeTarget } from "./batch-silence";

export const desktop = isTauri();
export const setInterfaceZoom = (factor: number) => getCurrentWebview().setZoom(factor);
export const mediaUrl = (path?: string) =>
  !path
    ? undefined
    : /^https?:\/\//.test(path)
      ? localOnlyEnabled() ? undefined : path
      : /^(blob:|\/demo\/)/.test(path)
      ? path
      : desktop
        ? convertFileSrc(path)
        : undefined;
export const localMedia = () => invoke<Asset[]>("import_media");
export const localMediaFolder = () => invoke<Asset[]>("import_media_folder");
export const copyVerifiedMedia = () => invoke<Asset[]>("copy_verified_media");
export const persistLocalOnly = (enabled: boolean) => invoke<void>("set_local_only", { enabled });
export const cacheSize = () => invoke<number>("cache_size");
export const missingMedia = (paths: string[]) => invoke<string[]>("missing_media", { paths });
export const collectProject = (project: Project, history?: SavedHistory) =>
  invoke<string | null>("collect_project", { project, history });
export const freezeSourceFrame = (asset: Asset, time: number) =>
  invoke<Asset>("freeze_source_frame", { asset, time });
export const saveRecording = async (recording: Blob, kind: NonNullable<Asset["recordingKind"]>) =>
  invoke<Asset>("save_recording", await recording.arrayBuffer(), {
    headers: { "x-cutlane-capture": kind, "x-cutlane-container": recording.type.includes("mp4") ? "mp4" : "webm" },
  });

export const saveStockAudio = (bytes: ArrayBuffer, name: string, key: string) =>
  invoke<Asset>("save_stock_audio", bytes, { headers: { "x-cutlane-stock-key": key, "x-cutlane-stock-name": name } });

export const saveSubtitles = (name: string, format: "srt" | "vtt", text: string) =>
  invoke<string | null>("save_subtitles", { name, format, text });
export const relinkFolder = (requests: { asset: Asset; minimum: number }[]) =>
  invoke<Asset[]>("relink_folder", { requests });
export const saveProject = (project: Project, path: string | null, history?: SavedHistory) =>
  invoke<string | null>("save_project", { project, path, history });
export const openProject = (path?: string) =>
  invoke<(ProjectDocument & { path: string }) | null>("open_project", { path });
export const listProjectVersions = (path: string) =>
  invoke<ProjectVersion[]>("list_project_versions", { path });
export const createProjectVersion = (path: string, label: string, project: Project, history?: SavedHistory) =>
  invoke<ProjectVersion>("create_project_version", { path, label, project, history });
export const openProjectVersion = (path: string, id: string) =>
  invoke<ProjectDocument>("open_project_version", { path, id });
export const backupProject = (project: Project, history?: SavedHistory) =>
  invoke<void>("backup_project", { project, history });
export const recoverProject = () => invoke<ProjectDocument | null>("recover_project");
export const startExport = (
  project: Project,
  quality: string,
  range?: EditRange,
  format?: ExportFormat,
  bitrate?: number,
  extras?: DeliveryExtras,
  reservation?: string,
) => invoke<ExportStart | null>("start_export", { project, quality, range, format, bitrate, extras, reservation });
export const reserveExportDestination = (name: string, format: ExportFormat) =>
  invoke<{ id: string; name: string } | null>("reserve_export_destination", { name, format });
export const releaseExportDestination = (id: string) => invoke<void>("release_export_destination", { id });
export const startBatchExport = (id: string, project: Project, quality: string,
  variants: ExportVariant[], half: boolean, range?: EditRange, format?: ExportFormat, bitrate?: number, extras?: DeliveryExtras) =>
  invoke<boolean>("start_batch_export", { id, project, quality, variants, half, range, format, bitrate, extras });
export const startStemExport = (id: string, project: Project, byRole: boolean, range?: EditRange) =>
  invoke<boolean>("start_stem_export", { id, project, byRole, range });
export const watchBatchFrames = (fn: (event: { batch: string; frames: ExportStart; width: number; height: number }) => void) =>
  listen<Parameters<typeof fn>[0]>("cutlane-export-frames", ({ payload }) => fn(payload));

export const openExportOutput = (id: string, folder: boolean) =>
  invoke<void>("open_export_output", { id, folder });

export const cancelJob = (id: string) => invoke<void>("cancel_job", { id });
export const createOptimizedMedia = (asset: Asset) =>
  invoke<Asset>("create_optimized_media", { asset });
export const createProxy = (asset: Asset) =>
  invoke<Asset>("create_proxy", { asset });
export type AudioSyncSource = { path: string; start: number; duration: number };
export type AudioAlignment = { offset: number; correlation: number; overlap: number };
export const alignAudio = (reference: AudioSyncSource, take: AudioSyncSource) =>
  invoke<AudioAlignment>("align_audio", { reference, take });
export const watchJobs = (fn: (job: Job) => void) =>
  listen<Job>("cutlane-job", ({ payload }) => fn(payload));

export const importPaths = (paths: string[]) =>
  invoke<Asset[]>("import_paths", { paths });
export const relinkAsset = (asset: Asset, minimum: number) =>
  invoke<Asset | null>("relink_asset", { asset, minimum });
export const watchFileDrops = (fn: (paths: string[]) => void) =>
  getCurrentWebview().onDragDropEvent(({ payload }) => {
    if (payload.type === "drop") fn(payload.paths);
  });
export const watchImportErrors = (fn: (errors: string[]) => void) =>
  listen<string[]>("cutlane-import-errors", ({ payload }) => fn(payload));


export const watchCloseRequest = (fn: (event: CloseRequestedEvent) => void) =>
  getCurrentWindow().onCloseRequested(fn);
export const savePhoto = (png: ArrayBuffer, name: string) =>
  invoke<string | null>("save_photo", png, {
    headers: { "x-cutlane-photo": name.replace(/[^a-z0-9 -]/gi, "-").slice(0, 70) },
  });

export const startCutout = (id: string, asset: Asset) =>
  invoke<void>("start_cutout", { id, asset });
export const watchCutouts = (fn: (asset: Asset) => void) =>
  listen<Asset>("cutlane-cutout-ready", ({ payload }) => fn(payload));

export type SpeechIndexItem = { id: string; asset: string; cues: import("./model").CaptionWord[]; words: import("./model").CaptionWord[] };
export const startSpeechIndex = (id: string, assets: Asset[]) => invoke<void>("start_speech_index", { id, assets });
export const watchSpeechIndex = (fn: (item: SpeechIndexItem) => void) =>
  listen<SpeechIndexItem>("cutlane-speech-index", ({ payload }) => fn(payload));

export const startCaptions = (id: string, asset: Asset, start: number, seconds: number, transcript = false) =>
  invoke<void>("start_captions", { id, asset, start, seconds, transcript });
export const watchCaptions = (fn: (event: { id: string; captions: import("./plugin-schema").Caption[] }) => void) =>
  listen<Parameters<typeof fn>[0]>("cutlane-captions-ready", ({ payload }) => fn(payload));

export const startPauseScan = (id: string, asset: Asset, start: number, seconds: number, threshold: number, minimum: number) =>
  invoke<void>("start_pause_scan", { id, asset, start, seconds, threshold, minimum });
export const watchPauses = (fn: (event: { id: string; pauses: EditRange[] }) => void) =>
  listen<Parameters<typeof fn>[0]>("cutlane-pauses-ready", ({ payload }) => fn(payload));

export const startVisualScan = (id: string, asset: Asset, start: number, seconds: number, threshold: number, mode: "shots" | "borders") =>
  invoke<void>("start_visual_scan", { id, asset, start, seconds, threshold, mode });
export const watchVisualScans = (fn: (event: { id: string; cuts: number[] | null; crop: SourceCrop | null }) => void) =>
  listen<Parameters<typeof fn>[0]>("cutlane-visual-scan-ready", ({ payload }) => fn(payload));

export const measureMixLoudness = (project: Project, range?: EditRange) =>
  invoke<LoudnessReport>("measure_mix_loudness", { project, range });

export const scanAudioEdges = (id: string, assets: Asset[], targets: AudioEdgeTarget[], threshold: number, minimum: number) =>
  invoke<AudioEdge[]>("scan_audio_edges", { id, assets, targets, threshold, minimum });
