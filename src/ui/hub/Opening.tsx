import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";
import { openingOf } from "../../app/hub";
import { OPENING } from "../../content/hub-words";
import type { Game } from "../../sim/game";
import { Choice } from "../Choice";
import { Modal } from "../Modal";
import type { KeyTaker } from "../Sea";
import { ignoreRepeats, useSettle } from "../settle";
import "../tale.css";

interface Props {
  game: Game;
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  /** Put it away and open the chart. */
  onShow: () => void;
  onClose: () => void;
}

/** The hub has opened. Time has stopped until this has been read. */
export function Opening({ game, keys, onShow, onClose }: Props) {
  const { text, minds, where } = openingOf(game);
  const { settle, isSettling, ignoreSoon } = useSettle();
  // It comes up by itself, so whatever was being pressed just then was meant for the boat.
  useLayoutEffect(settle, []);
  useLayoutEffect(() => {
    keys.current = (e) => {
      const does = { Escape: onClose, Digit1: onShow, Numpad1: onShow }[e.code];
      if (!does) return false;
      if (!e.repeat && !isSettling()) does();
      return true;
    };
    return () => {
      keys.current = null;
    };
  });
  return (
    <Modal label={OPENING.title} class="tale" onClose={onClose}>
      <div class="card-of" onClickCapture={ignoreSoon} onKeyDownCapture={ignoreRepeats}>
        <header>
          <h2 tabIndex={-1} data-first>
            {OPENING.title}
          </h2>
        </header>
        <div class="says">
          <p>{text}</p>
          <p data-testid="opening-minds">{minds}</p>
          <p data-testid="opening-where">{where}</p>
        </div>
        <div class="choices">
          <Choice name={OPENING.show} hotkey="1" onChoose={onShow} />
          <Choice name={OPENING.close} hotkey="Esc" primary onChoose={onClose} />
        </div>
      </div>
    </Modal>
  );
}
