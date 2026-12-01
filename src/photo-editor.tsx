import {
  ArrowLeft, Columns2, Crop, Download, FlipHorizontal, FlipVertical,
  ImagePlus, RotateCcw, RotateCw, SlidersHorizontal, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { desktop, savePhoto } from "./desktop";
import { Select } from "./select";

const adjustments = [
  { id: "exposure", label: "Exposure" },
  { id: "contrast", label: "Contrast" },
  { id: "saturation", label: "Saturation" },
  { id: "warmth", label: "Warmth" },
] as const;
const neutral = {
  exposure: 0, contrast: 0, saturation: 0, warmth: 0,
  turns: 0, flipX: false, flipY: false, ratio: 0,
};
type Edit = typeof neutral;
type Photo = { image: HTMLImageElement; name: string };

function dimensions(image: HTMLImageElement, edit: Edit) {
  const quarterTurn = Math.abs(edit.turns % 2) === 1;
  const width = quarterTurn ? image.naturalHeight : image.naturalWidth;
  const height = quarterTurn ? image.naturalWidth : image.naturalHeight;
  return {
    width: edit.ratio ? Math.max(1, Math.min(width, Math.round(height * edit.ratio))) : width,
    height: edit.ratio ? Math.max(1, Math.min(height, Math.round(width / edit.ratio))) : height,
  };
}

function render(canvas: HTMLCanvasElement, image: HTMLImageElement, edit: Edit, limit = Infinity) {
  const { width, height } = dimensions(image, edit);
  const scale = Math.min(1, limit / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("A 2D canvas could not be opened.");
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(edit.flipX ? -scale : scale, edit.flipY ? -scale : scale);
  ctx.rotate((edit.turns * Math.PI) / 2);
  ctx.filter = `brightness(${2 ** (edit.exposure / 100)}) contrast(${1 + edit.contrast / 125}) saturate(${1 + edit.saturation / 100})`;
  ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.restore();
  if (edit.warmth) {
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const red = 1 + edit.warmth * 0.0018;
    const blue = 1 - edit.warmth * 0.0022;
    for (let i = 0; i < frame.data.length; i += 4) {
      frame.data[i] *= red;
      frame.data[i + 2] *= blue;
    }
    ctx.putImageData(frame, 0, 0);
  }
}

export function PhotoEditor({ close }: { close: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<Photo>();
  const [edit, setEdit] = useState(neutral);
  const [before, setBefore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const source = photo ? dimensions(photo.image, edit) : undefined;

  useEffect(() => {
    if (!canvas.current || !photo) return;
    render(canvas.current, photo.image, before ? neutral : edit, 1400);
  }, [before, edit, photo]);

  function change(patch: Partial<Edit>) {
    setEdit((current) => ({ ...current, ...patch }));
    setBefore(false);
  }

  async function open(file: File) {
    const url = URL.createObjectURL(file);
    try {
      setStatus("");
      const image = new Image();
      image.src = url;
      await image.decode();
      setPhoto({ image, name: file.name });
      setEdit(neutral);
      setBefore(false);
    } catch {
      setStatus("This image could not be opened. Try a PNG, JPEG or WebP file.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function save() {
    if (!photo || busy) return;
    setBusy(true);
    setStatus("Preparing PNG…");
    try {
      const output = document.createElement("canvas");
      render(output, photo.image, edit);
      const blob = await new Promise<Blob>((resolve, reject) =>
        output.toBlob((value) => value
          ? resolve(value) : reject(new Error("This image is too large to encode.")), "image/png"));
      const name = photo.name.replace(/\.[^.]+$/, "") + "-edited";
      if (desktop) {
        const path = await savePhoto(await blob.arrayBuffer(), name);
        setStatus(path ? `Saved to ${path}` : "");
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${name}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus("PNG downloaded.");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="photo-workspace" aria-label="Photo editor">
      <input
        type="file" accept="image/*" className="hidden" ref={picker}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void open(file);
        }}
      />
      <header className="photo-bar">
        <button className="subtle" type="button" onClick={close}><ArrowLeft size={16} /> Home</button>
        <strong>Photo editor</strong>
        <div>
          <button className="subtle" type="button" onClick={() => picker.current?.click()}><ImagePlus size={16} /> Open image</button>
          <button className="primary" type="button" disabled={!photo || busy} onClick={() => void save()}><Download size={16} /> Save PNG</button>
        </div>
      </header>
      <div className="photo-body">
        <div className="photo-stage" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) void open(file);
        }}>
          {photo ? (
            <>
              <canvas ref={canvas} aria-label={before ? "Original photo" : "Edited photo"} />
              <button type="button" className="photo-compare" aria-pressed={before} onClick={() => setBefore(!before)}>
                <Columns2 size={16} /> {before ? "Show edits" : "Show original"}
              </button>
            </>
          ) : (
            <button type="button" className="photo-import" onClick={() => picker.current?.click()}>
              <ImagePlus size={25} />
              <strong>Open an image</strong>
              <span>JPEG, PNG, WebP and other supported images</span>
            </button>
          )}
        </div>
        <aside className="photo-inspector">
          <div className="photo-inspector-title"><SlidersHorizontal size={17} /> Adjustments</div>
          <fieldset disabled={!photo || busy}>
            {adjustments.map(({ id, label }) => (
              <label className="photo-adjustment" key={id}>
                <span>{label}<output>{edit[id]}</output></span>
                <input type="range" aria-label={label} min={-100} max={100} value={edit[id]}
                  onChange={(event) => change({ [id]: +event.currentTarget.value })} />
              </label>
            ))}
            <div className="photo-inspector-title"><Crop size={16} /> Crop & transform</div>
            <label className="field">
              <span>Aspect ratio</span>
              <Select value={String(edit.ratio)} aria-label="Photo aspect ratio" onChange={(value) => change({ ratio: +value })}>
                <option value="0">Original</option>
                <option value="1">Square 1:1</option>
                <option value={String(4 / 5)}>Portrait 4:5</option>
                <option value={String(9 / 16)}>Portrait 9:16</option>
                <option value={String(16 / 9)}>Landscape 16:9</option>
                <option value={String(4 / 3)}>Landscape 4:3</option>
              </Select>
            </label>
            <div className="photo-transform">
              <button type="button" title="Rotate left" aria-label="Rotate left" onClick={() => change({ turns: edit.turns - 1 })}><RotateCcw size={17} /></button>
              <button type="button" title="Rotate right" aria-label="Rotate right" onClick={() => change({ turns: edit.turns + 1 })}><RotateCw size={17} /></button>
              <button type="button" title="Flip horizontally" aria-label="Flip horizontally" aria-pressed={edit.flipX} onClick={() => change({ flipX: !edit.flipX })}><FlipHorizontal size={17} /></button>
              <button type="button" title="Flip vertically" aria-label="Flip vertically" aria-pressed={edit.flipY} onClick={() => change({ flipY: !edit.flipY })}><FlipVertical size={17} /></button>
            </div>
            <button type="button" className="subtle wide" onClick={() => change(neutral)}><X size={14} /> Reset adjustments</button>
          </fieldset>
        </aside>
      </div>
      <footer className="photo-status">
        <span role="status">{status || photo?.name}</span>
        {source && <span>{source.width} × {source.height} px</span>}
      </footer>
    </section>
  );
}
