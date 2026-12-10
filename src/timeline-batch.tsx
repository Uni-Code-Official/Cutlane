import { useEffect, useState } from "react";
import { listProjectVersions } from "./desktop";
import type { Project } from "./model";
import type { ProjectVersion } from "./project-versions";

export type BatchTimeline = { timeline: string; name: string; version?: string };

export function TimelineBatch({ project, path, value, onChange }: {
  project: Project; path: string | null; value: BatchTimeline[]; onChange: (items: BatchTimeline[]) => void;
}) {
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let canceled = false;
    if (path) void listProjectVersions(path)
      .then((items) => { if (!canceled) setVersions(items); })
      .catch(() => { if (!canceled) setError("Could not read saved project versions."); });
    return () => { canceled = true; };
  }, [path]);
  function choice(item: BatchTimeline) {
    const included = value.some(({ timeline, version }) => item.timeline === timeline && item.version === version);
    return <label className="field-check" key={item.version ?? item.timeline}>
      <input type="checkbox" checked={included} disabled={!included && value.length >= 64}
        onChange={() => onChange(included ? value.filter(({ timeline, version }) =>
          item.timeline !== timeline || item.version !== version) : [...value, item])} /> {item.name}
    </label>;
  }
  return <fieldset className="export-variants">
    <legend>Timelines and versions to export</legend>
    {choice({ timeline: "", name: "Main timeline" })}
    {(project.sequences ?? []).filter(({ clips }) => clips.length).map(({ id, name }) => choice({ timeline: id, name }))}
    {versions.map(({ id, label }) => choice({ timeline: "", name: label, version: id }))}
    {error && <small className="error">{error}</small>}
  </fieldset>;
}
