import { CAPTAINS } from "../content/captains";
import { HULLS } from "../content/hulls";
import { applicantHere, barToHire, captainBill, mostCaptains } from "../sim/captains";
import { isTooDeep } from "../sim/convoy";
import { barToBuild } from "../sim/fleet";
import type { Command, Game } from "../sim/game";
import { linksFor } from "../sim/network";
import { officeBill } from "../sim/offices";
import { atHome } from "../sim/port";
import { hullsOrdered } from "../sim/queue";
import { heldIn, regionOf } from "../sim/regions";
import type { Ship } from "../sim/sailing";
import { appetiteOf } from "../sim/stability";
import type { Captain, Order } from "../sim/state";
import { FLAGSHIP } from "./outlook";

/** Days of food for all of those to keep at home, and once there is an office to pay for it. */
const PANTRY = { usual: 2, office: 4 };
/** Days of pay it keeps for them. */
const PAYS = 3;
/** Coin it keeps after signing one on. */
const RESERVE = 40;

/** Claims that share the pantry. */
export const servedBy = (game: Game) => game.holdings.filter((h) => h.link !== null);

export function pantry(game: Game): number {
  const eaten = servedBy(game).reduce((sum, holding) => {
    const { perDay, grows } = appetiteOf(game, holding);
    return sum + perDay - grows;
  }, 0);
  return Math.ceil(eaten * PANTRY[game.offices.open.length > 0 ? "office" : "usual"]);
}

/** Coin a day that goes to the powers for leaving it alone. */
const tributes = (game: Game): number =>
  game.powers.reduce((sum, { terms: { tribute } }) => {
    return sum + (tribute?.by === "you" ? tribute.coin : 0);
  }, 0);

/** Coin it doesn't spend, or its captains would be somebody else's and its offices shut by the end of the week. */
export function payroll(game: Game): number {
  const wages = captainBill(game.captains);
  return Math.ceil((wages + officeBill(game) + tributes(game)) * PAYS);
}

/** Tell a captain who has nothing to do, or is home again, what to do next. By letter, from anywhere. */
export function command(game: Game, patrols: number): Command | null {
  const pending = game.holdings.find((h) => h.link === null);
  if (pending) {
    const { island } = pending;
    const [nearest] = linksFor(game, island);
    if (nearest) return { type: "link", island, to: nearest.island };
  }
  if (game.captains.filter((c) => c.order?.kind === "patrol").length >= patrols) return null;
  for (const captain of game.captains) {
    const { id, leg, order, loyalty } = captain;
    if (leg || order || loyalty <= 0) continue;
    const next = patrolFor(game, captain);
    if (!next) continue;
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
