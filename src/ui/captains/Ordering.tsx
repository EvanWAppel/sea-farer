import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  escortWords,
  idleWords,
  orderBar,
  type PlaceReport,
  patrolsFor,
  placesFor,
  raidsFor,
  runWords,
  suggested,
  suggestionWords,
} from "../../app/captains";
import { officialName } from "../../app/places";
import { shortOf } from "../../app/powers";
import { listed } from "../../app/words";
import { CAPTAIN_WORDS, ORDERING } from "../../content/captain-words";
import type { OrderKind } from "../../content/captains";
import { inside } from "../../content/empire-words";
import { GOOD_IDS, GOODS, type Good } from "../../content/goods";
import { LOCAL_WORDS } from "../../content/reasonable";
import { slotsFor } from "../../sim/manifest";
import type { Captain, Game, Order } from "../../sim/state";
import { Choice } from "../Choice";
import { Listbox } from "../Listbox";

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
type Page = Exclude<OrderKind, "escort">;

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
      {page === "supply" && <Supply game={game} captain={captain} onOrder={give} />}
      {page === "patrol" && (
        <div class="choices one">
          {patrolsFor(game, captain).map(({ region, name, says, raids }, i) => (
            <Choice
              key={region}
              name={ORDERING.patrol.name(name)}
              says={[says, ...raids].join(" ")}
              primary={i === 0}
              onChoose={() => give({ kind: "patrol", region })}
            />
          ))}
        </div>
      )}
      {page === "raid" && (
        <div class="choices one">
          {raidsFor(game, captain).map(({ on, name, target, says, can }, i) => (
            <Choice
              key={on}
              name={name}
              says={`${target}. ${says}`}
              can={can}
              primary={i === 0}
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
  const { supply, patrol, escort, raid } = useMemo(() => {
    const run = suggested(game, captain);
    const [region] = patrolsFor(game, captain);
    const foes = game.powers.filter((p) => p.terms.kind === "war").map((p) => shortOf(p.id));
    return {
      supply: { says: suggestionWords(game, run), can: willing && run !== null },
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
        name={names.supply}
        {...supply}
        pressed={is("supply")}
        onChoose={() => onPage("supply")}
      />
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
      <Choice name={names.raid} {...raid} pressed={is("raid")} onChoose={() => onPage("raid")} />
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

/** Two ends picked from the player's islands, with the likeliest two picked already. */
function Supply({ game, captain, onOrder }: Omit<Props, "orders" | "settle">) {
  const [named, setNamed] = useState(false);
  const [cargo, setCargo] = useState<{ out: (Good | "")[]; back: (Good | "")[] }>({
    out: ["timber"],
    back: [],
  });
  const slots = slotsFor(game);
  const manifest = {
    out: cargo.out.filter((g): g is Good => g !== ""),
    back: cargo.back.filter((g): g is Good => g !== ""),
  };
  const [run, setRun] = useState(() => {
    const first = suggested(game, captain);
    if (!first) throw new Error("there is nowhere to carry anything");
    return first;
  });
  const places = useMemo(() => placesFor(game, captain, run), [game, captain, run]);
  const { name, says, can, warns } = runWords(game, captain, run);
  /** Picking the other end turns the run round. */
  const pick = (end: "from" | "to", island: number) => {
    const { from, to } = run;
    if (end === "from") setRun({ from: island, to: island === to ? from : to });
    else setRun({ from: island === from ? to : from, to: island });
  };
  const ends = [
    ["from", ORDERING.supply.from],
    ["to", ORDERING.supply.to],
  ] as const;
  return (
    <>
      <Choice
        name={name}
        says={named ? LOCAL_WORDS.later : [says, warns].filter(Boolean).join(" ")}
        can={can && (!named || manifest.out.length > 0)}
        primary
        onChoose={() => onOrder({ kind: "supply", ...run, ...(named ? { cargo: manifest } : {}) })}
      />
      <label>
        <input
          type="checkbox"
          checked={named}
          onChange={(e) => setNamed(e.currentTarget.checked)}
        />{" "}
        {LOCAL_WORDS.route}
      </label>
      {named && (
        <div class="freight">
          {(["out", "back"] as const).map((leg) => (
            <fieldset key={leg}>
              <legend>{LOCAL_WORDS.legs[leg]}</legend>
              {Array.from({ length: slots }, (_, i) => (
                <select
                  key={i}
                  aria-label={`${LOCAL_WORDS.legs[leg]} ${i + 1}`}
                  value={cargo[leg][i] ?? ""}
                  onChange={(e) => {
                    const list = [...cargo[leg]];
                    list[i] = e.currentTarget.value as Good | "";
                    setCargo({ ...cargo, [leg]: list });
                  }}
                >
                  <option value="">{LOCAL_WORDS.none}</option>
                  {GOOD_IDS.map((g) => (
                    <option
                      key={g}
                      value={g}
                      disabled={cargo[leg].includes(g) && cargo[leg][i] !== g}
                    >
                      {GOODS[g].name}
                    </option>
                  ))}
                </select>
              ))}
            </fieldset>
          ))}
        </div>
      )}
      <div class="ends">
        {ends.map(([end, label]) => (
          <div key={end}>
            <h4>{label}</h4>
            <Listbox
              label={label}
              groups={[
                {
                  options: places[end].map((place) => ({
                    id: place.island,
                    testId: `${end}-${place.island}`,
                    children: <Place place={place} end={end} />,
                  })),
                },
              ]}
              picked={run[end]}
              onPick={(island) => pick(end, island)}
            />
          </div>
        ))}
      </div>
    </>
  );
}

/** An island as one end of a run: what matters is what it can spare, or what it is short of. */
function Place({ place, end }: { place: PlaceReport; end: "from" | "to" }) {
  const { name, has, lacks, food, far } = place;
  return (
    <>
      <strong>{name}</strong>
      <small>{far}</small>
      <small>{end === "from" ? has : lacks}</small>
      <small>{end === "from" ? lacks : has}</small>
      {food && <small>{food}</small>}
    </>
  );
}
