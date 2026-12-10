import { animationScale, clamp, poseAt, type Clip } from "./model";

export function paintShutterBlur(context: CanvasRenderingContext2D, buffer: HTMLCanvasElement, clip: Clip, at: number, fps: number) {
  const shutter = clamp(clip.shutterAngle ?? 0, 0, 360);
  if (!shutter || !clip.keys.length) return;
  const span = shutter / (360 * fps);
  const pose = poseAt(clip, at);
  const samples = Array.from({ length: 7 }, (_, i) => {
    const time = clamp(at + span * (i / 6 - .5), 0, clip.length);
    const sample = poseAt(clip, time);
    return { ...sample, animatedScale: sample.scale * animationScale(clip, time) };
  });
  const scale = pose.scale * animationScale(clip, at);
  if (samples.every((sample) => sample.x === pose.x && sample.y === pose.y && sample.rotation === pose.rotation && sample.animatedScale === scale)) return;
  const canvas = context.canvas;
  const { width, height } = canvas;
  if (buffer.width !== width || buffer.height !== height) { buffer.width = width; buffer.height = height; }
  const input = buffer.getContext("2d")!;
  input.clearRect(0, 0, width, height);
  input.drawImage(canvas, 0, 0);
  context.clearRect(0, 0, width, height);
  const pivotX = width * (.5 + (clip.anchor?.x ?? 0) / 100);
  const pivotY = height * (.5 + (clip.anchor?.y ?? 0) / 100);
  const fx = clip.flipX ? -1 : 1, fy = clip.flipY ? -1 : 1;
  const heading = pose.rotation * Math.PI / 180;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 1 / samples.length;
  for (const sample of samples) {
    const x = (sample.x - pose.x) * width / (clip.layoutCell?.width ?? 100);
    const y = (sample.y - pose.y) * height / (clip.layoutCell?.height ?? 100);
    const cosine = Math.cos(heading), sine = Math.sin(heading);
    context.save();
    context.translate(pivotX + (x * cosine + y * sine) * fx * 100 / scale,
      pivotY + (-x * sine + y * cosine) * fy * 100 / scale);
    context.rotate((sample.rotation - pose.rotation) * Math.PI / 180 * fx * fy);
    context.scale(sample.animatedScale / scale, sample.animatedScale / scale);
    context.drawImage(buffer, -pivotX, -pivotY);
    context.restore();
  }
  context.restore();
}
