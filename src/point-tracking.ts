import { animationScale, clamp, poseAt, type Clip, type Key } from "./model";
import { maskAt, type Mask, type MaskKey } from "./mask";
import { validQuad, type CornerKey, type Quad } from "./corner-pin";

type Point = { x: number; y: number; scale: number };
type Image = { size: [number, number]; pixels: Uint8Array };
const radius = 5;

function around(image: Image, point: Point) {
  const [w, h] = image.size;
  const step = point.scale;
  if (point.x < radius * step + 1 || point.x >= w - radius * step - 1 ||
      point.y < radius * step + 1 || point.y >= h - radius * step - 1) return;
  const patch = [];
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++)
      patch.push(image.pixels[Math.round(point.y + y * step) * w + Math.round(point.x + x * step)]);
  }
  return patch;
}

function normalized(values: number[]) {
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const centered = values.map((value) => value - average);
  const energy = Math.sqrt(centered.reduce((sum, value) => sum + value * value, 0));
  return energy > 48 ? centered.map((value) => value / energy) : undefined;
}

function bestMatch(image: Image, template: number[], point: Point, guess: Point) {
  let best: Point | undefined;
  let score = .48;
  const scan = (center: Point, distance: number, stride: number, sizes: number[]) => {
    for (let y = -distance; y <= distance; y += stride) {
      for (let x = -distance; x <= distance; x += stride) {
        for (const factor of sizes) {
          const test = { x: Math.round(center.x + x), y: Math.round(center.y + y), scale: clamp(center.scale * factor, .64, 2.6) };
          const sample = around(image, test);
          const vector = sample && normalized(sample);
          if (!vector) continue;
          const agreement = vector.reduce((sum, value, index) => sum + value * template[index], 0);
          const cost = agreement - .003 * Math.hypot(test.x - guess.x, test.y - guess.y)
            - .15 * Math.abs(Math.log(test.scale / point.scale));
          if (cost <= score) continue;
          score = cost;
          best = test;
        }
      }
    }
  };
  scan(guess, 14, 2, [1]);
  if (best) scan(best, 3, 1, [.90, 1, 1.11]);
  return best;
}

function mediaEvent(video: HTMLVideoElement, event: "loadeddata" | "seeked", update: () => void) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
    };
    const ready = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error("The tracking footage could not be decoded.")); };
    const timeout = window.setTimeout(failed, 5000);
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", failed, { once: true });
    update();
  });
}

async function trackProbes(url: string, probes: Clip[], plate: Clip, width: number, height: number, fps: number) {
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 256 / Math.max(width,height));
  const w = canvas.width = Math.round(width * ratio);
  const h = canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not start point tracking.");
  const stage = context;
  async function frame(time: number): Promise<Image> {
    const age = clamp(time - plate.start, 0, plate.length);
    const source = Math.min(video.duration - .001, plate.source + age * plate.rate);
    if (Math.abs(video.currentTime - source) > .002)
      await mediaEvent(video,"seeked",() => { video.currentTime = source; });
    const platePose = poseAt(plate, age);
    const z = platePose.scale * animationScale(plate, age) / 100;
    stage.clearRect(0,0,w,h);
    stage.save();
    stage.translate(w * (.5 + platePose.x / 100), h * (.5 + platePose.y / 100));
    stage.rotate(platePose.rotation * Math.PI / 180);
    stage.scale(z * (plate.flipX ? -1 : 1), z * (plate.flipY ? -1 : 1));
    const fit = plate.fit === "cover" ? Math.max : Math.min;
    const mediaScale = fit(w / video.videoWidth, h / video.videoHeight);
    const dw = video.videoWidth * mediaScale;
    const dh = video.videoHeight * mediaScale;
    stage.drawImage(video,-dw / 2,-dh / 2,dw,dh);
    stage.restore();
    const pixels = stage.getImageData(0,0,w,h).data;
    const mono = new Uint8Array(w * h);
    for (let i = 0; i < mono.length; i++)
      mono[i] = Math.round(.2126 * pixels[4*i] + .7152 * pixels[4*i+1] + .0722 * pixels[4*i+2]);
    return { size:[w,h], pixels:mono };
  }
  try {
    await mediaEvent(video,"loadeddata",() => { video.src = url; });
    if (!Number.isFinite(video.duration) || video.duration <= 0)
      throw new Error("This footage has no seekable frames.");
    const title = probes[0];
    const first = await frame(title.start);
    const targets = probes.flatMap((probe, index) => {
      const pose = poseAt(probe, 0);
      const origin = { x: w * (.5 + pose.x / 100), y: h * (.5 + pose.y / 100), scale: 1 };
      const selected = around(first, origin);
      const template = selected && normalized(selected);
      if (!template) return [];
      const keys: Key[] = [{ at: 0, x: pose.x, y: pose.y, scale: pose.scale }];
      return [{ index, keys, template, tracking: template, previous: origin, current: origin, gaps: 0, scale: pose.scale }];
    });
    if (!targets.length) throw new Error("Choose a detailed region away from the frame edges.");
    const end = Math.min(title.length, plate.start + plate.length - title.start);
    const stride = Math.max(1, Math.ceil(fps / 12), Math.ceil(end * fps / 360));
    for (let i = stride; i / fps < end && targets.some((target) => target.gaps < 3); i += stride) {
      const at = i / fps;
      const image = await frame(title.start + at);
      for (const target of targets) {
        if (target.gaps >= 3) continue;
        const { current, previous, tracking } = target;
        const guess = { x: 2 * current.x - previous.x, y: 2 * current.y - previous.y, scale: current.scale };
        const found = bestMatch(image, tracking, current, guess);
        if (!found) { target.gaps++; continue; }
        target.gaps = 0;
        target.previous = current;
        target.current = found;
        const pixels = around(image, found);
        const update = pixels && normalized(pixels);
        if (update) target.tracking = target.template.map((value, k) => .66 * value + .34 * update[k]);
        target.keys.push({ at, x: (found.x / w - .5) * 100, y: (found.y / h - .5) * 100,
          scale: clamp(target.scale * found.scale, 5, 400) });
      }
    }
    return { targets, end, stride };

  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

export async function trackPoint(url: string, title: Clip, plate: Clip, width: number, height: number, fps: number) {
  const { targets, end, stride } = await trackProbes(url, [title], plate, width, height, fps);
  const keys = targets[0].keys;
  if (keys.length < 2) throw new Error("This point could not be followed. Try a distinct edge or corner.");
  return { keys, end, covered: keys.at(-1)!.at + stride / fps >= title.length - 1 / fps };
}

export async function followCornerPin(url: string, insert: Clip, plate: Clip, corners: Quad, width: number, height: number, fps: number, from: number) {
  const probes = corners.map(([x, y]) => ({ ...insert, start: insert.start + from, length: insert.length - from,
    x: 100 * x - 50, y: 100 * y - 50, keys: [], transformExpressions: undefined, motionParent: undefined }));
  const { targets, stride } = await trackProbes(url, probes, plate, width, height, fps);
  if (targets.length !== 4) throw new Error("Place each corner on a textured detail away from the edges of the frame.");
  const rows = new Map<number, Quad>();
  for (const target of targets) for (const key of target.keys.slice(1)) {
    const row = rows.get(key.at) ?? ([] as unknown as Quad);
    row[target.index] = [(key.x! + 50) / 100, (key.y! + 50) / 100];
    rows.set(key.at, row);
  }
  const keys: CornerKey[] = [{ at: from, corners }];
  for (const [at, row] of [...rows].sort(([a], [b]) => a - b)) {
    if (from + at - keys.at(-1)!.at > 3 * stride / fps) break;
    if (row.filter(Boolean).length === 4 && validQuad(row)) keys.push({ at: from + at, corners: row });
  }
  if (keys.length < 2) throw new Error("The four corners could not be followed. Start on a frame with clear edges and distinct details.");
  return keys;
}

export async function trackMaskPlane(url: string, clip: Clip, mask: Mask, width: number, height: number, fps: number, from: number) {
  const geometry = maskAt(mask, from);
  const angle = geometry.rotation * Math.PI / 180;
  const neutral = { ...clip, anchor: undefined, plane: undefined, x: 0, y: 0, scale: 100, rotation: 0, flipX: false,
    flipY: false, keys: [], zoomIn: undefined, zoomOut: undefined };
  const offsets = [[-.27, -.25], [.27, -.25], [-.27, .25], [.27, .25]];
  const probes = offsets.map(([x, y]) => {
    const dx = x * geometry.width * width / 100, dy = y * geometry.height * height / 100;
    return { ...neutral, start: clip.start + from, length: clip.length - from,
      x: geometry.x - 50 + 100 * (dx * Math.cos(angle) - dy * Math.sin(angle)) / width,
      y: geometry.y - 50 + 100 * (dx * Math.sin(angle) + dy * Math.cos(angle)) / height };
  });
  const { targets, stride } = await trackProbes(url, probes, neutral, width, height, fps);
  if (targets.filter(({ keys }) => keys.length > 1).length < 3) throw new Error("Keep three textured details inside the mask, then track again.");
  const rows = new Map<number, { index: number; x: number; y: number }[]>();
  for (const target of targets) for (const item of target.keys) {
    const points = rows.get(item.at) ?? [];
    points.push({ index: target.index, x: item.x! * width / 100, y: item.y! * height / 100 });
    rows.set(item.at, points);
  }
  const result: MaskKey[] = [];
  let last = 0;
  for (const [at, points] of [...rows].sort(([a], [b]) => a - b)) {
    if (!at || points.length < 3) continue;
    if (at - last > 4 * stride / fps) break;
    const one = points[0], two = points[1], three = points[2];
    const [ax, ay] = offsets[one.index], [bx, by] = offsets[two.index], [cx, cy] = offsets[three.index];
    const determinant = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    const xAxis = [
      ((two.x - one.x) * (cy - ay) - (three.x - one.x) * (by - ay)) / determinant,
      ((two.y - one.y) * (cy - ay) - (three.y - one.y) * (by - ay)) / determinant,
    ];
    const yAxis = [
      ((three.x - one.x) * (bx - ax) - (two.x - one.x) * (cx - ax)) / determinant,
      ((three.y - one.y) * (bx - ax) - (two.y - one.y) * (cx - ax)) / determinant,
    ];
    const [ux, uy] = xAxis, [vx, vy] = yAxis;
    const w = Math.hypot(ux, uy), h = Math.hypot(vx, vy);
    if (w < 2 || h < 2 || ux * vy - uy * vx <= 0) continue;
    const center = points.reduce((sum, point) => {
      const [x, y] = offsets[point.index];
      return [sum[0] + point.x - ux * x - vx * y, sum[1] + point.y - uy * x - vy * y];
    }, [0, 0]);
    const turn = Math.atan2(uy / w - vx / h, ux / w + vy / h) * 180 / Math.PI;
    const prior = result.at(-1)?.rotation ?? geometry.rotation;
    const rotation = prior + ((turn - prior + 900) % 360 - 180);
    result.push({ ...geometry, at: from + at, x: 50 + 100 * center[0] / (points.length * width), y: 50 + 100 * center[1] / (points.length * height),
      width: clamp(w / width * 100, 1, 200), height: clamp(h / height * 100, 1, 200), rotation });
    last = at;
  }
  if (!result.length) throw new Error("The mask plane could not be followed. Try a region with clearer corners.");
  return { ...mask, keys: [...mask.keys.filter((key) => key.at < from), { ...geometry, at: from }, ...result] };
}
