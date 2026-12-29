import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  ALL_PLACES,
  copyPlace,
  downloadPlace,
  emptyPlace,
  type Found,
  firstEmpty,
  isFull,
  lastPlayed,
  lookAt,
  onMoved,
  openPlace,
  type Place,
  type Slot,
  TEST_PLACE,
} from "../app/storage";
import { offersTests } from "../app/testing";
import { DRIVES, STARTERS, type StarterId } from "../content/drives";
import { HELP } from "../content/lessons";
import { PLACE } from "../content/place-words";
import { SETTINGS } from "../content/settings-words";
import { TEST_WORDS } from "../content/test-games";
import { SEED_WORDS, TITLE } from "../content/text";
import { PLACES, SEED_LENGTH } from "../content/tuning";
import { VERSION } from "../content/version";
import { type Game, newGame } from "../sim/game";
import { parseSave, SaveError } from "../sim/save";
import { Help } from "./lessons/Help";
import { Settings } from "./settings/Settings";
import { ignoreRepeats, useSettle } from "./settle";
import { Kept } from "./title/Kept";
import { OpenFile } from "./title/OpenFile";
import { Tests } from "./title/Tests";
import "./title/title.css";
import { paper } from "./paper";

function anySeed(): string {
  const pick = (words: readonly string[]) => words[Math.floor(Math.random() * words.length)];
  return `${pick(SEED_WORDS.first)} ${pick(SEED_WORDS.last)}`;
}

/**
 * What is in every place, which to go on with, and where a new one goes. Where test games are
 * offered, what is kept of the one there is as well. Null if storage is blocked.
 */
function lookRound(tests: boolean) {
  try {
    return {
      found: ALL_PLACES.map((place) => ({ place, found: lookAt(place) })),
      last: lastPlayed(),
      spare: firstEmpty(),
      test: tests ? lookAt(TEST_PLACE) : null,
    };
  } catch (error) {
    console.warn("storage is blocked", error);
    return null;
  }
}

/** Whether nothing has been saved there since. One that has got further is more than was asked about. */
const isSame = (a: Found, b: Found) => JSON.stringify(a) === JSON.stringify(b);

interface Props {
  /** Where the game that was just left is kept, if one was. */
  left: Slot | null;
  /** Without anywhere to keep it, it can't be saved. */
  onPlay: (game: Game, slot: Slot | null) => void;
}

export function Title({ left, onPlay }: Props) {
  const [seed, setSeed] = useState(useMemo(anySeed, []));
  const [drive, setDrive] = useState<StarterId>("sail");
  /** Whether this copy of the page offers test games: the dev server, or `?test` on the address. */
  const [tests] = useState(() => offersTests(import.meta.env.DEV, window.location.search));
  const [all, setAll] = useState(() => lookRound(tests));
  const [problem, setProblem] = useState<string | null>(all ? null : TITLE.noStorage);
  /** Something that went as it should, for whoever can't see that it did. */
  const [done, setDone] = useState("");
  const [setting, set] = useState(false);
  const settling = useSettle();
  const page = useRef<HTMLElement>(null);
  const [helping, help] = useState(false);

  const look = () => setAll(lookRound(tests));
  const blocked = all === null;
  useEffect(() => (blocked ? undefined : onMoved(look)), [blocked]);

  const focus = (...ways: string[]) => {
    for (const way of ways) {
      const at = page.current?.querySelector<HTMLElement>(way);
      if (at) return at.focus();
    }
  };
  // Where the player just was, or else what they most likely came for.
  useLayoutEffect(() => {
    if (left === null) focus(".continue");
    else if (left === TEST_PLACE) focus(".carry-on-test", ".begin-test", ".continue");
    else focus(`[data-place="${left}"] .play`, ".continue", "form input");
  }, []);
  // The buttons of a game that was deleted have gone, once the page is drawn again. This is where
  // the keyboard goes then.
  const gone = useRef<string[] | null>(null);
  useLayoutEffect(() => {
    if (gone.current) focus(...gone.current);
    gone.current = null;
  }, [all]);

  /** Show a save's own explanation; let anything unexpected surface as the bug it is. */
  const attempt = (open: () => void) => {
    setProblem(null);
    setDone("");
    try {
      open();
    } catch (error) {
      if (!(error instanceof SaveError)) throw error;
      console.warn(error);
      setProblem(error.message);
    }
  };

  const play = (slot: Slot) => attempt(() => onPlay(openPlace(slot), slot));

  /** Another tab can have filled the place since this page was drawn, so look again before going there. */
  const begin = (game: Game) => {
    if (blocked) return onPlay(game, null);
    const place = firstEmpty();
    if (place !== null) return onPlay(game, place);
    look();
    setProblem(PLACE.full(PLACES));
  };

  /** Do something there is no undoing to a place, if it still has in it what the player saw there. */
  const settleOn = (slot: Slot, was: Found, act: () => void) => {
    if (isSame(lookAt(slot), was)) return act();
    look();
    setProblem(slot === TEST_PLACE ? TEST_WORDS.changed : PLACE.changed);
  };

  const copy = (from: Place, to: Place) =>
    attempt(() => {
      try {
        settleOn(to, { is: "empty" }, () => {
          copyPlace(from, to);
          setDone(PLACE.copied(from, to));
        });
      } catch (error) {
        if (!isFull(error)) throw error;
        console.warn(error);
        setProblem(PLACE.noRoom);
      }
      look();
    });

  const remove = (place: Place, was: Found) =>
    attempt(() =>
      settleOn(place, was, () => {
        emptyPlace(place);
        look();
        setDone(PLACE.deleted(place));
        gone.current = [".continue", "form input"];
      }),
    );

  const last = all?.found.find(({ place }) => place === all.last);
  const isAnyKept = all?.found.some(({ found }) => found.is !== "empty");
  const spare = all?.spare ?? null;
  /** Whether there is somewhere to name a planet. With every place taken there isn't. */
  const named = blocked || spare !== null;

  /**
   * A test game is kept where the test game is, in place of the one that was there, and nowhere
   * else. Its planet is the one named on the page, or with nowhere to name one, any.
   */
  const beginTest = (was: Found | null) =>
    attempt(() => {
      const game = newGame((named && seed.trim()) || anySeed(), named ? drive : "sail", true);
      if (was === null) return onPlay(game, null);
      settleOn(TEST_PLACE, was, () => onPlay(game, TEST_PLACE));
    });

  /** The test game goes, if it is still the one that was asked about. No place is touched. */
  const removeTest = (was: Found) =>
    attempt(() => {
      // The second half of a double click would begin another.
      settling.settle();
      settleOn(TEST_PLACE, was, () => {
        emptyPlace(TEST_PLACE);
        look();
        setDone(TEST_WORDS.deleted);
        gone.current = [".begin-test"];
      });
    });

  return (
    <main
      class="title"
      ref={page}
      onClickCapture={(e) => {
        // The second half of a double click was meant for what isn't there any more.
        if (!settling.isSettling()) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <h1>{TITLE.name}</h1>
      <p class="tagline">{TITLE.tagline}</p>
      {last?.found.is === "game" && (
        <button type="button" class="primary continue" onClick={() => play(last.place)}>
          {TITLE.resume} <small>{PLACE.game(last.found.about.seed, last.found.about.day)}</small>
        </button>
      )}
      {problem && (
        <p class="paper" style={paper("problem")} role="alert">
          {problem}
        </p>
      )}
      <p class="paper" style={paper("done")} role="status">
        {done}
      </p>
      <div class="choices">
        {all && isAnyKept && (
          <section
            class="games paper"
            style={paper("games")}
            aria-label={PLACE.title}
            onKeyDownCapture={ignoreRepeats}
          >
            <h2>{PLACE.title}</h2>
            <ul>
              {all.found.map(({ place, found }) =>
                found.is === "empty" ? (
                  <li key={place} data-place={place}>
                    <span class="number">{PLACE.name(place)}</span>
                    <p class="about">{PLACE.empty}</p>
                  </li>
                ) : (
                  <Kept
                    key={place}
                    place={place}
                    found={found}
                    spare={spare}
                    settle={settling.settle}
                    onPlay={() => play(place)}
                    onCopy={(to) => copy(place, to)}
                    onExport={() => downloadPlace(place)}
                    onRead={(text, then) => attempt(() => then(parseSave(text)))}
                    onDelete={(was) => remove(place, was)}
                    onReplace={(was, by) =>
                      attempt(() => settleOn(place, was, () => onPlay(by, place)))
                    }
                  />
                ),
              )}
            </ul>
          </section>
        )}
        <div class={isAnyKept ? "begin paper" : "begin"} style={paper("begin")}>
          {named ? (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  attempt(() => begin(newGame(seed.trim() || anySeed(), drive)));
                }}
              >
                <label>
                  {TITLE.seed}
                  <input
                    type="text"
                    value={seed}
                    maxLength={SEED_LENGTH}
                    onInput={(e) => setSeed(e.currentTarget.value)}
                  />
                </label>
                <small>
                  {TITLE.seedHint}
                  {isAnyKept && spare !== null && ` ${PLACE.goesIn(spare)}`}
                </small>
                <fieldset class="drives">
                  <legend>{TITLE.drive}</legend>
                  {STARTERS.map((id) => (
                    <label key={id}>
                      <input
                        type="radio"
                        name="drive"
                        value={id}
                        checked={drive === id}
                        onChange={() => setDrive(id)}
                      />
                      <span>
                        <strong>{DRIVES[id].name}</strong> <small>{TITLE.drives[id]}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <button type="submit" class={last ? "" : "primary"}>
                  {TITLE.start}
                </button>
              </form>
              <OpenFile
                name={TITLE.open}
                onOpen={(text) => attempt(() => begin(parseSave(text)))}
              />
            </>
          ) : (
            <>
              <p>{PLACE.full(PLACES)}</p>
              <p>{PLACE.fullOpen}</p>
            </>
          )}
          {all && !isAnyKept && <small>{PLACE.allEmpty(PLACES)}</small>}
          <div class="also">
            <button type="button" onClick={() => set(true)}>
              {SETTINGS.title}
            </button>
            <button type="button" onClick={() => help(true)}>
              {HELP.title}
            </button>
          </div>
          <p class="version">{TITLE.version(VERSION)}</p>
        </div>
      </div>
      {tests && (
        <Tests
          found={all?.test ?? null}
          named={named}
          settle={settling.settle}
          onBegin={beginTest}
          onResume={() => play(TEST_PLACE)}
          onDelete={removeTest}
        />
      )}
      {helping && <Help taught={null} onClose={() => help(false)} />}
      {setting && <Settings onClose={() => set(false)} />}
    </main>
  );
}
