import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";
import { type Levelled, levelCard } from "../app/levels";
import { listed } from "../app/words";
import { LEVEL_CARD } from "../content/levels";
import { Choice } from "./Choice";
import { Modal } from "./Modal";
import type { KeyTaker } from "./Sea";
import { ignoreRepeats, useSettle } from "./settle";
import "./tale.css";

interface Props {
  levelled: Levelled;
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  onClose: () => void;
}

/**
 * A new level (T-W06): which, the room it gives every queue, and what it opens. Time has stopped
 * until it is put away. Nothing on it moves.
 */
export function LevelCard({ levelled, keys, onClose }: Props) {
  const { title, text, room, opens } = levelCard(levelled);
  const { settle, isSettling, ignoreSoon } = useSettle();
  // It comes up by itself, so whatever was being pressed just then was meant for the boat.
  useLayoutEffect(settle, []);
  useLayoutEffect(() => {
    keys.current = (e) => {
      if (e.code !== "Escape") return false;
      if (!e.repeat && !isSettling()) onClose();
      return true;
    };
    return () => {
      keys.current = null;
    };
  });
  return (
    <Modal label={title} class="tale level-card" onClose={onClose}>
      <div class="card-of" onClickCapture={ignoreSoon} onKeyDownCapture={ignoreRepeats}>
        <header>
          <h2 tabIndex={-1} data-first>
            {title}
          </h2>
        </header>
        <div class="says">
          <p>{text}</p>
          <p data-testid="level-room">{room}</p>
          {opens.length === 0 ? (
            <p data-testid="level-opens">{LEVEL_CARD.nothing}</p>
          ) : (
            <section aria-label={LEVEL_CARD.opens} data-testid="level-opens">
              <h3>{LEVEL_CARD.opens}</h3>
              <dl>
                {opens.map(({ kind, names }) => (
                  <div key={kind}>
                    <dt>{kind}</dt>
                    <dd>{listed(names)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
        <div class="choices">
          <Choice name={LEVEL_CARD.close} hotkey="Esc" primary onChoose={onClose} />
        </div>
      </div>
    </Modal>
  );
}
