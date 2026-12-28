import { change } from "../../app/settings";
import { SETTINGS } from "../../content/settings-words";
import { Says } from "../keys";
import { useSettings } from "./useSettings";
import "./sound.css";

const WORDS = SETTINGS.sound;

export function Sound() {
  const now = useSettings();
  const volume = (which: "sounds" | "music") => (
    <label class="volume">
      <span>{WORDS[which]}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={now[which]}
        aria-valuetext={WORDS.percent(now[which])}
        onInput={(e) => change({ [which]: e.currentTarget.valueAsNumber })}
      />
      <output>{WORDS.percent(now[which])}</output>
    </label>
  );
  return (
    <section>
      <h3>{WORDS.title}</h3>
      {volume("sounds")}
      {volume("music")}
      <label>
        <input
          type="checkbox"
          checked={now.muted}
          onChange={(e) => change({ muted: e.currentTarget.checked })}
        />
        <Says text={WORDS.muted} />
      </label>
    </section>
  );
}
