import { queueHere } from "../../app/queue";
import { compare } from "../../app/ships";
import { type Line, shelvesHere } from "../../app/workshop";
import { DRIVES } from "../../content/drives";
import { YARD } from "../../content/fleet-words";
import { HARBOUR_LEVELS, HARBOUR_SCREEN } from "../../content/harbour";
import { type Category, QUEUE_WORDS } from "../../content/levels";
import { LOCAL, LOCAL_WORDS } from "../../content/reasonable";
import { PORT } from "../../content/text";
import { hasBerth } from "../../sim/fleet";
import { levelOf } from "../../sim/harbour";
import { depotHere } from "../../sim/holdings";
import { atHome } from "../../sim/port";
import { HomeOffice } from "../empire/Buildings";
import { Tabs } from "../empire/Tabs";
import { Press } from "../Press";
import { SideBySide } from "./LaidUp";
import { Needs } from "./Needs";
import { Queue } from "./Queue";
import { Stores } from "./Stores";
import type { Section } from "./section";

export interface Props extends Section {
  /** Say what came of a press in the page's own line, where it is read out. */
  say: (text: string) => void;
  /**
   * Which of its tabs is open, or null for the first, and how to open another. Whoever holds the
   * harbour's screen keeps it, so that it is the same after a look at another page.
   */
  kind: Category | null;
  onKind: (kind: Category) => void;
}

/** The page the workshop's tabs turn, for the tabs to say so. */
const SHELF = "workshop-shelf";

/**
 * The workshop's one screen (T-W06, D-078): the stores across the top, what can be made here on the
 * left under tabs by kind, with boats and home's next level as two of them, and the one queue on the
 * right.
 */
export function Workshop(at: Props) {
  const { game, order, say, kind, onKind } = at;
  const shelves = shelvesHere(game);
  const shelf = shelves.find((s) => s.id === kind) ?? shelves[0];
  /**
   * Put one more on the queue, and say so. A refusal is said by whoever refused, in the words that
   * are beside the button already: so the order is given even when it is known to be refused.
   */
  const queue = (line: Line) => {
    const jobs = depotHere(game)?.jobs;
    const before = jobs?.length;
    order(line.order);
    const now = queueHere(game);
    const added = now?.items.at(-1);
    if (now && added && jobs?.length !== before) say(QUEUE_WORDS.queued(added.name, now.room));
  };
  return (
    <section aria-label={PORT.workshop} class="wide workshop">
      <div class="stores">
        <Stores game={game} order={order} />
      </div>
      <div class="bench">
        {shelf && (
          <section aria-label={QUEUE_WORDS.recipes} class="offer">
            <Tabs
              label={QUEUE_WORDS.recipes}
              tabs={shelves}
              at={shelf.id}
              controls={SHELF}
              onPick={onKind}
            />
            <div
              role="tabpanel"
              id={SHELF}
              aria-label={shelf.name}
              data-testid="shelf"
              key={shelf.id}
            >
              {shelf.id === "home" && <Stands game={game} />}
              {shelf.lines.length === 0 && <p data-testid="nothing">{emptyWords(at, shelf.id)}</p>}
              {shelf.id === "boats" && atHome(game) && (
                <details class="industry">
                  <summary>{LOCAL_WORDS.sale}</summary>
                  <p>{LOCAL_WORDS.ready}</p>
                  <div>
                    <button
                      type="button"
                      aria-disabled={!hasBerth(game, game.home) || game.coin < LOCAL.skiff.sail}
                      onClick={() => {
                        if (hasBerth(game, game.home) && game.coin >= LOCAL.skiff.sail)
                          order({ type: "buy-skiff", drive: "sail" });
                      }}
                    >
                      {LOCAL_WORDS.buy(DRIVES.sail.name, LOCAL.skiff.sail)}
                    </button>
                  </div>
                </details>
              )}
              <ul class="recipes">
                {shelf.lines.map((line) => (
                  <RecipeLine key={line.id} game={game} line={line} onQueue={() => queue(line)} />
                ))}
              </ul>
              {shelf.id === "home" && <HomeOffice game={game} order={order} />}
            </div>
          </section>
        )}
        <Queue {...at} />
      </div>
    </section>
  );
}

/** Under a tab with nothing to list: at home's last level that is for good, and elsewhere for now. */
const emptyWords = ({ game }: Section, tab: Category): string =>
  tab === "home" && game.harbour.level >= HARBOUR_LEVELS.length
    ? HARBOUR_SCREEN.top
    : QUEUE_WORDS.nothing;

/** What home is now, and what the crew makes of it, above the step up from it. */
function Stands({ game }: Pick<Section, "game">) {
  const { name, about } = levelOf(game);
  return (
    <>
      <p class="stands">
        <strong data-testid="level">{name}</strong>
        <span>{HARBOUR_SCREEN.levelOf(game.harbour.level, HARBOUR_LEVELS.length)}</span>
      </p>
      <p class="stands-about" data-testid="level-about">
        {about}
      </p>
    </>
  );
}

/** How the tests find a line: as they did when each kind had a page of its own. */
const KINDS = { craft: "recipe", "build-ship": "hull", refit: "refit" } as const;
const testIdOf = ({ id, order }: Line): string =>
  order.type === "improve" ? "improve" : `${KINDS[order.type]}-${id}`;

function RecipeLine({
  game,
  line,
  onQueue,
}: {
  game: Section["game"];
  line: Line;
  onQueue: () => void;
}) {
  const { name, about, have, notes, needs, days, spaces, locked, bar } = line;
  const why = `why-${testIdOf(line)}`;
  return (
    <li data-testid={testIdOf(line)} class={locked === null ? undefined : "locked"}>
      <div>
        <strong>{name}</strong>{" "}
        <small>
          {PORT.days(days)}, {QUEUE_WORDS.spaces(spaces)}
        </small>{" "}
        {have && <em>{have}</em>}
        <p>{about}</p>
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <Needs game={game} needs={needs} />
        {line.order.type === "build-ship" && (
          <details>
            <summary>{YARD.figures}</summary>
            <SideBySide rows={compare(game, { kind: line.order.hull, gear: [] })} />
            <p>{YARD.asBuilt}</p>
          </details>
        )}
        {bar && (
          <p class="bar-to" id={why} data-testid="bar">
            {bar}
          </p>
        )}
      </div>
      {locked === null ? (
        <Press
          label={QUEUE_WORDS.addOne(name)}
          {...(bar ? { about: why } : {})}
          can={bar === null}
          onPress={onQueue}
          onBarred={onQueue}
        >
          {QUEUE_WORDS.add}
        </Press>
      ) : (
        <em data-testid="locked">{QUEUE_WORDS.locked(locked)}</em>
      )}
    </li>
  );
}
