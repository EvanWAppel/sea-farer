import { areUnpaid } from "../app/crew";
import { gaugeOf, goesBy } from "../app/drives";
import type { Session } from "../app/session";
import { crewStanding } from "../app/ships";
import { endingOf, foodDays } from "../app/words";
import { ROLES } from "../content/crew";
import { CREW_WORDS } from "../content/fleet-words";
import { GOOD_IDS, GOODS } from "../content/goods";
import { HULLS } from "../content/hulls";
import { TEST_WORDS } from "../content/test-games";
import { SHIP, TRADE } from "../content/text";
import { TRADES } from "../content/trades";
import { HULL } from "../content/tuning";
import { capacity, weightOf } from "../sim/cargo";
import type { Game } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { Bar, CrewState, HullState, RigState } from "./Condition";
import { paper } from "./paper";
import { useScrolls } from "./scrolls";

/** The state of the ship: hull, crew, food, cargo, and anything strange that is aboard. */
export function ShipCard({ session }: { session: Session }) {
  const { game } = session;
  const { ship, trades } = game;
  const { name: standing, does } = crewStanding(ship);
  const weight = weightOf(ship.hold);
  const room = capacity(game);
  const gauge = gaugeOf(ship);
  const goods = GOOD_IDS.filter((g) => ship.hold[g] > 0);

  return (
    <section class="card ship" style={paper("ship")} aria-label={SHIP.title} ref={useScrolls()}>
      <header>
        <h2 data-testid="called">{game.called}</h2>
        <span data-testid="coin">{SHIP.coin(game.coin)}</span>
        <em title={HULLS[ship.kind].about} data-testid="class">
          {HULLS[ship.kind].name}
        </em>
      </header>
      <dl>
        <dt>{SHIP.hull}</dt>
        <dd>
          <HullState ship={ship} />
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
        <dt>{goesBy(ship)}</dt>
        <dd>
          <RigState ship={ship} />
        </dd>
        {gauge && (
          <>
            <dt>{gauge.name}</dt>
            <dd data-testid="gauge" class={gauge.alarm ? "alarm" : ""}>
              {gauge.says}
              <Bar share={gauge.share} alarm={gauge.alarm} />
            </dd>
          </>
        )}
        <dt>{SHIP.crew}</dt>
        <dd>
          <CrewState ship={ship} effects={effectsOf(game)} />,{" "}
          <span data-testid="standing" title={does}>
            {standing.toLowerCase()}
          </span>
          <Company game={game} />
        </dd>
        <dt>{SHIP.food}</dt>
        <dd data-testid="food" class={ship.hungry ? "alarm" : ""}>
          {game.testing
            ? TEST_WORDS.noFood
            : ship.hungry
              ? SHIP.hungry
              : SHIP.foodFor(foodDays(game))}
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

/** People with names, folded away: one line, unless they are owed or somebody asks. */
function Company({ game }: { game: Game }) {
  const { people } = game;
  if (people.length === 0) return null;
  return (
    <details data-testid="company">
      <summary>
        {CREW_WORDS.brief(people.length)}
        {areUnpaid(game) && <strong class="alarm">, {CREW_WORDS.unpaid}</strong>}
      </summary>
      {people.map(({ name, role }) => (
        <p key={role}>{CREW_WORDS.role(name, ROLES[role].name)}</p>
      ))}
    </details>
  );
}
