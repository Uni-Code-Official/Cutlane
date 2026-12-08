import { Music2, Plus, Volume2 } from "lucide-react";
import { useEffect, useState, type PointerEvent } from "react";
import { Select } from "./select";
import { maxStockDuration, stockSounds, stockWav, type Sound } from "./stock-sounds";

export function StockAudioPanel({ disabled, duration, add, drag, ignoreClick }: {
  disabled: boolean;
  duration: number;
  ignoreClick: () => boolean;
  add: (sound: Sound, seconds?: number) => void;
  drag: (event: PointerEvent<HTMLButtonElement>, sound: Sound) => void;
}) {
  const [kind, setKind] = useState<Sound["kind"]>("effect");
  const [genre, setGenre] = useState("");
  const [mood, setMood] = useState("");
  const [query, setQuery] = useState("");
  const [sample, setSample] = useState<{ name: string; url: string }>();
  const [fit, setFit] = useState(false);
  useEffect(() => () => { if (sample) URL.revokeObjectURL(sample.url); }, [sample]);
  const sounds = stockSounds.filter((sound) => sound.kind === kind);
  const genres = [...new Set(sounds.map((sound) => sound.genre))];
  const moods = [...new Set(sounds.map((sound) => sound.mood))];
  const rows = sounds.filter((sound) => (!mood || sound.mood === mood) && (!genre || sound.genre === genre) &&
    `${sound.name} ${sound.mood} ${sound.genre}`.toLowerCase().includes(query.trim().toLowerCase()));
  const useFit = kind === "music" && fit && duration > 0 && duration <= maxStockDuration;
  return <section className="stock-audio" aria-label="Audio library">
    <div className="capture-tabs">
      <button aria-pressed={kind === "effect"} onClick={() => { setKind("effect"); setGenre(""); setMood(""); }}>Sound effects</button>
      <button aria-pressed={kind === "music"} onClick={() => { setKind("music"); setGenre(""); setMood(""); }}>Music</button>
    </div>
    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search library audio" placeholder="Search library audio" />
    <div className="stock-filters">
      <Select aria-label="Library audio mood" value={mood} onChange={setMood}>
        <option value="">All moods</option>{moods.map((mood) => <option key={mood}>{mood}</option>)}
      </Select>
      <Select aria-label="Library audio genre" value={genre} onChange={setGenre}>
        <option value="">All categories</option>{genres.map((genre) => <option key={genre}>{genre}</option>)}
      </Select>
    </div>
    {kind === "music" && <label className="field-check">
      <input type="checkbox" checked={fit} disabled={duration <= 0 || duration > maxStockDuration}
        onChange={(event) => setFit(event.target.checked)} /> Fit to timeline length
    </label>}
    {sample && <audio key={sample.url} controls autoPlay src={sample.url} aria-label={`Preview ${sample.name}`} />}
    <ul className="stock-sound-list">
      {rows.map((sound) => <li key={sound.id}>
        <button className="stock-sound-title" onPointerDown={(event) => { if (!disabled && !useFit) drag(event, sound); }}
          onClick={() => {
            if (ignoreClick()) return;
            setSample({ name: sound.name, url: URL.createObjectURL(new Blob([
              stockWav(sound, Math.min(8, sound.duration)),
            ], { type: "audio/wav" })) });
          }}>
          {sound.kind === "music" ? <Music2 size={14} /> : <Volume2 size={14} />}
          <span>{sound.name}</span>
        </button>
        <small>{sound.mood} · {sound.genre}</small>
        <button disabled={disabled} onClick={() => add(sound, useFit ? duration : undefined)} aria-label={`Add ${sound.name}`}>
          <Plus size={15} />
        </button>
      </li>)}
    </ul>
    {!rows.length && <p className="minor-copy">No matching audio.</p>}
  </section>;
}
