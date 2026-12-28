import { change } from "../../app/settings";
import { SETTINGS } from "../../content/settings-words";
import { useSettings } from "./useSettings";

export function Lessons() {
  const { lessons } = useSettings();
  return (
    <section>
      <h3>{SETTINGS.lessons.title}</h3>
      <label>
        <input
          type="checkbox"
          checked={lessons}
          onChange={(e) => change({ lessons: e.currentTarget.checked })}
        />
        {SETTINGS.lessons.on}
      </label>
    </section>
  );
}
