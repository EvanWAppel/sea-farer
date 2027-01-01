import { areUnpaid } from "../app/crew";
import { bunkerWords, gaugeOf, goesBy, rigWords } from "../app/drives";
import type { Session } from "../app/session";
import { crewStanding } from "../app/ships";
import { endingOf, foodDays, wordsFor } from "../app/words";
import { ROLES } from "../content/crew";
import { DRIVES, STARTERS } from "../content/drives";
import { CREW_WORDS } from "../content/fleet-words";
import { GOOD_IDS, GOODS } from "../content/goods";
import { LOCAL, LOCAL_WORDS } from "../content/reasonable";
import { TEST_WORDS } from "../content/test-games";
import { SHIP, TITLE, TRADE } from "../content/text";
import { TRADES } from "../content/trades";
import { HULL } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { UR_SHOP } from "../content/ur-goods";
import { bunker, diesel, freight, rations } from "../sim/cargo";
import { atHome } from "../sim/port";
import type { Game } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { Hands, ShortHanded } from "./Condition";

/** Keep supplies and immediate warnings visible with the flagship gauges. */
export function FlagshipWatch({ session }: { session: Session }) {
  const { game } = session;
  const { ship } = game;
  return (
    <div class="watch">
      <div class="supplies">
        <span>
          {SHIP.food}{" "}
          <b data-testid="provisions-hold">
            {rations(ship)}/{LOCAL.provisions}
          </b>{" "}
          ·{" "}
          <span data-testid="food" class={ship.hungry ? "alarm" : ""}>
            {game.testing
              ? TEST_WORDS.noFood
              : ship.hungry
                ? SHIP.hungry
                : SHIP.foodFor(foodDays(game))}
          </span>
        </span>
        <span data-testid="coin">{SHIP.coin(game.coin)}</span>
      </div>
      <ShortHanded ship={ship} effects={effectsOf(game)} />
      {ship.hull < HULL.patch.upTo && (
        <button
          type="button"
          title={SHIP.patchCost(HULL.patch.timber)}
          onClick={() => session.order({ type: "patch" })}
        >
          {SHIP.patch}
        </button>
      )}
      <Company game={game} />
      {atHome(game) && game.firstDrive && (
        <fieldset class="first-drive">
          <legend>{TITLE.drive}</legend>
          <strong>{LOCAL_WORDS.first}</strong>
          {STARTERS.map((id) => (
            <div key={id}>
              <button
                type="button"
                onClick={() => session.order({ type: "first-drive", drive: id })}
              >
                {DRIVES[id].name}
              </button>{" "}
              <small>{TITLE.drives[id]}</small>
            </div>
          ))}
        </fieldset>
      )}
    </div>
  );
}

/** Manifest, estimates and individual controls in the expanded flagship row. */
export function ShipDetails({ session }: { session: Session }) {
  const { game } = session;
  const { ship, trades } = game;
  const { name: standing, does } = crewStanding(ship);
  const gauge = gaugeOf(ship);
  const fuel = bunker(ship);
  const cargo = freight(ship);
  const goods = GOOD_IDS.filter((g) => cargo[g] > 0);
  return (
    <div class="manifest">
      <ul class="goods">
        {goods.length === 0 && <li>{SHIP.empty}</li>}
        {goods.map((good) => (
          <li key={good} data-testid={`hold-${good}`}>
            {GOODS[good].name} {cargo[good]}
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

      <dl>
        <dt>{SHIP.hull}</dt>
        <dd data-testid="hull">
          {wordsFor(ship.hull, SHIP.hullWords)} {ship.tarred && UR_SHOP.tarred}
        </dd>
        <dt>{goesBy(ship)}</dt>
        <dd data-testid="sails">
          {rigWords(ship)} {ship.clay && (ship.anchored ? DUST.scraping : DUST.dirty)}
        </dd>
        {gauge && (
          <>
            <dt>{gauge.name}</dt>
            <dd data-testid="gauge" class={gauge.alarm ? "alarm" : ""}>
              {gauge.says}
            </dd>
          </>
        )}
        {ship.drive === "diesel" && (
          <>
            <dt>{LOCAL_WORDS.bunker}</dt>
            <dd>
              {GOODS.oil.name} {diesel(ship)} / {LOCAL.fuel}
            </dd>
          </>
        )}
        {ship.drive === "steam" && (
          <>
            <dt>{LOCAL_WORDS.bunker}</dt>
            <dd>{bunkerWords(fuel)}</dd>
          </>
        )}
        <dt>{SHIP.crew}</dt>
        <dd>
          <Hands ship={ship} />,{" "}
          <span data-testid="standing" title={does}>
            {standing.toLowerCase()}
          </span>
        </dd>
      </dl>
    </div>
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
