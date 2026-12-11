import { Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from "react";
import type { Asset, EditRange, Track } from "./model";
import type { SourceEdit } from "./source-viewer";

const sampleWaveform = (peaks: number[] | undefined, count: number): number[] => {
  if (peaks && peaks.length > 0) {
    const out: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const start = Math.floor((i / count) * peaks.length);
      const end = Math.max(start + 1, Math.floor(((i + 1) / count) * peaks.length));
      let peak = 0;
      for (let j = start; j < end; j += 1) {
        peak = Math.max(peak, Math.abs(peaks[j] ?? 0));
      }
      out.push(Math.max(0.08, Math.min(1, peak)));
    }
    return out;
  }
  return Array.from({ length: count }, (_, i) => {
    const wave = Math.abs(Math.sin(i * 0.45 + 0.6) * 0.5 + Math.cos(i * 0.19) * 0.35);
    return Math.max(0.14, Math.min(0.92, wave));
  });
};

const formatAudioTime = (seconds: number) => {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

type AudioHubListener = () => void;

class SharedAudioPreviewController {
  private audio: HTMLAudioElement | null = null;
  private activeId: string | null = null;
  private currentTime = 0;
  private duration = 0;
  private playing = false;
  private rangeEnd: number | undefined;
  private pendingSeek: number | null = null;
  private listeners = new Set<AudioHubListener>();

  subscribe(listener: AudioHubListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  state(assetId: string) {
    if (this.activeId !== assetId) {
      return { active: false, playing: false, currentTime: 0, duration: 0 };
    }
    return {
      active: true,
      playing: this.playing,
      currentTime: this.currentTime,
      duration: this.duration,
    };
  }

  pause() {
    this.audio?.pause();
    this.playing = false;
    this.emit();
  }

  seek(assetId: string, url: string | undefined, at: number, autoplay = false, stopAt?: number) {
    if (!url) return;
    const clamped = Math.max(0, at);
    if (this.activeId !== assetId || !this.audio || this.audio.src !== url) {
      this.load(assetId, url, clamped, autoplay, stopAt);
      return;
    }
    this.rangeEnd = stopAt;
    if (this.audio.readyState >= 1) {
      this.pendingSeek = null;
      this.audio.currentTime = clamped;
    } else {
      this.pendingSeek = clamped;
    }
    this.currentTime = clamped;
    if (autoplay) {
      void this.audio.play().catch(() => {
        this.playing = false;
        this.emit();
      });
      this.playing = true;
    }
    this.emit();
  }

  toggle(assetId: string, url: string | undefined, startAt = 0, stopAt?: number) {
    if (!url) return;
    if (this.activeId === assetId && this.audio) {
      this.rangeEnd = stopAt;
      if (this.playing) {
        this.pause();
      } else {
        if (
          this.pendingSeek === null &&
          this.audio.readyState >= 1 &&
          stopAt !== undefined &&
          (this.audio.currentTime >= stopAt - 0.04 || this.audio.currentTime < startAt)
        ) {
          this.audio.currentTime = Math.max(0, startAt);
          this.currentTime = this.audio.currentTime;
        }
        void this.audio.play().catch(() => {
          this.playing = false;
          this.emit();
        });
        this.playing = true;
        this.emit();
      }
      return;
    }
    this.load(assetId, url, startAt, true, stopAt);
  }

  private load(assetId: string, url: string, startAt: number, autoplay: boolean, stopAt?: number) {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
    }
    const element = new Audio(url);
    element.preload = "metadata";
    this.audio = element;
    this.activeId = assetId;
    this.pendingSeek = Math.max(0, startAt);
    this.currentTime = this.pendingSeek;
    this.duration = 0;
    this.playing = autoplay;
    this.rangeEnd = stopAt;

    element.addEventListener("loadedmetadata", () => {
      if (this.audio !== element) return;
      this.duration = Number.isFinite(element.duration) ? element.duration : 0;
      const target = this.pendingSeek;
      this.pendingSeek = null;
      if (target !== null && target > 0 && Number.isFinite(element.duration) && element.duration > 0) {
        element.currentTime = Math.min(target, element.duration);
        this.currentTime = element.currentTime;
      }
      this.emit();
    });
    element.addEventListener("timeupdate", () => {
      if (this.audio !== element) return;
      if (this.pendingSeek !== null || element.readyState < 1) return;
      this.currentTime = element.currentTime;
      if (this.rangeEnd !== undefined && this.currentTime >= this.rangeEnd) {
        element.pause();
        element.currentTime = this.rangeEnd;
        this.playing = false;
      }
      this.emit();
    });
    element.addEventListener("ended", () => {
      if (this.audio !== element) return;
      this.playing = false;
      this.currentTime = 0;
      this.emit();
    });
    element.addEventListener("pause", () => {
      if (this.audio !== element) return;
      this.playing = false;
      this.emit();
    });
    element.addEventListener("play", () => {
      if (this.audio !== element) return;
      this.playing = true;
      this.emit();
    });

    if (autoplay) {
      void element.play().catch(() => {
        if (this.audio !== element) return;
        this.playing = false;
        this.emit();
      });
    }
    this.emit();
  }
}

export const audioPreviewHub = new SharedAudioPreviewController();

function useAudioPreviewState(assetId: string) {
  const [state, setState] = useState(() => audioPreviewHub.state(assetId));
  useEffect(() => {
    setState(audioPreviewHub.state(assetId));
    return audioPreviewHub.subscribe(() => setState(audioPreviewHub.state(assetId)));
  }, [assetId]);
  return state;
}

export function AudioCardWavePreview({
  asset,
  url,
  pauseProgram,
}: {
  asset: Asset;
  url?: string;
  pauseProgram: () => void;
}) {
  const bars = useMemo(() => sampleWaveform(asset.peaks, 40), [asset.peaks]);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const state = useAudioPreviewState(asset.id);
  const totalDuration = asset.duration > 0 ? asset.duration : state.duration;
  const playRatio = totalDuration > 0 && state.active ? Math.min(1, state.currentTime / totalDuration) : 0;

  return (
    <div
      className={`audio-wave-preview${state.playing ? " is-playing" : ""}`}
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (rect.width <= 0) return;
        setHoverRatio(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
      }}
      onMouseLeave={() => setHoverRatio(null)}
    >
      <div className="audio-wave-bars" aria-hidden="true">
        {bars.map((amplitude, index) => {
          const barRatio = (index + 0.5) / bars.length;
          const played = state.active && barRatio <= playRatio;
          const hovered = hoverRatio !== null && Math.abs(barRatio - hoverRatio) < 0.04;
          return (
            <i
              key={index}
              className={`${played ? "is-played" : ""} ${hovered ? "is-hovered" : ""}`.trim()}
              style={{ height: `${Math.round(amplitude * 100)}%` }}
            />
          );
        })}
      </div>
      {state.active && (
        <span className="audio-wave-playhead" style={{ left: `${playRatio * 100}%` }} aria-hidden="true" />
      )}
      {hoverRatio !== null && (
        <>
          <span className="audio-wave-scrub" style={{ left: `${hoverRatio * 100}%` }} aria-hidden="true" />
          <span className="audio-wave-time">{formatAudioTime(hoverRatio * totalDuration)}</span>
        </>
      )}
      {url && (
        <span className="audio-wave-action-badge" aria-hidden="true">
          {state.playing ? formatAudioTime(state.currentTime) : null}
        </span>
      )}
      {url && (
        <span
          role="button"
          tabIndex={-1}
          aria-label={state.playing ? `Pause ${asset.name}` : `Play ${asset.name}`}
          title={state.playing ? "Pause audio" : "Play audio"}
          className={`audio-wave-toggle${state.playing ? " is-playing" : ""}`}
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            pauseProgram();
            if (!state.playing && hoverRatio !== null && totalDuration > 0 && (!state.active || state.currentTime === 0)) {
              audioPreviewHub.seek(asset.id, url, hoverRatio * totalDuration, true);
            } else {
              audioPreviewHub.toggle(asset.id, url, 0);
            }
          }}
          onDoubleClick={(event) => {
            event.stopPropagation();
          }}
        >
          {state.playing ? <Pause size={12} /> : <Play size={12} />}
        </span>
      )}
    </div>
  );
}

export function AudioSourceDock({
  assets,
  activeId,
  jump,
  tracks = [],
  editRef,
  activeTarget = false,
  onActivate,
  urlFor,
  select,
  closeAsset,
  closeAll,
  addToTimeline,
  edit,
  pauseProgram,
}: {
  assets: Asset[];
  activeId?: string;
  jump?: { id: string; time: number };
  tracks?: Track[];
  editRef?: RefObject<SourceEdit | null>;
  activeTarget?: boolean;
  onActivate?: () => void;
  urlFor: (asset: Asset) => string | undefined;
  select: (id: string) => void;
  closeAsset: (id: string) => void;
  closeAll: () => void;
  addToTimeline: (asset: Asset, range?: EditRange) => void;
  edit?: (asset: Asset, track: Track, mode: "insert" | "overwrite", range?: EditRange) => void;
  pauseProgram: () => void;
}) {
  const active = assets.find((asset) => asset.id === activeId) ?? assets[assets.length - 1];
  const [ranges, setRanges] = useState<Record<string, { start?: number; end?: number }>>({});
  const [trackId, setTrackId] = useState<string>("");
  const state = useAudioPreviewState(active?.id ?? "");
  const scrubbing = useRef(false);

  useEffect(() => {
    if (!jump || !active || jump.id !== active.id) return;
    const url = urlFor(active);
    if (url) audioPreviewHub.seek(active.id, url, jump.time, false);
  }, [jump, active?.id]);

  const bars = useMemo(() => sampleWaveform(active?.peaks, 84), [active?.id, active?.peaks]);
  const targetTrack = tracks.find((track) => track.id === trackId) ?? tracks[0];
  const duration = Math.max(0.05, active?.duration || state.duration || 1);
  const mark = active ? ranges[active.id] ?? {} : {};
  const inTime = mark.start ?? 0;
  const outTime = mark.end ?? duration;
  const hasRange = mark.start !== undefined || mark.end !== undefined;
  const invalidCustomRange = hasRange && outTime - inTime < 0.05;
  const selectedRange =
    hasRange && !invalidCustomRange ? { start: inTime, end: outTime } : undefined;

  useImperativeHandle(
    editRef,
    () => (mode) => {
      if (!active || !targetTrack || !edit || invalidCustomRange) return false;
      edit(active, targetTrack, mode, selectedRange);
      return true;
    },
    [active, targetTrack, edit, invalidCustomRange, selectedRange],
  );

  if (!active) return null;

  const url = urlFor(active);
  const currentTime = state.active ? state.currentTime : 0;
  const playRatio = Math.max(0, Math.min(1, currentTime / duration));

  const seekFromClientX = (element: HTMLDivElement, clientX: number, autoplay = false) => {
    if (!url) return;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const at = ratio * duration;
    pauseProgram();
    audioPreviewHub.seek(active.id, url, at, autoplay, mark.end);
  };

  return (
    <section
      className={`audio-source-dock${activeTarget ? " is-targeted" : ""}`}
      aria-label="Audio media previewer"
      onPointerDownCapture={() => onActivate?.()}
      onFocusCapture={() => onActivate?.()}
    >
      <div className="audio-dock-tabs">
        <div className="audio-dock-tab-list">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className={`audio-dock-tab${asset.id === active.id ? " is-active" : ""}`}
            >
              <button type="button" onClick={() => select(asset.id)} title={asset.name}>
                {asset.name}
              </button>
              <button
                type="button"
                className="audio-dock-tab-close"
                aria-label={`Close preview for ${asset.name}`}
                onClick={() => closeAsset(asset.id)}
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="pane-chrome-btn" title="Close audio previewer" onClick={closeAll}>
          <X size={12} />
        </button>
      </div>

      <div
        className="audio-dock-waveform"
        role="slider"
        aria-label={`Waveform scrub for ${active.name}`}
        aria-valuemin={0}
        aria-valuemax={Number(duration.toFixed(2))}
        aria-valuenow={Number(currentTime.toFixed(2))}
        tabIndex={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          scrubbing.current = true;
          seekFromClientX(event.currentTarget, event.clientX, false);
        }}
        onPointerMove={(event) => {
          if (!scrubbing.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          seekFromClientX(event.currentTarget, event.clientX, false);
        }}
        onPointerUp={() => {
          scrubbing.current = false;
        }}
        onPointerCancel={() => {
          scrubbing.current = false;
        }}
      >
        {hasRange && outTime > inTime && (
          <div
            className="audio-dock-range"
            style={{
              left: `${(inTime / duration) * 100}%`,
              width: `${((outTime - inTime) / duration) * 100}%`,
            }}
          />
        )}
        <div className="audio-dock-bars" aria-hidden="true">
          {bars.map((amplitude, index) => {
            const barRatio = (index + 0.5) / bars.length;
            const played = state.active && barRatio <= playRatio;
            return (
              <i
                key={index}
                className={played ? "is-played" : ""}
                style={{ height: `${Math.round(amplitude * 100)}%` }}
              />
            );
          })}
        </div>
        <div className="audio-dock-playhead" style={{ left: `${playRatio * 100}%` }} aria-hidden="true" />
      </div>

      <div className="audio-dock-controls">
        <button
          type="button"
          className="audio-dock-play"
          disabled={!url}
          onClick={() => {
            pauseProgram();
            audioPreviewHub.toggle(active.id, url, inTime, mark.end);
          }}
        >
          {state.playing ? <Pause size={13} /> : <Play size={13} />}
          <span>{state.playing ? "Pause" : "Play"}</span>
        </button>
        <span className="audio-dock-time">
          {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
        </span>
        <div className="audio-dock-actions">
          <button
            type="button"
            title="Mark In"
            onClick={() =>
              setRanges((current) => ({
                ...current,
                [active.id]: {
                  start: currentTime,
                  end:
                    current[active.id]?.end !== undefined && current[active.id]!.end! > currentTime + 0.05
                      ? current[active.id]!.end
                      : undefined,
                },
              }))
            }
          >
            In
          </button>
          <button
            type="button"
            title="Mark Out"
            onClick={() =>
              setRanges((current) => ({
                ...current,
                [active.id]: {
                  start:
                    current[active.id]?.start !== undefined && current[active.id]!.start! < currentTime - 0.05
                      ? current[active.id]!.start
                      : undefined,
                  end: currentTime,
                },
              }))
            }
          >
            Out
          </button>
          {hasRange && (
            <button
              type="button"
              title="Clear In/Out"
              onClick={() =>
                setRanges((current) => {
                  const next = { ...current };
                  delete next[active.id];
                  return next;
                })
              }
            >
              <RotateCcw size={12} />
            </button>
          )}
          {tracks.length > 0 && (
            <select
              aria-label="Audio destination track"
              value={targetTrack?.id ?? ""}
              onChange={(event) => setTrackId(event.currentTarget.value)}
            >
              {tracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.name}
                </option>
              ))}
            </select>
          )}
          {edit && (
            <>
              <button
                type="button"
                disabled={!targetTrack || invalidCustomRange}
                onClick={() => edit(active, targetTrack!, "insert", selectedRange)}
                title="Insert audio range at playhead"
              >
                Insert
              </button>
              <button
                type="button"
                disabled={!targetTrack || invalidCustomRange}
                onClick={() => edit(active, targetTrack!, "overwrite", selectedRange)}
                title="Overwrite with audio range at playhead"
              >
                Overwrite
              </button>
            </>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => addToTimeline(active, selectedRange)}
          >
            <Plus size={12} /> {selectedRange ? "Add range" : "Add"}
          </button>
        </div>
      </div>
    </section>
  );
}
