import { useEffect, useRef, useState } from "react";
import * as io from "./desktop";
import type { Asset, Clip } from "./model";

const sampleRate = 16000;
const windowSize = 512;
const width = 560, height = 220;
const frequency = (y: number) => 60 * (8000 / 60) ** (1 - y);
export type SpectralNotch = { start: number; end: number; low: number; high: number };
type Point = { x: number; y: number };

export function spectrum(samples: Float32Array, offset: number): Float64Array {
  const real = new Float64Array(windowSize), imaginary = new Float64Array(windowSize);
  for (let i = 0, reverse = 0; i < windowSize; i++) {
    real[reverse] = (samples[offset + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / (windowSize - 1)));
    let bit = windowSize >> 1;
    while (reverse & bit) { reverse ^= bit; bit >>= 1; }
    reverse ^= bit;
  }
  for (let span = 2; span <= windowSize; span *= 2) {
    for (let from = 0; from < windowSize; from += span) for (let i = 0; i < span / 2; i++) {
      const even = from + i, odd = even + span / 2;
      const angle = -2 * Math.PI * i / span;
      const x = real[odd] * Math.cos(angle) - imaginary[odd] * Math.sin(angle);
      const y = real[odd] * Math.sin(angle) + imaginary[odd] * Math.cos(angle);
      real[odd] = real[even] - x;
      imaginary[odd] = imaginary[even] - y;
      real[even] += x;
      imaginary[even] += y;
    }
  }
  return Float64Array.from(real.subarray(0, windowSize / 2), (value, bin) => Math.hypot(value, imaginary[bin]) / (windowSize / 4));
}

export function drawSpectrogram(ctx: CanvasRenderingContext2D, audio: ArrayBuffer) {
  const pcm = new DataView(audio);
  const samples = Float32Array.from({ length: Math.floor(pcm.byteLength / 2) }, (_, index) => pcm.getInt16(index * 2, true) / 32768);
  const picture = ctx.createImageData(width, height);
  const bins = Array.from({ length: height }, (_, y) =>
    Math.min(windowSize / 2 - 1, Math.round(frequency(y / (height - 1)) * windowSize / sampleRate)));
  for (let x = 0; x < width; x++) {
    const data = spectrum(samples, Math.floor(x / (width - 1) * Math.max(0, samples.length - windowSize)));
    for (let y = 0; y < height; y++) {
      const level = Math.max(0, Math.min(1, (20 * Math.log10(Math.max(1e-8, data[bins[y]])) + 78) / 72));
      const i = (y * width + x) * 4;
      picture.data[i] = 14 + level ** .8 * 232;
      picture.data[i + 1] = 18 + level ** 1.5 * 176;
      picture.data[i + 2] = 29 + level * 68;
      picture.data[i + 3] = 255;
    }
  }
  ctx.putImageData(picture, 0, 0);
}

export function Spectrogram({ asset, clip, at, apply }: {
  asset: Asset; clip: Clip; at: number; apply: (cuts: SpectralNotch[]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = Math.max(0, Math.min(clip.length - .05, at - clip.start));
  const seconds = Math.min(clip.length - start, 12 / clip.rate, (asset.duration - clip.source) / clip.rate - start);
  const [area, setArea] = useState<{ first: Point; last: Point }>();
  const [status, setStatus] = useState("Reading audio…");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let canceled = false;
    setReady(false);
    setArea(undefined);
    if (seconds < .05) { setStatus("Choose a position inside the clip."); return; }
    void io.spectrogramAudio(asset, clip.source + start * clip.rate, seconds * clip.rate).then((audio) => {
      if (canceled) return;
      const ctx = canvas.current?.getContext("2d");
      if (!ctx) return;
      drawSpectrogram(ctx, audio);
      setReady(true);
      setStatus("");
    }).catch((reason) => { if (!canceled) setStatus(String(reason)); });
    return () => { canceled = true; };
  }, [asset, clip.source, clip.rate, start, seconds]);
  const position = (target: HTMLCanvasElement, x: number, y: number) => {
    const bounds = target.getBoundingClientRect();
    const unit = (value: number) => Math.max(0, Math.min(1, value));
    return { x: unit((x - bounds.left) / bounds.width), y: unit((y - bounds.top) / bounds.height) };
  };
  const left = area ? Math.min(area.first.x, area.last.x) : 0, right = area ? Math.max(area.first.x, area.last.x) : 0;
  const top = area ? Math.min(area.first.y, area.last.y) : 0, bottom = area ? Math.max(area.first.y, area.last.y) : 0;
  const cuts = clip.audioStrip?.fx?.spectralNotches ?? [];
  function addCut(cut: SpectralNotch) {
    apply([...cuts, cut]);
    setArea(undefined);
  }

  return <div className="editor-form">
    <p className="minor-copy">Drag across an unwanted tone or noise between 60 Hz and 8 kHz. The selected band is reduced during export.</p>
    <div className="spectrogram">
      <canvas ref={canvas} width={width} height={height} role="img" aria-label="Spectrogram time and frequency"
        onPointerDown={(event) => {
          if (!ready) return;
          const point = position(event.currentTarget, event.clientX, event.clientY);
          event.currentTarget.setPointerCapture(event.pointerId);
          setArea({ first: point, last: point });
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const point = position(event.currentTarget, event.clientX, event.clientY);
          setArea((prior) => prior ? { ...prior, last: point } : prior);
        }} />
      {area && <span aria-hidden="true" style={{ left: `${left * 100}%`, width: `${(right - left) * 100}%`,
        top: `${top * 100}%`, height: `${(bottom - top) * 100}%` }} />}
    </div>
    {status && <p role="status">{status}</p>}
    <div className="property-tools">
      <button type="button" disabled={!ready || (right - left) * seconds < .01 || frequency(top) - frequency(bottom) < 10 || cuts.length >= 64}
        onClick={() => addCut({ start: start + left * seconds, end: start + right * seconds, low: frequency(bottom), high: frequency(top) })}>
        Reduce selected band
      </button>
      <button type="button" disabled={!cuts.length} onClick={() => apply([])}>Clear spectral edits</button>
    </div>
    {ready && <form className="editor-form" onSubmit={(event) => {
      event.preventDefault();
      if (cuts.length >= 64) return;
      const data = new FormData(event.currentTarget);
      const from = Number(data.get("from")), to = Number(data.get("to"));
      const low = Number(data.get("low")), high = Number(data.get("high"));
      if (to - from < .01 || high - low < 10) {
        setStatus("Choose a range of at least 0.01 seconds and a frequency band at least 10 Hz wide.");
        return;
      }
      setStatus("");
      addCut({ start: from, end: to, low, high });
    }}>
      <label className="field">Clip start time (s)
        <input name="from" type="number" step="any" min={start} max={start + seconds} defaultValue={start} required />
      </label>
      <label className="field">Clip end time (s)
        <input name="to" type="number" step="any" min={start} max={start + seconds} defaultValue={start + seconds} required />
      </label>
      <label className="field">Low frequency (Hz)
        <input name="low" type="number" min={60} max={7990} defaultValue={400} required />
      </label>
      <label className="field">High frequency (Hz)
        <input name="high" type="number" min={70} max={8000} defaultValue={500} required />
      </label>
      <button type="submit" disabled={cuts.length >= 64}>Reduce band by time and frequency</button>
    </form>}
    {cuts.map((cut, i) => <div className="property-tools" key={i}>
      <small>{cut.start.toFixed(2)}–{cut.end.toFixed(2)} s · {Math.round(cut.low)}–{Math.round(cut.high)} Hz</small>
      <button type="button" onClick={() => apply(cuts.filter((_, index) => index !== i))}>Remove</button>
    </div>)}
  </div>;
}
