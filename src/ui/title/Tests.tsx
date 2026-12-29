import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Found } from "../../app/storage";
import { PLACE } from "../../content/place-words";
import { TEST_WORDS } from "../../content/test-games";
import { Twice } from "../Twice";
import { Ask } from "./Ask";

interface Props {
  /** What is where the test game is kept. Null if storage is blocked, and nothing is kept at all. */
  found: Found | null;
  /** Whether the page has a planet's name to begin one with. If not, one is picked. */
  named: boolean;
  /** Something under the pointer has changed, or is about to. */
  settle: () => void;
  /** Begin one, in place of whatever was there when that was asked. */
  onBegin: (was: Found | null) => void;
  onResume: () => void;
  /** Delete the one there is, if it is still what was asked about. */
  onDelete: (was: Found) => void;
}

/**
 * Test games (D-080), where they are offered: the one there is, a new one in its place, and getting
 * rid of it.
 */
export function Tests({ found, named, settle, onBegin, onResume, onDelete }: Props) {
  /** What a new one would replace, while that is being asked about. */
  const [asking, setAsking] = useState<Found | null>(null);
  const box = useRef<HTMLElement>(null);

  // The keyboard goes to the safe answer, and then back to what asked.
  const before = useRef(asking);
  useLayoutEffect(() => {
    if (before.current === asking) return;
    before.current = asking;
    box.current?.querySelector<HTMLElement>(asking ? ".ask [data-first]" : ".begin-test")?.focus();
  }, [asking]);

  const ask = (next: Found | null) => {
    settle();
    setAsking(next);
  };
  const nameOf = (what: Found) =>
    what.is === "game" ? PLACE.game(what.about.seed, what.about.day) : TEST_WORDS.whatever;

  return (
    <section class="tests" aria-label={TEST_WORDS.title} ref={box}>
      <h2>{TEST_WORDS.title}</h2>
      <p class="about">{TEST_WORDS.about(named)}</p>
      {found?.is === "bad" && <p class="bad">{TEST_WORDS.bad(found.why)}</p>}
      {asking ? (
        <Ask
          question={TEST_WORDS.replaceAsk(nameOf(asking))}
          yes={TEST_WORDS.replaceYes}
          onNo={() => ask(null)}
          onYes={() => {
            settle();
            setAsking(null);
            onBegin(asking);
          }}
        />
      ) : (
        <div class="main">
          {found?.is === "game" && (
            <button type="button" class="carry-on-test" onClick={onResume}>
              {TEST_WORDS.resume} <small>{PLACE.game(found.about.seed, found.about.day)}</small>
            </button>
          )}
          <button
            type="button"
            class="begin-test"
            onClick={() => (found && found.is !== "empty" ? ask(found) : onBegin(found))}
          >
            {TEST_WORDS.begin}
          </button>
        </div>
      )}
      {found && found.is !== "empty" && !asking && (
        <Twice
          name={TEST_WORDS.delete}
          about={TEST_WORDS.deleteAsk(nameOf(found))}
          keep={PLACE.keep}
          sure={PLACE.deleteYes}
          onSure={() => onDelete(found)}
        >
          {(askTwice) => (
            <button
              type="button"
              class="delete-test"
              onClick={() => {
                settle();
                askTwice();
              }}
            >
              {TEST_WORDS.delete}
            </button>
          )}
        </Twice>
      )}
    </section>
  );
}
