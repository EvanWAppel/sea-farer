import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Found } from "../../app/storage";
import { testSeas } from "../../app/testing";
import { PLACE } from "../../content/place-words";
import { TEST_WORDS } from "../../content/test-games";
import { Twice } from "../Twice";
import { Ask } from "./Ask";

interface Props {
  /** What is where the test game is kept. Null if storage is blocked, and nothing is kept at all. */
  found: Found | null;
  /** Something under the pointer has changed, or is about to. */
  settle: () => void;
  /** Begin one, in place of whatever was there when that was asked. */
  onBegin: (was: Found | null, region?: number) => void;
  onResume: () => void;
  /** Delete the one there is, if it is still what was asked about. */
  onDelete: (was: Found) => void;
}

/**
 * Test games (D-080), where they are offered: the one there is, a new one in its place, and getting
 * rid of it.
 */
export function Tests({ found, settle, onBegin, onResume, onDelete }: Props) {
  /** What a new one would replace, while that is being asked about. */
  const [asking, setAsking] = useState<Found | null>(null);
  const [seas] = useState(testSeas);
  const [choosing, choose] = useState(false);
  const region = useRef<number | undefined>(undefined);
  const box = useRef<HTMLElement>(null);

  // The keyboard goes to the safe answer, and then back to what asked.
  const before = useRef(asking);
  useLayoutEffect(() => {
    if (before.current === asking) return;
    before.current = asking;
    const back = region.current === undefined ? ".begin-test" : `[data-sea="${region.current}"]`;
    box.current?.querySelector<HTMLElement>(asking ? ".ask [data-first]" : back)?.focus();
  }, [asking]);

  const ask = (next: Found | null) => {
    settle();
    setAsking(next);
  };
  const begin = (id?: number) => {
    region.current = id;
    if (found && found.is !== "empty") ask(found);
    else onBegin(found, id);
  };
  const nameOf = (what: Found) =>
    what.is === "game" ? PLACE.game(what.about) : TEST_WORDS.whatever;

  return (
    <section class="tests" aria-label={TEST_WORDS.title} ref={box}>
      <h2>{TEST_WORDS.title}</h2>
      <p class="about">{TEST_WORDS.about}</p>
      {found?.is === "bad" && <p class="bad">{TEST_WORDS.bad(found.why)}</p>}
      {asking ? (
        <Ask
          question={TEST_WORDS.replaceAsk(nameOf(asking))}
          yes={TEST_WORDS.replaceYes}
          onNo={() => ask(null)}
          onYes={() => {
            settle();
            setAsking(null);
            onBegin(asking, region.current);
          }}
        />
      ) : (
        <div class="main">
          {found?.is === "game" && (
            <button type="button" class="carry-on-test" onClick={onResume}>
              {TEST_WORDS.resume} <small>{PLACE.game(found.about)}</small>
            </button>
          )}
          <button type="button" class="begin-test" onClick={() => begin()}>
            {TEST_WORDS.begin}
          </button>
          <button type="button" aria-expanded={choosing} onClick={() => choose(!choosing)}>
            {TEST_WORDS.choose}
          </button>
          {choosing && (
            <div class="test-seas">
              {seas.map(({ id, name, distance }) => (
                <button type="button" key={id} data-sea={id} onClick={() => begin(id)}>
                  {name} <small>{distance}</small>
                </button>
              ))}
            </div>
          )}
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
