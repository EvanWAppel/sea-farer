import { EVENTS, type EventId } from "../content/events";
import { GOOD_IDS, type Goods } from "../content/goods";
import { STABILITY } from "../content/holdings";
import { LEVELS } from "../content/levels";
import { POWER_IDS } from "../content/powers";
import { type Outcome, TALE_LEAVES, TALES, type Tale, type TaleChoice } from "../content/tales";
import { HULL, RIG } from "../content/tuning";
import { sway } from "./captains";
import { roomFor } from "./cargo";
import { thinOut } from "./crews";
import { dismay, please } from "./dealings";
import { gain } from "./experience";
import { mostHands } from "./fittings";
import { holdingHere } from "./holdings";
import { landmarkHere, tellLandmark } from "./landmarks";
import { lostCargo } from "./loss";
import { warm } from "./market";
import { spareHands } from "./people";
import { canAfford, openPortHere, pay } from "./port";
import { next } from "./rng";
import { isPassing, unearth } from "./sites";
import { type Came, type Game, type GameEvent, type Refusal, refuse, type TaleId } from "./state";
import { takeOn } from "./trades";

/**
 * Cards with a choice on them. What a card is and does is here, and is the same whatever it is about.
 * When one comes up, and what becomes of it afterwards, is for whatever it is about to say.
 */

/** Put a card up, if the player has come to where one is. */
export function passTales(game: Game): GameEvent[] {
  const id = landmarkHere(game);
  return id ? show(game, id) : [];
}

const isEvent = (id: TaleId): id is EventId => id in EVENTS;

export function show(game: Game, id: TaleId): GameEvent[] {
  game.tale = { id };
  return [{ type: "tale", id }];
}

/** Why a choice can't be made, or null if it can. */
export function barToChoose(game: Game, { costs }: Pick<TaleChoice, "costs">): Refusal | null {
  if (game.coin < (costs?.coin ?? 0)) return "no-coin";
  return canAfford(game, costs?.goods ?? {}) ? null : "short";
}

/** The choice that does nothing at all, which is always safe to make. Null if a card has none. */
export function wayOut({ choices }: Tale): number | null {
  const at = choices.findIndex(({ costs, gives, or, as }) => !costs && !gives && !or && !as);
  return at < 0 ? null : at;
}

/** Answer the card that is up. */
export function choose(game: Game, choice: number): GameEvent[] {
  const { tale } = game;
  const chosen = tale && TALES[tale.id].choices[choice];
  if (!tale || !chosen) return refuse("not-now");
  const bar = barToChoose(game, chosen);
  if (bar) return refuse(bar);
  pay(game, chosen.costs?.goods ?? {});
  game.coin -= chosen.costs?.coin ?? 0;
  const other = chosen.or !== undefined && next(game.rng) < chosen.or.chance;
  const { gives = {}, as } = (other ? chosen.or : chosen) ?? {};
  const { came, events } = undergo(game, gives);
  game.tale = null;
  if (isEvent(tale.id)) game.told[tale.id] = as ? { at: game.tick, as } : { at: game.tick };
  else {
    // A landmark is found once its card has been read.
    tellLandmark(game.world, tale.id);
    events.push(...gain(game, LEVELS.earns.found));
  }
  return [{ type: "told", id: tale.id, choice, other, came }, ...events];
}

/** Add to a value, no farther than `most`. A loss stops at `least`, and there is none from below that. */
function shift(value: number, by: number, least: number, most: number): number {
  return by < 0 ? Math.min(value, Math.max(least, value + by)) : Math.min(most, value + by);
}

/** Do everything an outcome says, as far as it can be done, and say how far that was. */
function undergo(game: Game, outcome: Outcome): { came: Came; events: GameEvent[] } {
  const { ship } = game;
  const { hull = 0, rig = 0, hands = 0, coin = 0, view = {}, loyalty = 0 } = outcome;
  const was = { hull: ship.hull, rig: ship.rig, hands: ship.hands, coin: game.coin };
  ship.hull = shift(ship.hull, hull, TALE_LEAVES.hull, HULL.max);
  ship.rig = shift(ship.rig, rig, TALE_LEAVES.rig, RIG.max);
  // Nobody with a name is lost to a card, nor the last one aboard.
  ship.hands = shift(
    ship.hands,
    hands,
    ship.hands - spareHands(game),
    Math.max(ship.hands, mostHands(ship)),
  );
  game.coin = Math.max(0, game.coin + coin);
  const joined = ship.hands - was.hands;
  thinOut(ship, was.hands, ship.hands);
  const came: Came = {
    ...stow(game, outcome.goods ?? {}),
    unberthed: Math.max(0, hands - joined),
    coin: game.coin - was.coin,
    hull: ship.hull - was.hull,
    rig: ship.rig - was.rig,
    hands: joined,
    view: impress(game, view),
    loyalty: game.captains.length > 0 ? loyalty : 0,
  };
  const events = game.captains.flatMap((c) =>
    loyalty === 0 ? [] : sway(c, shift(c.loyalty, loyalty, TALE_LEAVES.loyalty, 100) - c.loyalty),
  );
  if (outcome.goodwill) {
    const port = openPortHere(game);
    const before = port?.goodwill ?? 0;
    if (port) warm(port, outcome.goodwill);
    came.goodwill = (port?.goodwill ?? 0) - before;
  }
  if (outcome.stability) {
    const holding = holdingHere(game);
    const before = holding?.stability ?? 0;
    if (holding)
      holding.stability = shift(before, outcome.stability, TALE_LEAVES.stability, STABILITY.max);
    came.stability = (holding?.stability ?? 0) - before;
  }
  if (outcome.trade) {
    const taken = takeOn(game, outcome.trade);
    came.trade = taken.length > 0 ? outcome.trade : null;
    events.push(...taken);
  }
  if (outcome.gadget) {
    const found = unearth(game);
    came.gadget = found.flatMap((e) => (e.type === "found-gadget" ? [e.gear] : []))[0] ?? null;
    events.push(...found);
  }
  if (outcome.charts) came.charts = chart(game);
  return { came, events };
}

/** Take goods aboard as far as there is room, or lose them as far as there are any. */
function stow(game: Game, goods: Partial<Goods>): Pick<Came, "goods" | "left"> {
  const moved: Partial<Goods> = {};
  const left: Partial<Goods> = {};
  const { hold } = game.ship;
  for (const good of GOOD_IDS) {
    const wanted = goods[good] ?? 0;
    const by = wanted < 0 ? -Math.min(hold[good], -wanted) : Math.min(wanted, roomFor(game, good));
    hold[good] += by;
    if (by < 0) lostCargo(game, good, -by);
    if (by !== 0) moved[good] = by;
    if (wanted > by) left[good] = wanted - Math.max(0, by);
  }
  return { goods: moved, left };
}

/** Change what the powers think. One with nothing left has nobody to think it. */
function impress(game: Game, view: NonNullable<Outcome["view"]>): Came["view"] {
  const said: Came["view"] = {};
  if (view.all && game.powers.some((p) => p.terms.kind !== "unaware")) {
    dismay(game, -view.all);
    said.all = view.all;
  }
  for (const id of POWER_IDS) {
    const by = view[id];
    if (
      !by ||
      game.powers.some((p) => p.id === id && p.terms.kind === "unaware") ||
      !game.domains.some((d) => d.by === id)
    )
      continue;
    please(game, id, by);
    said[id] = by;
  }
  return said;
}

/** Put all there is in these waters on the chart, and count the islands. */
function chart(game: Game): number {
  const { world, region } = game;
  const fresh = world.islands.filter((i) => i.region === region && !i.seen);
  for (const island of fresh) island.seen = true;
  // An island that is only there for the day is no use on a chart.
  for (const site of world.sites)
    if (site.region === region && !isPassing(game, site)) site.known = true;
  return fresh.length;
}
