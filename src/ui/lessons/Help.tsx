import { useState } from "preact/hooks";
import { allKeys, chaptersOf } from "../../app/lessons";
import { HELP, LESSON_IDS, type LessonId } from "../../content/lessons";
import { Modal } from "../Modal";
import "./lessons.css";

interface Props {
  /** What the player has been told, or null with no game to go by, and then it is all here. */
  taught: readonly LessonId[] | null;
  onClose: () => void;
}

/** Everything there is to read again, and every key. */
export function Help({ taught, onClose }: Props) {
  const [everything, setEverything] = useState(taught === null);
  const chapters = chaptersOf(everything ? LESSON_IDS : (taught ?? []));
  return (
    <Modal label={HELP.title} class="help" onClose={onClose}>
      <header>
        <h2>{HELP.title}</h2>
        <button type="button" class="primary" data-first onClick={onClose}>
          {HELP.close}
        </button>
      </header>
      {taught && (
        <label>
          <input
            type="checkbox"
            checked={everything}
            onChange={(e) => setEverything(e.currentTarget.checked)}
          />
          {HELP.showAll}
        </label>
      )}
      {chapters.length === 0 && <p>{HELP.none}</p>}
      {chapters.map(({ title, lessons }) => (
        <section key={title}>
          <h3>{title}</h3>
          <dl class="told">
            {lessons.map((l) => [<dt key={l.id}>{l.title}</dt>, <dd key={l.text}>{l.text}</dd>])}
          </dl>
        </section>
      ))}
      {allKeys().map(({ title, keys }) => (
        <section key={title}>
          <h3>{title}</h3>
          <dl class="keys">
            {keys.map(([key, does]) => [<dt key={key}>{key}</dt>, <dd key={does}>{does}</dd>])}
          </dl>
        </section>
      ))}
    </Modal>
  );
}
