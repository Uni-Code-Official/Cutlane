import { stockSounds, stockWav } from "./stock-sounds";

self.onmessage = ({ data }: MessageEvent<{ id: string; duration: number }>) => {
  try {
    const sound = stockSounds.find(({ id }) => id === data.id);
    if (!sound) throw new Error("Choose a library sound.");
    const wav = stockWav(sound, data.duration);
    self.postMessage({ wav }, { transfer: [wav] });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
