import { AudioWaveform, Equal, Mic, Music2, SlidersHorizontal, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { channelDbReadout, dbToGainPercent, gainPercentToDb, limit, type AudioMix, type AudioStrip } from "./audio-mix";
import { Select } from "./select";
import { StockAudioPanel } from "./stock-audio-panel";
import type { Sound } from "./stock-sounds";
import type { Clip, Project, Track } from "./model";

/** Transport bar Left/Right stereo dB meter button and interactive L/R channel balance popover. */
export function AudioBalanceMeter({
  meterDb,
  pan,
  masterGain,
  monitorChannel,
  onChangePan,
  onChangeMasterGain,
  onChangeChannel,
  hasActiveTarget,
  locked,
}: {
  meterDb: [number, number];
  pan: number;
  masterGain: number;
  monitorChannel?: AudioStrip["channel"];
  onChangePan: (nextPan: number) => void;
  onChangeMasterGain: (nextGain: number) => void;
  onChangeChannel?: (nextChannel?: AudioStrip["channel"]) => void;
  hasActiveTarget?: boolean;
  locked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const controlsDisabled = Boolean(hasActiveTarget && locked);
  const [leftDb, rightDb] = meterDb;
  const effectiveLeftDb = Number(limit(leftDb - Math.max(0, pan) * 0.24, -60, 0).toFixed(1));
  const effectiveRightDb = Number(limit(rightDb + Math.min(0, pan) * 0.24, -60, 0).toFixed(1));
  const delta = Number((effectiveRightDb - effectiveLeftDb).toFixed(1));
  const pct = (db: number) => Math.max(4, Math.min(100, ((db + 60) / 60) * 100));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (hostRef.current && event.target instanceof Node && !hostRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  function autoBalanceChannels() {
    if (controlsDisabled) return;
    if (Math.abs(delta) < 0.2) {
      onChangePan(0);
      return;
    }
    const rawShift = Math.round(limit(-delta * 4, -100, 100));
    onChangePan(limit(pan + rawShift, -100, 100));
  }

  return (
    <div className="lr-balance-anchor" ref={hostRef}>
      <button
        type="button"
        className={`lr-meter-button${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-label={`Stereo channel dB meter · L ${effectiveLeftDb} dB, R ${effectiveRightDb} dB`}
        title="Open L/R channel dB balance graph"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="lr-meter-row">
          <i>L</i>
          <span className="lr-bar-track"><span className="lr-bar-fill is-left" style={{ width: `${pct(effectiveLeftDb)}%` }} /></span>
        </span>
        <span className="lr-meter-row">
          <i>R</i>
          <span className="lr-bar-track"><span className="lr-bar-fill is-right" style={{ width: `${pct(effectiveRightDb)}%` }} /></span>
        </span>
      </button>

      {open && (
        <div className="lr-balance-popover" role="dialog" aria-label="Left and right channel balance">
          <div className="lr-balance-head">
            <strong><Volume2 size={13} /> {hasActiveTarget ? "Clip" : "Master"} L / R dB Balance</strong>
            <span className="lr-balance-badge">
              {controlsDisabled
                ? "Locked track"
                : Math.abs(delta) <= 0.3
                  ? "Balanced"
                  : delta > 0
                    ? `R +${delta.toFixed(1)} dB`
                    : `L +${Math.abs(delta).toFixed(1)} dB`}
            </span>
          </div>
          <div className="lr-channel-bars">
            <div className="lr-channel-graph-row">
              <span>L</span>
              <div className="lr-channel-track">
                <div className="lr-channel-fill is-left" style={{ width: `${pct(effectiveLeftDb)}%` }} />
              </div>
              <output>{effectiveLeftDb.toFixed(1)} dB</output>
            </div>
            <div className="lr-channel-graph-row">
              <span>R</span>
              <div className="lr-channel-track">
                <div className="lr-channel-fill is-right" style={{ width: `${pct(effectiveRightDb)}%` }} />
              </div>
              <output>{effectiveRightDb.toFixed(1)} dB</output>
            </div>
          </div>

          <label className="field lr-slider-field">
            <span>L / R Balance</span>
            <div className="slider-control-pack">
              <input
                aria-label="Stereo L/R balance"
                type="range"
                min={-100}
                max={100}
                step={1}
                disabled={controlsDisabled}
                value={pan}
                onChange={(e) => onChangePan(e.currentTarget.valueAsNumber)}
              />
              <output>{pan === 0 ? "0" : pan < 0 ? `L${Math.abs(pan)}` : `R${pan}`}</output>
            </div>
          </label>
          <label className="field lr-slider-field">
            <span>{hasActiveTarget ? "Clip dB" : "Master dB"}</span>
            <div className="slider-control-pack">
              <input
                aria-label="Master gain dB"
                type="range"
                min={-30}
                max={6}
                step={0.5}
                disabled={controlsDisabled}
                value={gainPercentToDb(masterGain)}
                onChange={(e) => onChangeMasterGain(dbToGainPercent(e.currentTarget.valueAsNumber))}
              />
              <output>{gainPercentToDb(masterGain).toFixed(1)} dB</output>
            </div>
          </label>

          {hasActiveTarget && onChangeChannel && (
            <div className="lr-audition-row" role="group" aria-label="Channel audition">
              {(["stereo", "left", "right"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  disabled={controlsDisabled}
                  aria-pressed={(monitorChannel ?? "stereo") === ch}
                  onClick={() => onChangeChannel(ch === "stereo" ? undefined : ch)}
                >
                  {ch === "stereo" ? "Stereo" : ch === "left" ? "Listen L" : "Listen R"}
                </button>
              ))}
            </div>
          )}

          <div className="lr-balance-actions">
            <button type="button" disabled={controlsDisabled} onClick={autoBalanceChannels}>
              <Equal size={13} /> Equalize L/R dB
            </button>
            <button type="button" disabled={controlsDisabled} onClick={() => onChangePan(0)}>
              Center (0)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Dedicated Audio Editing Studio panel rendered in Audio workspace mode. */
export function AudioStudioPanel({
  project,
  selectedClip,
  meterDb,
  disabled,
  duration,
  ignoreClick,
  changeTrack,
  changeMix,
  openMixer,
  openVoiceOver,
  addSound,
  dragSound,
  onSelectClip,
}: {
  project: Project;
  selectedClip?: Clip;
  meterDb: [number, number];
  disabled: boolean;
  duration: number;
  ignoreClick: () => boolean;
  changeTrack: (id: string, patch: Partial<Track>) => void;
  changeMix: (next: AudioMix) => void;
  openMixer: () => void;
  openVoiceOver: () => void;
  addSound: (sound: Sound, seconds?: number) => void;
  dragSound: (event: React.PointerEvent<HTMLButtonElement>, sound: Sound) => void;
  onSelectClip: (clip: Clip) => void;
}) {
  const [section, setSection] = useState<"mix" | "sfx">("mix");
  const audioTracks = project.tracks.filter((t) => t.kind === "audio" || t.kind === "video");
  const audioClips = project.clips.filter((c) => {
    const t = project.tracks.find((tr) => tr.id === c.trackId);
    const a = c.assetId ? project.assets.find((item) => item.id === c.assetId) : undefined;
    return t?.kind === "audio" || Boolean(a?.audio);
  });
  const master = project.audioMix?.master ?? { gain: 100, pan: 0 };
  const readout = channelDbReadout(Math.pow(10, meterDb[0] / 20), Math.pow(10, meterDb[1] / 20));

  return (
    <div className="audio-studio-sidebar">
      <div className="audio-studio-tabs" role="tablist" aria-label="Audio workspace sections">
        <button type="button" role="tab" aria-selected={section === "mix"} className={section === "mix" ? "is-active" : ""} onClick={() => setSection("mix")}>
          <SlidersHorizontal size={13} /> Track Mix &amp; L/R
        </button>
        <button type="button" role="tab" aria-selected={section === "sfx"} className={section === "sfx" ? "is-active" : ""} onClick={() => setSection("sfx")}>
          <Music2 size={13} /> Sound FX &amp; Takes
        </button>
      </div>

      {section === "sfx" ? (
        <div className="audio-studio-sfx">
          <div className="audio-studio-quick-bar">
            <button type="button" className="primary wide" onClick={openVoiceOver}>
              <Mic size={14} /> Open voice recorder
            </button>
          </div>
          <StockAudioPanel disabled={disabled} duration={duration} ignoreClick={ignoreClick} add={addSound} drag={dragSound} />
        </div>
      ) : (
        <div className="audio-studio-body">
          <div className="audio-studio-card">
            <div className="section-label">
              Master Output ({readout.leftDb.toFixed(0)} / {readout.rightDb.toFixed(0)} dB)
              <button type="button" className="compact-link-btn" onClick={openMixer}>
                <AudioWaveform size={12} /> Full Mixer
              </button>
            </div>
            <label className="field slider-field">
              <span>Gain (dB)</span>
              <div className="slider-control-pack">
                <input
                  type="range"
                  min={-60}
                  max={6}
                  step={0.5}
                  value={gainPercentToDb(master.gain ?? 100)}
                  onChange={(e) => changeMix({ ...project.audioMix, master: { ...master, gain: dbToGainPercent(e.currentTarget.valueAsNumber) } })}
                />
                <output>{gainPercentToDb(master.gain ?? 100).toFixed(1)} dB</output>
              </div>
            </label>
            <label className="field slider-field">
              <span>L / R Pan</span>
              <div className="slider-control-pack">
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={master.pan ?? 0}
                  onChange={(e) => changeMix({ ...project.audioMix, master: { ...master, pan: e.currentTarget.valueAsNumber } })}
                />
                <output>{master.pan ?? 0}</output>
              </div>
            </label>
            <div className="property-tools">
              <button type="button" className="wide" onClick={openVoiceOver}>
                <Mic size={13} /> Record Voice-over
              </button>
            </div>
          </div>

          <div className="section-label">Track Channels ({audioTracks.length})</div>
          <div className="audio-studio-tracks">
            {audioTracks.map((track) => {
              const strip = track.audioStrip ?? { gain: 100, pan: 0 };
              const db = gainPercentToDb(strip.gain ?? 100);
              return (
                <div key={track.id} className="audio-studio-track-card">
                  <div className="audio-studio-track-head">
                    <strong>{track.name}</strong>
                    <div className="audio-mixer-switches">
                      <button
                        type="button"
                        className="mixer-mute"
                        aria-pressed={track.muted}
                        onClick={() => changeTrack(track.id, { muted: !track.muted })}
                      >
                        M
                      </button>
                      {track.kind === "audio" && (
                        <button
                          type="button"
                          className="mixer-solo"
                          aria-pressed={!!track.solo}
                          onClick={() => changeTrack(track.id, { solo: !track.solo })}
                        >
                          S
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="slider-row">
                    <input
                      aria-label={`${track.name} gain dB`}
                      type="range"
                      min={-60}
                      max={6}
                      step={0.5}
                      value={db}
                      onChange={(e) => changeTrack(track.id, { audioStrip: { ...strip, gain: dbToGainPercent(e.currentTarget.valueAsNumber) } })}
                    />
                    <output>{db.toFixed(1)} dB</output>
                  </div>
                  <div className="audio-studio-track-sub">
                    <span>L/R {strip.pan ?? 0}</span>
                    <Select
                      aria-label={`${track.name} channel monitor`}
                      value={strip.channel ?? "stereo"}
                      onChange={(val) => changeTrack(track.id, { audioStrip: { ...strip, channel: val === "stereo" ? undefined : val as AudioStrip["channel"] } })}
                    >
                      <option value="stereo">Stereo</option>
                      <option value="left">Left ch</option>
                      <option value="right">Right ch</option>
                    </Select>
                  </div>
                </div>
              );
            })}
          </div>

          {audioClips.length > 0 && (
            <>
              <div className="section-label">Audio Clips ({audioClips.length})</div>
              <div className="audio-studio-clip-list">
                {audioClips.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={item.id === selectedClip?.id ? "is-active" : ""}
                    onClick={() => onSelectClip(item)}
                  >
                    <span>{item.label}</span>
                    <small>{gainPercentToDb(item.volume).toFixed(1)} dB</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
