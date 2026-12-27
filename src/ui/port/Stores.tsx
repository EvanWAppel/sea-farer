import { everythingAshore } from "../../app/dealing";
import { ASHORE } from "../../content/empire-words";
import { GOOD_IDS, GOODS, type Good } from "../../content/goods";
import { PORT, SHIP } from "../../content/text";
import { capacity, roomFor, weightOf } from "../../sim/cargo";
import { depotHere } from "../../sim/holdings";
import { toHand } from "../../sim/port";
import { EVERYTHING, type Section } from "./section";

/** At home or on an island of yours: moving things between the hold and the shelves. */
export function Stores({ game, order }: Section) {
  const { hold } = game.ship;
  const depot = depotHere(game);
  if (!depot) throw new Error("there are no stores here");
  const { stores, room } = depot;
  const rows = GOOD_IDS.filter((g) => toHand(game, g) > 0);
  const cargo = everythingAshore(game);
  const food = cargo.find(([good]) => good === "provisions")?.[1] ?? 0;
  const stays = depot.holding ? hold.provisions - food : 0;
  return (
    <section aria-label={PORT.goods}>
      <h3>{PORT.goods}</h3>
      <p>
        {SHIP.hold}: {weightOf(hold)} / {capacity(game)}{" "}
        <button
          type="button"
          disabled={cargo.length === 0}
          onClick={() => {
            for (const [good, amount] of cargo) order({ type: "store", good, amount });
          }}
        >
          {PORT.allAshore}
        </button>
      </p>
      {stays > 0 && <p data-testid="stays">{ASHORE.stays(stays)}</p>}
      {Number.isFinite(room) && <p>{ASHORE.room(room)}</p>}
      {rows.length === 0 ? (
        <p>{PORT.noGoods}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th />
              <th>{PORT.aboard}</th>
              <th />
              <th>{PORT.stores}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((good) => (
              <tr key={good}>
                <th scope="row">{GOODS[good].name}</th>
                <td>{hold[good]}</td>
                <td>
                  <Move
                    way="store"
                    good={good}
                    order={order}
                    most={Math.min(hold[good], room - stores[good])}
                  />
                </td>
                <td data-testid={`stores-${good}`}>{stores[good]}</td>
                <td>
                  <Move
                    way="load"
                    good={good}
                    order={order}
                    most={Math.min(stores[good], roomFor(game, good))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Buttons that move one or all of a good, one way. */
function Move(props: { way: "store" | "load"; good: Good; most: number; order: Section["order"] }) {
  const { way, good, most, order } = props;
  const where = way === "store" ? PORT.ashore : PORT.take;
  return (
    <span class="move">
      {([PORT.one, PORT.all] as const).map((label) => (
        <button
          type="button"
          key={label}
          disabled={most === 0}
          aria-label={`${where}: ${label} ${GOODS[good].name}`}
          onClick={() => order({ type: way, good, amount: label === PORT.one ? 1 : EVERYTHING })}
        >
          {way === "store" ? `${label} →` : `← ${label}`}
        </button>
      ))}
    </span>
  );
}
