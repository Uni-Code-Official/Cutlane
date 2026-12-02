import { animationScale, clamp, poseAt, type Clip, type Key } from "./model";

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

export async function trackPoint(url: string, title: Clip, plate: Clip, width: number, height: number, fps: number) {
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
    const pose = poseAt(title,0);
    const origin = { x: w * (.5 + pose.x / 100), y: h * (.5 + pose.y / 100), scale: 1 };
    const first = await frame(title.start);
    const selected = around(first,origin);
    const template = selected && normalized(selected);
    if (!template) throw new Error("Move the title over a detailed point away from the frame edges.");
    const end = Math.min(title.length,plate.start + plate.length - title.start);
    const stride = Math.max(1, Math.ceil(fps / 12), Math.ceil(end * fps / 360));
    const keys: Key[] = [{ at:0,x:pose.x,y:pose.y,scale:pose.scale }];
    let current = origin;
    let previous = origin;
    let tracking = template;
    let gaps = 0;
    for (let i = stride; i / fps < end; i += stride) {
      const at = i / fps;
      const image = await frame(title.start + at);
      const guess = { x:2*current.x-previous.x, y:2*current.y-previous.y, scale:current.scale };
      const found = bestMatch(image,tracking,current,guess);
      if (!found) {
        if (++gaps >= 3) break;
        continue;
      }
      gaps = 0;
      previous = current;
      current = found;
      const pixels = around(image,found);
      const update = pixels && normalized(pixels);
      if (update) tracking = template.map((value,k) => .66 * value + .34 * update[k]);
      keys.push({
        at, x:(found.x / w - .5) * 100, y:(found.y / h - .5) * 100,
        scale:clamp(pose.scale * found.scale,5,400),
      });
    }
    if (keys.length < 2) throw new Error("This point could not be followed. Try a distinct edge or corner.");
    return { keys, end, covered: keys.at(-1)!.at + stride / fps >= title.length - 1 / fps };
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
