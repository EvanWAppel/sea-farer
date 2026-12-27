import type { Session } from "../app/session";
import { daysUntil, endingOf, wordsFor } from "../app/words";
import {
  GOOD_IDS,
  GOODS,
  type Good,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORT, SHIP, TRADE } from "../content/text";
import { TRADES, type Trade } from "../content/trades";
import { CREW, HULL } from "../content/tuning";
import { capacity, roomFor, weightOf } from "../sim/cargo";
import type { Command, Game } from "../sim/game";
import { depotHere } from "../sim/holdings";
import { canAfford, isFitted, repairCost, toHand } from "../sim/port";
import { Modal } from "./Modal";

interface Props {
  session: Session;
  /** Give an order and show the result at once: the world is stopped while ashore. */
  order: (command: Command) => void;
  onLeave: () => void;
}

const EVERYTHING = Number.MAX_SAFE_INTEGER;

export function Port({ session, order, onLeave }: Props) {
  return (
    <Modal label={PORT.title} class="port" onClose={onLeave}>
      <header>
        <h2>{PORT.title}</h2>
        <p>{PORT.waits}</p>
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} (F)
        </button>
      </header>
      <div>
        <Dues session={session} order={order} />
        <Stores session={session} order={order} />
        <Yard session={session} order={order} />
      </div>
      <Workshop session={session} order={order} />
    </Modal>
  );
}

type Section = Omit<Props, "onLeave">;

function Stores({ session: { game }, order }: Section) {
  const { hold } = game.ship;
  const stores = depotHere(game)?.stores ?? game.stores;
  const rows = GOOD_IDS.filter((g) => toHand(game, g) > 0);
  const cargo = GOOD_IDS.filter((g) => g !== "provisions" && hold[g] > 0);
  return (
    <section aria-label={PORT.goods}>
      <h3>{PORT.goods}</h3>
      <p>
        {SHIP.hold}: {weightOf(hold)} / {capacity(game)}{" "}
        <button
          type="button"
          disabled={cargo.length === 0}
          onClick={() => {
            for (const good of cargo) order({ type: "store", good, amount: EVERYTHING });
          }}
        >
          {PORT.allAshore}
        </button>
      </p>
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
                  <Move way="store" good={good} order={order} most={hold[good]} />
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

function Workshop({ session: { game }, order }: Section) {
  const job = depotHere(game)?.job;
  return (
    <section aria-label={PORT.workshop}>
      <h3>{PORT.workshop}</h3>
      {job && (
        <p class="job" data-testid="job">
          {PORT.making}: {RECIPES[job.recipe].name}. {PORT.ready(daysUntil(game, job.ready))}
        </p>
      )}
      <ul class="recipes">
        {RECIPE_IDS.map((id) => (
          <RecipeLine key={id} id={id} game={game} order={order} />
        ))}
      </ul>
    </section>
  );
}

function RecipeLine({ id, game, order }: { id: RecipeId; game: Game; order: Section["order"] }) {
  const recipe: Recipe = RECIPES[id];
  const fitted = isFitted(game, id);
  const needs = Object.entries(recipe.needs) as [Good, number][];
  return (
    <li>
      <div>
        <strong>{recipe.name}</strong> <small>{PORT.days(recipe.days)}</small>
        <p>
          {recipe.about}{" "}
          {"good" in recipe.makes && PORT.makes(recipe.makes.amount, GOODS[recipe.makes.good].name)}
        </p>
        {!fitted && (
          <p class="needs">
            {PORT.needs}{" "}
            {needs.map(([good, n]) => (
              <span key={good} class={toHand(game, good) < n ? "alarm" : ""}>
                {GOODS[good].name} {toHand(game, good)}/{n}
              </span>
            ))}
          </p>
        )}
      </div>
      {fitted ? (
        <em>{PORT.fitted}</em>
      ) : (
        <button
          type="button"
          aria-label={`${PORT.start}: ${recipe.name}`}
          disabled={depotHere(game)?.job != null || !canAfford(game, recipe.needs)}
          onClick={() => order({ type: "craft", recipe: id })}
        >
          {PORT.start}
        </button>
      )}
    </li>
  );
}

function Yard({ session: { game }, order }: Section) {
  const { ship } = game;
  const repairs = repairCost(game);
  const full = ship.hands >= HULLS[ship.kind].maxHands;
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ul class="recipes">
        <li>
          <div>
            <strong>
              {SHIP.hull}: {wordsFor(ship.hull, SHIP.hullWords)}
            </strong>
            <p>{repairs === 0 ? PORT.sound : PORT.repairCost(repairs)}</p>
          </div>
          <button
            type="button"
            disabled={ship.hull === HULL.max || toHand(game, "timber") === 0}
            onClick={() => order({ type: "repair" })}
          >
            {PORT.repair}
          </button>
        </li>
        <li>
          <div>
            <strong>
              {SHIP.crew}: {SHIP.hands(ship.hands)}
            </strong>
            <p>{full ? PORT.crewFull : PORT.hireCost(CREW.signOn)}</p>
          </div>
          <button
            type="button"
            disabled={full || !canAfford(game, { provisions: CREW.signOn })}
            onClick={() => order({ type: "hire" })}
          >
            {PORT.hire}
          </button>
        </li>
      </ul>
    </section>
  );
}

/** Strange trades, and the chance to be rid of the ones that take payment. */
function Dues({ session: { game }, order }: Section) {
  if (game.trades.length === 0) return null;
  return (
    <section aria-label={TRADE.title}>
      <h3>{TRADE.title}</h3>
      <ul class="recipes">
        {game.trades.map((held) => {
          const { name, ending }: Trade = TRADES[held.id];
          return (
            <li key={held.id}>
              <div>
                <strong>{name}</strong>
                <p>{endingOf(game, held)}</p>
              </div>
              {ending.how === "pay" && (
                <button
                  type="button"
                  disabled={!canAfford(game, ending.goods)}
                  onClick={() => order({ type: "settle", trade: held.id })}
                >
                  {PORT.settle}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
