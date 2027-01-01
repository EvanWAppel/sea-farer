import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { escortWords, idleWords, orderBar, patrolsFor, raidsFor } from "../../app/captains";
import { officialName } from "../../app/places";
import { shortOf } from "../../app/powers";
import { listed } from "../../app/words";
import { CAPTAIN_WORDS, ORDERING } from "../../content/captain-words";
import type { OrderKind } from "../../content/captains";
import { inside } from "../../content/empire-words";
import type { Captain, Game, Order } from "../../sim/state";
import { Choice } from "../Choice";

interface Props {
  game: Game;
  captain: Captain;
  /** How many orders have been given here, any of which can have changed what is offered. */
  orders: number;
  onOrder: (order: Order | null) => void;
  /** What is under the pointer, and under the keyboard, is about to be something else. */
  settle: () => void;
}

/** The kinds of order that take some choosing. An escort only needs telling. */
type Page = Exclude<OrderKind, "escort" | "supply">;

/** What a captain can be told to do. Each says what it would come to, and the usual one is ready to give. */
export function Ordering({ game, captain, orders, onOrder, settle }: Props) {
  const [page, setPage] = useState<Page | null>(null);
  const turnTo = (next: Page | null) => {
    settle();
    setPage(next);
  };
  const box = useRef<HTMLElement>(null);
  const was = useRef(page);
  // The keyboard goes to the likeliest answer, and back to what is now so.
  useEffect(() => {
    if (was.current !== page) {
      const pressed = page ? null : box.current?.querySelector<HTMLElement>("[aria-pressed=true]");
      (pressed ?? box.current?.querySelector("button"))?.focus();
    }
    was.current = page;
  }, [page]);
  const give = (order: Order | null) => {
    turnTo(null);
    onOrder(order);
  };
  const { leg, island } = captain;
  const bar = orderBar(captain);
  return (
    <section class="ordering" aria-label={ORDERING.title} ref={box}>
      <h3>{page ? CAPTAIN_WORDS.orders[page] : ORDERING.title}</h3>
      {leg && captain.order?.kind !== "escort" && (
        <p>{ORDERING.after(inside(officialName(game, island)))}</p>
      )}
      {bar && <p class="alarm">{bar}</p>}
      {page === null && (
        <Kinds
          game={game}
          captain={captain}
          willing={bar === null}
          orders={orders}
          onOrder={give}
          onPage={turnTo}
        />
      )}
      {page === "patrol" && (
        <div class="choices one">
          {patrolsFor(game, captain).map(({ region, name, says, raids }) => (
            <Choice
              key={region}
              name={ORDERING.patrol.name(name)}
              says={[says, ...raids].join(" ")}
              onChoose={() => give({ kind: "patrol", region })}
            />
          ))}
        </div>
      )}
      {page === "raid" && (
        <div class="choices one">
          {raidsFor(game, captain).map(({ on, name, target, says, can }) => (
            <Choice
              key={on}
              name={name}
              says={`${target}. ${says}`}
              can={can}
              kind="harm"
              onChoose={() => give({ kind: "raid", on })}
            />
          ))}
        </div>
      )}
      {page && (
        <button type="button" onClick={() => turnTo(null)}>
          {ORDERING.never}
        </button>
      )}
    </section>
  );
}

function Kinds(props: Omit<Props, "settle"> & { willing: boolean; onPage: (page: Page) => void }) {
  const { game, captain, willing, orders, onOrder, onPage } = props;
  const { patrol, escort, raid } = useMemo(() => {
    const [region] = patrolsFor(game, captain);
    const foes = game.powers.filter((p) => p.terms.kind === "war").map((p) => shortOf(p.id));
    return {
      patrol: {
        says: region ? ORDERING.patrol.about(region.name) : ORDERING.patrol.nowhere,
        can: willing && region !== undefined,
      },
      escort: { says: escortWords(game, captain), can: willing },
      raid: {
        says: foes.length > 0 ? ORDERING.raid.about(listed(foes)) : ORDERING.raid.peace,
        can: willing && foes.length > 0,
      },
    };
  }, [game, captain, willing, orders]);
  // Nothing is lit up for somebody who isn't doing it any more.
  const is = (kind: OrderKind | undefined) => willing && captain.order?.kind === kind;
  const { orders: names } = CAPTAIN_WORDS;
  return (
    <div class="choices">
      <Choice
        name={names.patrol}
        {...patrol}
        pressed={is("patrol")}
        onChoose={() => onPage("patrol")}
      />
      <Choice
        name={names.escort}
        {...escort}
        pressed={is("escort")}
        onChoose={() => onOrder({ kind: "escort" })}
      />
      <Choice
        name={names.raid}
        kind="harm"
        {...raid}
        pressed={is("raid")}
        onChoose={() => onPage("raid")}
      />
      <Choice
        name={ORDERING.idle.name}
        says={idleWords(captain)}
        can={willing}
        pressed={is(undefined)}
        onChoose={() => onOrder(null)}
      />
    </div>
  );
}
