import type { Session } from "../app/session";
import { GOOD_IDS, GOODS } from "../content/goods";
import { SHIP, TRADE } from "../content/text";
import { TRADES } from "../content/trades";
import { CREW, HULL } from "../content/tuning";
import { capacity, weightOf } from "../sim/cargo";
import { effectsOf } from "../sim/trades";
import { endingOf, wordsFor } from "./words";

export function Bar({ share, alarm = false }: { share: number; alarm?: boolean }) {
  const width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  return (
    <div class="bar" data-alarm={alarm}>
      <div class="filled" style={{ width }} />
    </div>
  );
}

/** The state of the ship: hull, crew, food, cargo, and anything strange that is aboard. */
export function ShipCard({ session }: { session: Session }) {
  const { game } = session;
  const { ship, trades } = game;
  const weight = weightOf(ship.hold);
  const room = capacity(game);
  const eats = ship.hands * CREW.eats * effectsOf(game).appetite;
  const goods = GOOD_IDS.filter((g) => ship.hold[g] > 0);

  return (
    <section class="card ship" aria-label={SHIP.title}>
      <h2 title={SHIP.about}>{SHIP.className}</h2>
      <dl>
        <dt>{SHIP.hull}</dt>
        <dd>
          <span data-testid="hull">{wordsFor(ship.hull, SHIP.hullWords)}</span>
          <Bar share={ship.hull / HULL.max} alarm={ship.hull < HULL.holed} />
          {ship.hull < HULL.patch.upTo && (
            <button
              type="button"
              title={SHIP.patchCost(HULL.patch.timber)}
              onClick={() => session.order({ type: "patch" })}
            >
              {SHIP.patch}
            </button>
          )}
        </dd>
        <dt>{SHIP.crew}</dt>
        <dd data-testid="crew">
          {SHIP.hands(ship.hands)}
          {ship.gear.includes("muskets") && `, ${SHIP.muskets(ship.hands)}`}
        </dd>
        <dt>{SHIP.food}</dt>
        <dd data-testid="food" class={ship.hungry ? "alarm" : ""}>
          {ship.hungry ? SHIP.hungry : SHIP.foodFor(ship.hold.provisions / eats)}
        </dd>
        <dt>{SHIP.hold}</dt>
        <dd>
          <span data-testid="hold">
            {weight} / {room}
          </span>
          <Bar share={weight / room} />
        </dd>
      </dl>
      <ul class="goods">
        {goods.length === 0 && <li>{SHIP.empty}</li>}
        {goods.map((good) => (
          <li key={good} data-testid={`hold-${good}`}>
            {GOODS[good].name} {ship.hold[good]}
            <button
              type="button"
              aria-label={SHIP.drop(GOODS[good].name)}
              title={SHIP.drop(GOODS[good].name)}
              onClick={() => session.order({ type: "jettison", good, amount: 1 })}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {trades.length > 0 && (
        <div class="trades" data-testid="trades">
          <h3>{TRADE.title}</h3>
          {trades.map((held) => (
            <details key={held.id}>
              <summary>{TRADES[held.id].name}</summary>
              <p class="gift">{TRADES[held.id].gift}.</p>
              <p class="cost">{TRADES[held.id].cost}.</p>
              <p>{endingOf(game, held)}</p>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
