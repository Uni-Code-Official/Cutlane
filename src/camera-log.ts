import tables from "./camera-log-tables.json";
import type { Cube } from "./frame-effects";
import type { Asset } from "./model";

export type CameraProfile = keyof typeof tables;
export type CameraLevels = "full" | "limited";
export const cameraProfiles = Object.entries(tables).map(([id, data]) => ({
  id: id as CameraProfile,
  label: `${data.name} · ${data.gamut}${id === "arri-logc3" ? " (EI 800)" : ""}`,
}));

export function detectedCameraProfile(color?: Asset["inputColor"]): CameraProfile | undefined {
  const log = color?.cameraLog === "ARRI LogC" ? "ARRI LogC3" : color?.cameraLog;
  const matches = cameraProfiles.filter(({ id }) => tables[id].name === log);
  return matches.find(({ id }) => tables[id].gamut === color?.cameraGamut)?.id ?? matches[0]?.id;
}

const rec709 = (value: number) => value < .018 ? 4.5 * value : 1.099 * value ** .45 - .099;

export function cameraLogCube(profile: CameraProfile, levels: CameraLevels): Cube {
  const table = tables[profile];
  const input = table[levels];
  const size = input.length;
  const data: number[] = [];
  for (const b of input) for (const g of input) for (const r of input) {
    const rgb = table.matrix.map(([red, green, blue]) => Math.max(0, red * r + green * g + blue * b));
    const peak = Math.max(...rgb);
    // Technical highlight roll-off keeps values above SDR diffuse white usable.
    const scale = peak <= .65 ? 1 : (.65 + .35 * (1 - Math.exp((.65 - peak) / .35))) / peak;
    data.push(...rgb.map((value) => Math.min(1, rec709(value * scale))));
  }
  return { size, data, min: [0, 0, 0], max: [1, 1, 1] };
}
