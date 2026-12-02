import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, type CloseRequestedEvent } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { Asset, EditRange, Job, Project } from "./model";
import type { ExportStart } from "./title-export";

export const desktop = isTauri();
export const mediaUrl = (path?: string) =>
  !path
    ? undefined
    : /^(blob:|https?:\/\/|\/demo\/)/.test(path)
      ? path
      : desktop
        ? convertFileSrc(path)
        : undefined;
export const localMedia = () => invoke<Asset[]>("import_media");
export const localMediaFolder = () => invoke<Asset[]>("import_media_folder");
export const missingMedia = (paths: string[]) => invoke<string[]>("missing_media", { paths });
export const collectProject = (project: Project) =>
  invoke<string | null>("collect_project", { project });
export const saveSubtitles = (name: string, format: "srt" | "vtt", text: string) =>
  invoke<string | null>("save_subtitles", { name, format, text });
export const relinkFolder = (requests: { asset: Asset; minimum: number }[]) =>
  invoke<Asset[]>("relink_folder", { requests });
export const saveProject = (project: Project, path: string | null) =>
  invoke<string | null>("save_project", { project, path });
export const openProject = (path?: string) =>
  invoke<{ project: Project; path: string } | null>("open_project", { path });
export const backupProject = (project: Project) =>
  invoke<void>("backup_project", { project });
export const recoverProject = () => invoke<Project | null>("recover_project");
export const startExport = (
  project: Project,
  quality: string,
  range?: EditRange,
) => invoke<ExportStart | null>("start_export", { project, quality, range });
export const cancelJob = (id: string) => invoke<void>("cancel_job", { id });
export const createProxy = (asset: Asset) =>
  invoke<Asset>("create_proxy", { asset });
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

export const startCaptions = (id: string, asset: Asset, start: number, seconds: number) =>
  invoke<void>("start_captions", { id, asset, start, seconds });
export const watchCaptions = (fn: (event: { id: string; captions: import("./plugin-schema").Caption[] }) => void) =>
  listen<Parameters<typeof fn>[0]>("cutlane-captions-ready", ({ payload }) => fn(payload));
