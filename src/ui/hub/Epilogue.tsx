import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";
import { accountOf } from "../../app/account";
import { hubReport } from "../../app/hub";
import { EPILOGUE } from "../../content/hub-words";
import type { Game } from "../../sim/game";
import { Choice } from "../Choice";
import { Modal } from "../Modal";
import type { KeyTaker } from "../Sea";
import { ignoreRepeats, useSettle } from "../settle";
import { Works } from "./Works";

interface Props {
  game: Game;
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  onClose: () => void;
}

/** What came of the answer, and of everything before it. Then there is a planet to go on sailing on. */
export function Epilogue({ game, keys, onClose }: Props) {
  const { settled } = hubReport(game);
  if (!settled) throw new Error("nothing has been settled");
  const { id, name, does, epilogue } = settled;
  const { settle, isSettling, ignoreSoon } = useSettle();
  // It comes up in the place of the question, under whatever was pressed to answer it.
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
    <Modal label={EPILOGUE.titles[id]} class="deep epilogue" onClose={onClose}>
      <Works says={name} />
      <div
        class="said-of"
        data-answer={id}
        onClickCapture={ignoreSoon}
        onKeyDownCapture={ignoreRepeats}
      >
        <h2 tabIndex={-1} data-first>
          {EPILOGUE.titles[id]}
        </h2>
        <p data-testid="epilogue">{epilogue}</p>
        <p>
          <em>{does}</em>
        </p>
        <section aria-label={EPILOGUE.account}>
          <h3>{EPILOGUE.account}</h3>
          <dl data-testid="account">
            {accountOf(game).map(({ label, says }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{says}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Choice name={EPILOGUE.sail} hotkey="Esc" onChoose={onClose} />
      </div>
    </Modal>
  );
}
