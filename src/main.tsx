import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { invoke, isTauri } from "@tauri-apps/api/core";
import "./styles.css";

type ViewRect = { x: number; y: number; width: number; height: number };
type NativeStatus = {
  backend: number;
  playing: number;
  presents: number;
  lastPresentUs: number;
  error: number;
};

function physicalRect(element: HTMLElement): ViewRect {
  const bounds = element.getBoundingClientRect();
  const scale = window.devicePixelRatio;
  const x = Math.round(bounds.left * scale);
  const y = Math.round(bounds.top * scale);
  return {
    x,
    y,
    width: Math.max(0, Math.round(bounds.right * scale) - x),
    height: Math.max(0, Math.round(bounds.bottom * scale) - y),
  };
}

function App() {
  const viewport = useRef<HTMLDivElement>(null);
  const surfaceVisible = useRef(true);
  const refreshLayout = useRef<(() => void) | undefined>(undefined);
  const foreground = isTauri();
  const [shown, setShown] = useState(true);
  const [status, setStatus] = useState<NativeStatus>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!foreground || !viewport.current) return;
    const element = viewport.current;
    let queued = 0;
    let inFlight = false;
    let needsUpdate = false;
    let disposed = false;

    function scheduleLayout() {
      needsUpdate = true;
      if (!queued && !inFlight) queued = requestAnimationFrame(update);
    }

    async function update() {
      queued = 0;
      needsUpdate = false;
      inFlight = true;
      const rect = physicalRect(element);
      if (!surfaceVisible.current || document.hidden) rect.width = rect.height = 0;
      try {
        await invoke("layout_view", { rect });
      } catch (failure) {
        if (!disposed) setError(String(failure));
      } finally {
        inFlight = false;
        if (!disposed && needsUpdate) scheduleLayout();
      }
    }

    let resolutionQuery: MediaQueryList | undefined;
    function watchResolution() {
      resolutionQuery?.removeEventListener("change", watchResolution);
      resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      resolutionQuery.addEventListener("change", watchResolution);
      scheduleLayout();
    }

    refreshLayout.current = scheduleLayout;
    const observer = new ResizeObserver(scheduleLayout);
    observer.observe(element);
    window.addEventListener("resize", scheduleLayout);
    document.addEventListener("visibilitychange", scheduleLayout);
    watchResolution();
    return () => {
      disposed = true;
      refreshLayout.current = undefined;
      resolutionQuery?.removeEventListener("change", watchResolution);
      cancelAnimationFrame(queued);
      observer.disconnect();
      window.removeEventListener("resize", scheduleLayout);
      document.removeEventListener("visibilitychange", scheduleLayout);
    };
  }, [foreground]);

  useEffect(() => {
    surfaceVisible.current = shown;
    refreshLayout.current?.();
  }, [shown]);

  useEffect(() => {
    if (!foreground) return;
    let disposed = false;
    let timer = 0;
    async function poll() {
      try {
        const snapshot = await invoke<NativeStatus | null>("view_status");
        if (!disposed && snapshot) setStatus(snapshot);
      } catch (failure) {
        if (!disposed) setError(String(failure));
      } finally {
        if (!disposed) timer = window.setTimeout(poll, 400);
      }
    }
    void poll();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
    };
  }, [foreground]);

  async function togglePlayback() {
    try {
      setStatus(await invoke<NativeStatus>("toggle_view"));
    } catch (failure) {
      setError(String(failure));
    }
  }

  const nativeError = status?.error
    ? `Direct3D stopped (0x${status.error.toString(16).padStart(8, "0")}). Restart the preview to retest.`
    : "";
  const mode = status?.backend === 1 ? "D3D11 hardware" : status?.backend === 2 ? "D3D11 WARP" : "—";

  return (
    <div className="app">
      <header><strong>Cutlane</strong><span>Native preview check</span></header>
      <main>
        <section aria-label="Preview">
          <div className="section-title"><h1>Viewer</h1><span>16:9</span></div>
          <div className="stage">
            <div className="surface" ref={viewport}>
              {!foreground ? "Open the Tauri window to run the native preview."
                : !shown ? "Native surface hidden."
                  : "Waiting for the native surface…"}
            </div>
          </div>
          <div className="transport">
            <button className="primary" disabled={!status?.backend || !!nativeError} onClick={togglePlayback}>
              {status?.playing ? "Pause" : "Play"}
            </button>
            <button disabled={!foreground} onClick={() => setShown((previous) => !previous)}>
              {shown ? "Hide surface" : "Show surface"}
            </button>
          </div>
        </section>
        <aside aria-label="Preview diagnostics">
          <h2>Diagnostics</h2>
          <dl>
            <div><dt>Renderer</dt><dd>{mode}</dd></div>
            <div><dt>Present count</dt><dd>{status?.presents ?? "—"}</dd></div>
            <div><dt>Present call</dt><dd>{status?.presents ? `${(status.lastPresentUs / 1000).toFixed(2)} ms` : "—"}</dd></div>
            <div><dt>Display scale</dt><dd>{Math.round(window.devicePixelRatio * 100)}%</dd></div>
          </dl>
          <p>Click inside the native viewer, then press Space to check keyboard focus.</p>
          {(error || nativeError) && <p className="error" role="alert">{error || nativeError}</p>}
        </aside>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
