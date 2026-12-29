import { CAPTAINS } from "../content/captains";
import { GOOD_IDS, GOODS } from "../content/goods";
import { STABILITY } from "../content/holdings";
import { HULLS } from "../content/hulls";
import { CREW } from "../content/tuning";
import { applicantHere, barToHire, captainWage, mostCaptains } from "../sim/captains";
import { isTooDeep } from "../sim/convoy";
import { barToBuild } from "../sim/fleet";
import type { Command, Game } from "../sim/game";
import { dist } from "../sim/geometry";
import { isTended, officeBill } from "../sim/offices";
import { atHome } from "../sim/port";
import { hullsOrdered } from "../sim/queue";
import { heldIn, landOf, regionOf } from "../sim/regions";
import type { Ship } from "../sim/sailing";
import { appetiteOf } from "../sim/stability";
import { type Captain, type Holding, type Order, ticksIn } from "../sim/state";
import { FLAGSHIP } from "./outlook";

/** How the empire bot uses captains: on rounds of the islands nearest home, and the odd patrol. */

/** Islands each of them can look after, being told where to go next whenever they are home. */
const ROUND = 3;
/** Days of food for all of those to keep at home, and once there is an office to pay for it. */
const PANTRY = { usual: 2, office: 4 };
/** Days of pay it keeps for them. */
const PAYS = 3;
/** Coin it keeps after signing one on. */
const RESERVE = 40;

const fromHome = (game: Game, { island }: Holding): number =>
  dist(landOf(game, island), landOf(game, game.home));

const suppliers = (game: Game): Captain[] =>
  game.captains.filter((c) => c.order?.kind === "supply");

/** The islands that captains see to, nearest home first. None that an office does. */
export function servedBy(game: Game): Holding[] {
  const most = suppliers(game).length * ROUND;
  if (most === 0) return [];
  return game.holdings
    .filter((h) => !isTended(game, regionOf(game, h.island)))
    .sort((a, b) => fromHome(game, a) - fromHome(game, b))
    .slice(0, most);
}

/** Provisions to keep at home for captains to load. */
export function pantry(game: Game): number {
  const crews = suppliers(game).reduce((sum, { ship }) => sum + ship.hands * CREW.eats, 0);
  const eaten = servedBy(game).reduce((sum, holding) => {
    const { perDay, grows } = appetiteOf(game, holding);
    return sum + perDay - grows;
  }, crews / 2);
  return Math.ceil(eaten * PANTRY[game.offices.open.length > 0 ? "office" : "usual"]);
}

/** Coin a day that goes to the powers for leaving it alone. */
const tributes = (game: Game): number =>
  game.powers.reduce((sum, { terms: { tribute } }) => {
    return sum + (tribute?.by === "you" ? tribute.coin : 0);
  }, 0);

/** Coin it doesn't spend, or its captains would be somebody else's and its offices shut by the end of the week. */
export function payroll(game: Game): number {
  const wages = game.captains.reduce((sum, c) => sum + captainWage(c, c.ship), 0);
  return Math.ceil((wages + officeBill(game) + tributes(game)) * PAYS);
}

/** Tell a captain who has nothing to do, or is home again, what to do next. By letter, from anywhere. */
export function command(game: Game, patrols: number): Command | null {
  for (const captain of game.captains) {
    const { order, leg, island, id, loyalty } = captain;
    // Takes no more orders, whatever is said.
    if (loyalty <= 0) continue;
    const isHome = order?.kind === "supply" && island === game.home;
    if (leg || !(order === null || isHome)) continue;
    const watching = game.captains.filter((c) => c.order?.kind === "patrol").length;
    const next =
      order === null && watching < patrols ? patrolFor(game, captain) : supplyFor(game, captain);
    if (next === null || (isHome && next.kind === "supply" && next.to === order.to)) continue;
    return { type: "order-captain", id, order: next };
  }
  return null;
}

/** Round whichever region has most to lose. */
function patrolFor(game: Game, captain: Captain): Order | null {
  const watched = game.captains.flatMap((c) => (c.order?.kind === "patrol" ? c.order.region : []));
  const regions = [...new Set(game.holdings.map((h) => regionOf(game, h.island)))];
  const [region] = regions
    .filter((r) => !watched.includes(r))
    .filter((region) => !isTooDeep(game, captain, { kind: "patrol", region }))
    .sort((a, b) => heldIn(game, b) - heldIn(game, a));
  return region === undefined ? null : { kind: "patrol", region };
}

/** To whichever island on the rounds will want something soonest, and nobody else is going to. */
function supplyFor(game: Game, captain: Captain): Order | null {
  const others = suppliers(game).filter((c) => c !== captain);
  const taken = others.flatMap((c) => (c.order?.kind === "supply" ? c.order.to : []));
  const round = servedBy(game);
  const isOpen = ({ island: to }: Holding) =>
    !taken.includes(to) && !isTooDeep(game, captain, { kind: "supply", from: game.home, to });
  const free = (round.length > 0 ? round : game.holdings).filter(isOpen);
  // Where an office sees to everything, there is still what they have made to bring home.
  const [first] = free.toSorted((a, b) =>
    round.length > 0 ? lateness(game, b) - lateness(game, a) : cargoOn(b) - cargoOn(a),
  );
  return first ? { kind: "supply", from: game.home, to: first.island } : null;
}

/** What everything but the food on an island is worth. */
const cargoOn = ({ stores }: Holding): number =>
  GOOD_IDS.reduce((sum, g) => sum + (g === "provisions" ? 0 : stores[g] * GOODS[g].value), 0);

/** Days since anybody was there, or that food has been short of a week's. */
function lateness(game: Game, holding: Holding): number {
  const unseen = (game.tick - holding.visited) / ticksIn(1);
  return Math.max(unseen, STABILITY.lately + 1 - appetiteOf(game, holding).lasts);
}

/** Whether it wants another captain, and is let have one. */
const wants = (game: Game, most: number): boolean =>
  game.captains.length < Math.min(most, mostCaptains(game)) &&
  game.holdings.length >= CAPTAINS.islands;

/** Sign on whoever is looking for a ship here, if there is one for them. */
export function takeOn(game: Game, most: number): Command | null {
  if (!wants(game, most) || !applicantHere(game)) return null;
  // The best ship is for itself, and so is the one that will have to replace it.
  const which = game.laidUp.findIndex(
    (l) => l.how === "kept" && !isBigger(l.ship, game.ship) && l.ship.kind !== FLAGSHIP,
  );
  if (which < 0 || barToHire({ ...game, coin: game.coin - RESERVE }, which)) return null;
  return { type: "hire-captain", which };
}

/** Whether one ship can carry more than another. */
export const isBigger = (a: Pick<Ship, "kind">, b: Pick<Ship, "kind">): boolean =>
  HULLS[a.kind].hold > HULLS[b.kind].hold;

/** Build something small for the next one to sail. */
export function layDown(game: Game, most: number): Command | null {
  const theirs = game.laidUp.filter((l) => l.ship.kind !== FLAGSHIP);
  // One on a queue is on its way to being theirs.
  const coming = hullsOrdered(game).filter(({ hull }) => hull !== FLAGSHIP);
  const spare = game.captains.length + theirs.length + coming.length < most;
  if (!spare || !wants(game, most) || !atHome(game) || barToBuild(game, "skiff")) return null;
  return { type: "build-ship", hull: "skiff" };
}
