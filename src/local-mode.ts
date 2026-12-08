const key = "cutlane.local-only";
export const localOnlyEnabled = () => localStorage.getItem(key) === "true";

const requests = new Set<AbortController>();
export function setLocalOnlyPreference(enabled: boolean) {
  localStorage.setItem(key, String(enabled));
  if (enabled) {
    requests.forEach((controller) => controller.abort());
    requests.clear();
  }
}
export function presetRequest() {
  if (localOnlyEnabled()) throw new Error("Preset downloads are disabled in Local-only mode.");
  const controller = new AbortController();
  requests.add(controller);
  return { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
    finish: () => requests.delete(controller) };
}
