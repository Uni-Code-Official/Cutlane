import type { SavedDraftSummary } from "./desktop";
import type { Project } from "./model";
import type { HistoryState, SavedHistory } from "./project-history";
import { restoreHistory, saveHistory } from "./project-history";

type StoredBrowserDraft = {
  id: string;
  name: string;
  updatedAt: number;
  clipCount: number;
  assetCount: number;
  duration: number;
  project: Project;
  history?: SavedHistory;
};

const BROWSER_DRAFTS_KEY = "cutlane.drafts.v1";
const MAX_BROWSER_DRAFTS = 16;

function projectSummaryCounts(project: Project) {
  const sequenceClips = (project.sequences ?? []).reduce((sum, seq) => sum + seq.clips.length, 0);
  const clipCount = project.clips.length + sequenceClips;
  const assetCount = project.assets.length;
  const duration = project.clips.reduce((max, clip) => Math.max(max, clip.start + clip.length), 0);
  return { clipCount, assetCount, duration };
}

function isSubstantialDraft(project: Project, history?: SavedHistory) {
  const { clipCount, assetCount } = projectSummaryCounts(project);
  return clipCount > 0 || assetCount > 0 || Boolean(history && (history.past?.length || history.future?.length));
}

function readRawDrafts(): StoredBrowserDraft[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(BROWSER_DRAFTS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoredBrowserDraft =>
          Boolean(
            item &&
              typeof item === "object" &&
              typeof (item as StoredBrowserDraft).id === "string" &&
              typeof (item as StoredBrowserDraft).name === "string" &&
              typeof (item as StoredBrowserDraft).updatedAt === "number" &&
              (item as StoredBrowserDraft).project &&
              typeof (item as StoredBrowserDraft).project === "object",
          ),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function writeDraftsPreservingExisting(drafts: StoredBrowserDraft[], minKeepCount: number) {
  const ordered = [...drafts].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_BROWSER_DRAFTS);
  const start = ordered.length;
  const min = Math.min(start, Math.max(0, minKeepCount));
  for (let limit = start; limit >= min; limit -= 1) {
    try {
      localStorage.setItem(BROWSER_DRAFTS_KEY, JSON.stringify(ordered.slice(0, limit)));
      return;
    } catch {
      /* Retry with fewer older drafts while never wiping existing drafts below minKeepCount. */
    }
  }
  throw new Error("Browser storage is full. Previous saved drafts were kept intact, but this change could not be written.");
}

export function saveBrowserDraft(id: string, project: Project, history?: SavedHistory): SavedDraftSummary[] {
  if (!id || !isSubstantialDraft(project, history)) return listBrowserDrafts();
  const { clipCount, assetCount, duration } = projectSummaryCounts(project);
  const entry: StoredBrowserDraft = {
    id,
    name: project.name.trim() || "Untitled project",
    updatedAt: Date.now(),
    clipCount,
    assetCount,
    duration,
    project,
    history,
  };
  const next = [entry, ...readRawDrafts().filter((item) => item.id !== id)];
  writeDraftsPreservingExisting(next, 1);
  return listBrowserDrafts();
}

export function listBrowserDrafts(): SavedDraftSummary[] {
  return readRawDrafts().map((item) => ({
    id: item.id,
    name: item.name,
    updatedAt: item.updatedAt,
    clipCount: item.clipCount,
    assetCount: item.assetCount,
    duration: item.duration,
  }));
}

export function openBrowserDraft(id: string): HistoryState | null {
  const match = readRawDrafts().find((item) => item.id === id);
  if (!match) return null;
  return restoreHistory(match.project, match.history);
}

export function renameBrowserDraft(id: string, name: string): SavedDraftSummary[] {
  const clean = name.trim();
  if (!clean) return listBrowserDrafts();
  const existing = readRawDrafts();
  const next = existing.map((item) =>
    item.id === id ? { ...item, name: clean, project: { ...item.project, name: clean } } : item,
  );
  writeDraftsPreservingExisting(next, next.length);
  return listBrowserDrafts();
}

export function deleteBrowserDraft(id: string): SavedDraftSummary[] {
  const next = readRawDrafts().filter((item) => item.id !== id);
  writeDraftsPreservingExisting(next, next.length);
  return listBrowserDrafts();
}

export function saveBrowserDraftFromHistory(id: string, state: HistoryState): SavedDraftSummary[] {
  return saveBrowserDraft(id, state.current, saveHistory(state));
}

export function formatRelativeTime(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
