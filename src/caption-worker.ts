import type { Caption } from "./plugin-schema";

const timestamp = /^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/;
const seconds = (value: string) => {
  const match = timestamp.exec(value);
  return match ? Number(match[1] ?? 0)*3600 + Number(match[2])*60 +
    Number(match[3]) + Number(match[4])/1000 : NaN;
};

self.onmessage = (event: MessageEvent<string>) => {
  try {
    if (typeof event.data !== "string" || event.data.length > 256_000) throw new Error("Caption file exceeds 256 KB.");
    const document = event.data.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
    const captions: Caption[] = [];
    for (const block of document.split(/\n[ \t]*\n+/)) {
      if (/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue;
      const lines = block.split("\n");
      const index = lines.findIndex((line) => line.includes("-->"));
      if (index < 0) continue;
      const [from, to] = lines[index].trim().split(/\s+-->\s+/);
      const start = seconds(from);
      const end = seconds(to?.split(/\s+/)[0] ?? "");
      const text = lines.slice(index + 1).join("\n").replace(/<[^>\n]*>/g, "").trim();
      if (!(end > start && end <= 24*3600) || !text || text.length > 1000)
        throw new Error("A caption has invalid timing or text.");
      captions.push({ start, end, text });
      if (captions.length > 2000) throw new Error("Import up to 2,000 captions at a time.");
    }
    if (!captions.length) throw new Error("No timed SRT or WebVTT captions were found.");
    self.postMessage({ captions: captions.sort((a, b) => a.start - b.start) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
