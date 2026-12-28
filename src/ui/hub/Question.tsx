import type { RefObject } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { answersFor } from "../../app/hub";
import { QUESTION } from "../../content/hub-words";
import { HUD } from "../../content/text";
import type { Command } from "../../sim/game";
import { Choice } from "../Choice";
import { Modal } from "../Modal";
import type { KeyTaker } from "../Sea";
import { ignoreRepeats, useSettle } from "../settle";
import { Works } from "./Works";

interface Props {
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  order: (command: Command) => void;
  onMenu: () => void;
}

/**
 * The machine asks what to do now. There is no closing this without an answer, only the menu, and as
 * there is no taking an answer back, it is asked for twice.
 */
export function Question({ keys, order, onMenu }: Props) {
  const answers = answersFor();
  /** The answer being asked about again, as a place in the list. */
  const [picked, pick] = useState<number | null>(null);
  const { settle, isSettling, ignoreSoon } = useSettle();
  const choices = useRef<HTMLDivElement>(null);
  const was = useRef(picked);
  const turnTo = (to: number | null) => {
    if (isSettling()) return;
    settle();
    pick(to);
  };
  // It comes up when a fight is put away, and so under whatever was pressed to do that.
  useLayoutEffect(settle, []);
  // The keyboard goes to the safe answer, and back to where it came from.
  useLayoutEffect(() => {
    if (was.current === picked) return;
    const at = picked === null ? (was.current ?? 0) : 0;
    choices.current?.querySelectorAll("button")[at]?.focus();
    was.current = picked;
  }, [picked]);
  useLayoutEffect(() => {
    keys.current = (e) => {
      // Without anything to go back from, this is for the menu.
      if (e.code === "Escape" && picked === null) return false;
      const at = Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] ?? 0) - 1;
      if (e.code !== "Escape" && !answers[at]) return false;
      if (e.repeat) return true;
      if (e.code === "Escape") turnTo(null);
      // The key that picks one doesn't also mean it.
      else if (picked === null) turnTo(at);
      return true;
    };
    return () => {
      keys.current = null;
    };
  });
  const answer = picked === null ? null : answers[picked];

  return (
    <Modal label={QUESTION.title} class="deep question" onClose={onMenu}>
      <button type="button" class="menu-of" onClick={onMenu}>
        {HUD.menu}
        {!answer && <kbd>Esc</kbd>}
      </button>
      <Works says={QUESTION.machine} />
      <div class="said-of" onClickCapture={ignoreSoon} onKeyDownCapture={ignoreRepeats}>
        <h2 tabIndex={-1} data-first>
          {QUESTION.title}
        </h2>
        {answer ? (
          <div aria-live="polite" data-testid="sure">
            <p>{QUESTION.sure(answer.name)}</p>
            <p>{answer.about}</p>
            <p>{answer.does}</p>
            <p>{QUESTION.once}</p>
          </div>
        ) : (
          <div data-testid="question">
            {QUESTION.text.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a grid everywhere */}
        <div class="choices" role="group" aria-label={QUESTION.answers} ref={choices}>
          {answer ? (
            <>
              <Choice key="keep" name={QUESTION.keep} hotkey="Esc" onChoose={() => turnTo(null)} />
              <Choice
                key="tell"
                name={QUESTION.tell}
                onChoose={() => order({ type: "answer-machine", answer: answer.id })}
              />
            </>
          ) : (
            answers.map(({ id, name, about, does }, i) => (
              <Choice
                key={id}
                name={name}
                says={`${about} ${does}`}
                hotkey={`${i + 1}`}
                onChoose={() => turnTo(i)}
              />
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
