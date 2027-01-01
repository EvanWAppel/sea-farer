import { useRef, useState } from "preact/hooks";
import { everythingAshore } from "../../app/dealing";
import { bunkerWords } from "../../app/drives";
import { ASHORE } from "../../content/empire-words";
import { GOOD_IDS, GOODS, type Good } from "../../content/goods";
import { SUPPLY } from "../../content/holdings";
import { NETWORK } from "../../content/network";
import { LOCAL, LOCAL_WORDS } from "../../content/reasonable";
import { SITE_KINDS } from "../../content/sites";
import { PORT, SHIP } from "../../content/text";
import { bunker, capacity, cargoWeight, diesel, rations, roomFor } from "../../sim/cargo";
import { type Depot, depotHere } from "../../sim/holdings";
import { localIsland } from "../../sim/industry";
import { toHand } from "../../sim/port";
import { Bar } from "../Condition";
import { Icon } from "../Icon";
import { Press } from "../Press";
import { IslandWorks } from "./IslandWorks";
import { EVERYTHING, type Section } from "./section";

/** The buttons to a good, in the order they are in: one and all ashore, then one and all aboard. */
const WAYS = [
  { way: "store", amount: 1 },
  { way: "store", amount: EVERYTHING },
  { way: "load", amount: 1 },
  { way: "load", amount: EVERYTHING },
] as const;

/** Where each key takes the keyboard from the button it is on, by its place among them all. */
const KEYS: Record<string, (at: number) => number> = {
  ArrowRight: (at) => (at % WAYS.length < WAYS.length - 1 ? at + 1 : at),
  ArrowLeft: (at) => (at % WAYS.length > 0 ? at - 1 : at),
  ArrowDown: (at) => at + WAYS.length,
  ArrowUp: (at) => at - WAYS.length,
  Home: (at) => at - (at % WAYS.length),
  End: (at) => at - (at % WAYS.length) + WAYS.length - 1,
};

/** At home or on an island of yours: moving things between the hold and the shelves. */
export function Stores({ game, order }: Section) {
  const { hold } = game.ship;
  const fuel = bunker(game.ship);
  const depot = depotHere(game);
  if (!depot) throw new Error("there are no stores here");
  const { stores, room } = depot;
  const works = game.industry.find((w) => w.island === depot.island);
  const sites = game.world.sites.filter((s) => s.known && s.island === depot.island);
  const rows = GOOD_IDS.filter(
    (g) =>
      toHand(game, g) > 0 ||
      works?.collectors.some((c) => "good" in c && c.good === g) ||
      sites.some(
        (s) =>
          SITE_KINDS[s.kind].good === g &&
          works?.collectors.some((c) => "site" in c && c.site === s.id),
      ),
  );
  const cargo = everythingAshore(game);
  const food = cargo.find(([good]) => good === "provisions")?.[1] ?? 0;
  const stays = depot.holding ? hold.provisions - food : 0;
  /**
   * The lists are one stop for the Tab key, and the arrow keys go from button to button in them, as
   * in any grid. This is the one button that Tab stops at: whichever the keyboard was on last.
   */
  const [stop, setStop] = useState(0);
  const halves = useRef<HTMLDivElement>(null);
  /** The buttons of the lists, in order: four to a good, and the goods as they are listed. */
  const buttons = () => [...(halves.current?.querySelectorAll<HTMLElement>("button") ?? [])];
  const last = rows.length * WAYS.length - 1;
  // Two lists, to go side by side where there is room: the first is the longer.
  const half = Math.ceil(rows.length / 2);
  const most = (good: Good, way: "store" | "load") =>
    way === "store"
      ? Math.min(hold[good], Math.max(0, room - stores[good]))
      : Math.min(stores[good], roomFor(game, good));
  return (
    <section aria-label={PORT.goods} class="goods">
      <div class="hold-line">
        <h3>
          {PORT.goods}
          {stores === game.stores && <> · {NETWORK.shared}</>}
        </h3>
        <Industry game={game} order={order} depot={depot} />
        <p>
          <Icon name="hold" /> {SHIP.hold}: {cargoWeight(game.ship)} / {capacity(game)}{" "}
          <Press
            can={cargo.length > 0}
            onPress={() => {
              for (const [good, amount] of cargo) order({ type: "store", good, amount });
            }}
          >
            {PORT.allAshore}
          </Press>
        </p>
        <p>
          <Icon name="food" /> {GOODS.provisions.name} · {rations(game.ship)} / {LOCAL.provisions}
          {game.ship.drive === "diesel" && (
            <>
              {" "}
              · {GOODS.oil.name} {diesel(game.ship)} / {LOCAL.fuel}
            </>
          )}
        </p>
      </div>
      {game.ship.drive === "steam" && (
        <p>
          {LOCAL_WORDS.bunker} · {fuel.coal + fuel.bitumen + fuel.timber} / {LOCAL.fuel} ·{" "}
          {bunkerWords(fuel)}
          <Bar spot="gauge" share={(fuel.coal + fuel.bitumen + fuel.timber) / LOCAL.fuel} />
        </p>
      )}
      {stays > 0 && <p data-testid="stays">{ASHORE.stays(stays)}</p>}

      {rows.length === 0 ? (
        <p>{PORT.noGoods}</p>
      ) : (
        <div class="halves" ref={halves}>
          {[rows.slice(0, half), rows.slice(half)].map(
            (goods) =>
              goods.length > 0 && (
                <table
                  // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: its cells hold buttons, and the arrow keys go from one to the next
                  role="grid"
                  aria-label={PORT.goods}
                  key={goods[0]}
                  onFocusIn={(e) => {
                    const at = buttons().indexOf(e.target as HTMLElement);
                    if (at >= 0) setStop(at);
                  }}
                  onKeyDown={(e) => {
                    const all = buttons();
                    const at = all.indexOf(e.target as HTMLElement);
                    const to = at < 0 ? undefined : KEYS[e.key]?.(at);
                    if (to === undefined) return;
                    // The key is the grid's, even where there is nowhere further to go.
                    e.preventDefault();
                    (to === at ? beside(all, at, e.key, half) : all[to])?.focus();
                  }}
                >
                  <thead>
                    <tr>
                      <th scope="col">{PORT.good}</th>
                      <th scope="col" colSpan={2}>
                        {PORT.aboard}
                      </th>
                      <th scope="col" colSpan={2}>
                        {PORT.stores}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {goods.map((good) => {
                      const first = rows.indexOf(good) * WAYS.length;
                      const moves = WAYS.map(({ way, amount }, i) => (
                        <Move
                          key={`${way} ${amount}`}
                          good={good}
                          way={way}
                          all={amount === EVERYTHING}
                          can={most(good, way) > 0}
                          stop={first + i === Math.min(stop, last)}
                          onPress={() => order({ type: way, good, amount })}
                        />
                      ));
                      return (
                        <tr key={good}>
                          <th scope="row">{GOODS[good].name}</th>
                          <td class="count">{hold[good]}</td>
                          <td>
                            <span class="move">{moves.slice(0, 2)}</span>
                          </td>
                          <td class="count" data-testid={`stores-${good}`}>
                            {stores[good]}
                            <Bar share={stores[good] / room} alarm={stores[good] >= room} />
                          </td>
                          <td>
                            <span class="move">{moves.slice(2)}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ),
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Past the end of a good's own buttons: the nearest button of the good beside it, where the two
 * lists are side by side and there is one on the same line.
 */
function beside(
  buttons: readonly HTMLElement[],
  at: number,
  key: string,
  half: number,
): HTMLElement | undefined {
  // From the last button of a good to the first of the good that many further on, or back.
  const across = (half - 1) * WAYS.length + 1;
  const by = key === "ArrowRight" ? across : key === "ArrowLeft" ? -across : 0;
  const [from, to] = [buttons[at], buttons[at + by]];
  if (by === 0 || !from || !to) return undefined;
  const level = Math.abs(from.getBoundingClientRect().top - to.getBoundingClientRect().top) < 2;
  return level ? to : undefined;
}

interface MoveProps {
  good: Good;
  way: "store" | "load";
  /** All there is room for, or one. */
  all: boolean;
  can: boolean;
  /** Whether it is the one the Tab key stops at. */
  stop: boolean;
  onPress: () => void;
}

/** A button that moves one or all of a good, one way. */
function Move({ good, way, all, can, stop, onPress }: MoveProps) {
  const where = way === "store" ? PORT.ashore : PORT.take;
  const label = all ? PORT.all : PORT.one;
  return (
    <Press can={can} stop={stop} label={`${where}: ${label} ${GOODS[good].name}`} onPress={onPress}>
      {way === "store" ? `${label} →` : `← ${label}`}
    </Press>
  );
}

export function Industry({ game, order, depot }: Section & { depot: Depot }) {
  const { stores, room } = depot;
  const works = game.industry.find((w) => w.island === depot.island);
  const sites = game.world.sites.filter((s) => s.known && s.island === depot.island);
  return (
    <details class="industry">
      <summary>
        {LOCAL_WORDS.stores} · {ASHORE.room(room)}
      </summary>
      <p>{LOCAL_WORDS.build}</p>
      <div>
        <button
          type="button"
          aria-disabled={game.coin < LOCAL.warehouse}
          onClick={() => {
            if (game.coin >= LOCAL.warehouse) order({ type: "warehouse", island: depot.island });
          }}
        >
          {LOCAL_WORDS.warehouse(SUPPLY.storehouse - SUPPLY.room)}
        </button>
        {sites.map((site) => {
          const name = GOODS[SITE_KINDS[site.kind].good].name;
          return works?.collectors.some((c) => "site" in c && c.site === site.id) ? (
            <span key={site.id}>
              {LOCAL_WORDS.works(name)}{" "}
              {stores[SITE_KINDS[site.kind].good] >= room && LOCAL_WORDS.full}
            </span>
          ) : (
            <button
              type="button"
              key={site.id}
              aria-disabled={game.coin < LOCAL.collector}
              onClick={() => {
                if (game.coin >= LOCAL.collector)
                  order({ type: "collector", island: depot.island, site: site.id });
              }}
            >
              {LOCAL_WORDS.collector(name)}
            </button>
          );
        })}
      </div>
      {localIsland(game, depot.island) && <IslandWorks game={game} order={order} depot={depot} />}
    </details>
  );
}
