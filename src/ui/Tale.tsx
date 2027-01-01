import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { answerIndex } from "../app/keys";
import type { Session } from "../app/session";
import { afterOf, cameLines, cardOf } from "../app/tales";
import { TALE_WORDS } from "../content/tales";
import type { Command } from "../sim/game";
import type { TaleId } from "../sim/state";
import { Choice } from "./Choice";
import { Says } from "./keys";
import { Modal } from "./Modal";
import type { KeyTaker } from "./Sea";
import { ignoreRepeats, useSettle } from "./settle";
import "./tale.css";

interface Props {
  session: Session;
  /** What the card is about. */
  id: TaleId;
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  order: (command: Command) => void;
  onClose: () => void;
}

/** A card with a few lines and a choice, and then what came of it. Time has stopped meanwhile. */
export function Tale({ session, id, keys, order, onClose }: Props) {
  const { told } = session;
  const { title, note, text, choices, out } = cardOf(session.game, id);
  const { settle, isSettling, ignoreSoon } = useSettle();
  const close = useRef<HTMLDivElement>(null);
  const choose = (choice: number) => {
    if (isSettling()) return;
    if (choices[choice]?.can) settle();
    order({ type: "choose", choice });
  };
  const leave = () => {
    if (isSettling()) return;
    if (told) onClose();
    else if (out !== null) choose(out);
  };
  // It comes up by itself, so whatever was being pressed just then was meant for the boat.
  useLayoutEffect(settle, []);
  useLayoutEffect(() => {
    if (told) close.current?.querySelector("button")?.focus();
  }, [told]);
  useLayoutEffect(() => {
    keys.current = (e) => {
      const at = answerIndex(e.code, choices.length);
      if (e.code !== "Escape" && !choices[at]) return false;
      if (e.repeat) return true;
      if (e.code === "Escape") leave();
      else if (!told) choose(at);
      return true;
    };
    return () => {
      keys.current = null;
    };
  });

  return (
    <Modal label={title} class="tale" onClose={leave}>
      <div class="card-of" onClickCapture={ignoreSoon} onKeyDownCapture={ignoreRepeats}>
        <header>
          <h2 tabIndex={-1} data-first>
            {title}
          </h2>
          {note && <p>{note}</p>}
        </header>
        <div class="says" aria-live="polite">
          <p data-testid="tale-text">{told ? afterOf(session.game, told) : text}</p>
          {told && <Came lines={cameLines(told.came, session.game.ship)} />}
        </div>
        {told ? (
          <div class="choices" ref={close}>
            <Choice name={TALE_WORDS.close} hotkey="Esc" primary onChoose={onClose} />
          </div>
        ) : (
          <div class="choices">
            {choices.map(({ says, about, can }, i) => (
              <Choice
                key={says}
                name={says}
                says={about}
                can={can}
                hotkey={i === out ? `${i + 1} Esc` : `${i + 1}`}
                onChoose={() => choose(i)}
              />
            ))}
          </div>
        )}
        <p role="status" class="aside">
          {!told && session.aside && <Says text={session.aside} />}
        </p>
      </div>
    </Modal>
  );
}

function Came({ lines }: { lines: readonly string[] }) {
  return (
    <ul class="came" aria-label={TALE_WORDS.came} data-testid="came">
      {lines.length === 0 && <li>{TALE_WORDS.nothing}</li>}
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
