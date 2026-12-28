import { REGION } from "../content/holdings";
import type { PowerId } from "../content/powers";
import { isGone, payPrice } from "../sim/dealings";
import type { Game, GameEvent } from "../sim/game";
import { isFitted } from "../sim/port";
import { powerOf } from "../sim/powers";
import { heldIn } from "../sim/regions";
import { payroll } from "./captains";
import { atBest, openRegions, type Prize, priceOf, prizesOf } from "./claims";
import { DAY, type Landlord } from "./outlook";

/**
 * War, for land there is no other way to. It picks one power, stops paying it, takes what finishes a
 * region or two, and buys peace. What it takes costs about what outposts would, 100 coin an island in
 * hands and a garrison. The war itself costs several days in which that power can take some back.
 */
export interface War {
  on: PowerId;
  /** The region it began for. */
  region: number;
  planned: number;
  /** When the first island was attacked, and when one was last taken. */
  begun: number | null;
  last: number;
  won: number;
  lost: number;
}

/** Strength a ship has with everybody aboard before it is any use for this: a full sloop's, or nearly. */
const MIGHTY = 14;
/** Coin over what is owed already: hands for three islands, and the first few days of peace. */
const CHEST = 250;
/** Regions to have before there is a point. */
const SETTLED = 2;
/** What a war comes to for each coin a day of what they would want to stop, as units it would go instead. */
const DEAR = 750;
/** Islands more lost than won at which it is going badly, */
const BADLY = 2;
/** and days without taking anything after which it is going nowhere, once begun, or before. */
const DRAGS = { begun: 6, planned: 15 };
/** Days between wars, for everybody to calm down and the last one to be paid for. */
const RESTS = 4;
/** Days between looks at whether to start one. It is slow to work out. */
const LOOKS = 0.5;

/** The cheapest region that could be had with this power's islands and what is free, if it takes any of theirs. */
function prizeOf(game: Game, me: Landlord, on: PowerId): Prize[] | null {
  const prizes = prizesOf(game, me, on).sort((a, b) => a.cost - b.cost);
  const [best] = openRegions(game, prizes)
    .filter((wanted) => wanted.some((p) => p.by === on))
    .sort((a, b) => priceOf(a) - priceOf(b));
  return best ?? null;
}

/** Whether it is in a state to start one. */
const isReady = (game: Game): boolean =>
  isFitted(game, "muskets") &&
  atBest(game) >= MIGHTY &&
  game.coin >= payroll(game) + CHEST &&
  game.holdings.length >= SETTLED * REGION.hold;

/** Whom to go to war with, if that is a cheaper way to another region than any without one. */
export function chooseFoe(game: Game, me: Landlord): War | null {
  if (!isReady(game)) return null;
  // What anybody at war with it has isn't free: it would be fighting them and asking for peace at once.
  const free = openRegions(
    game,
    prizesOf(game, me)
      .filter((p) => p.by === null)
      .sort((a, b) => a.cost - b.cost),
  );
  let least = Math.min(...free.map(priceOf), Number.POSITIVE_INFINITY);
  let war: War | null = null;
  for (const { id, terms } of game.powers) {
    if (isGone(game, id) || terms.kind === "pact" || terms.kind === "truce") continue;
    const best = prizeOf(game, me, id);
    if (!best) continue;
    const cost = priceOf(best) + DEAR * payPrice(game, id);
    if (cost >= least) continue;
    least = cost;
    const region = (best[0] as Prize).region;
    war = { on: id, region, planned: game.tick, begun: null, last: game.tick, won: 0, lost: 0 };
  }
  return war;
}

/** Whether it has what it came for, or never will. */
export function isOver(game: Game, war: War): boolean {
  const { terms } = powerOf(game, war.on);
  if (isGone(game, war.on) || terms.kind === "pact" || terms.kind === "truce") return true;
  if (heldIn(game, war.region) >= REGION.hold || war.lost - war.won >= BADLY) return true;
  const since = (game.tick - war.last) / DAY;
  return since > DRAGS[war.begun === null ? "planned" : "begun"];
}

/** Start a war, or stop one, when it is time to. The letters and the fighting come of that. */
export function wage(game: Game, me: Landlord): void {
  if (me.war) {
    if (!isOver(game, me.war)) return;
    // What has been paid for already is cheaper to go on with than to start again.
    const more =
      me.war.begun !== null && me.war.lost <= me.war.won ? nextGoal(game, me, me.war) : null;
    me.war = more;
    me.peace = game.tick;
    return;
  }
  if (game.tick - me.peace < RESTS * DAY || game.tick - me.mused < LOOKS * DAY) return;
  me.mused = game.tick;
  me.war = chooseFoe(game, me);
}

/** Another region to be had from the same power, with the war it takes already on. */
function nextGoal(game: Game, me: Landlord, war: War): War | null {
  if (!isReady(game) || powerOf(game, war.on).terms.kind !== "war") return null;
  const best = prizeOf(game, me, war.on);
  if (!best) return null;
  return { ...war, region: (best[0] as Prize).region, last: game.tick };
}

/** Keep count of what the war has brought and cost. */
export function report(game: Game, { war }: Landlord, events: readonly GameEvent[]): void {
  if (!war) return;
  for (const e of events) {
    if (e.type === "terms" && e.kind === "war" && e.power === war.on) war.begun ??= game.tick;
    if (e.type === "claimed" && e.how === "force") {
      war.won++;
      war.last = game.tick;
    }
    if (e.type === "holding-lost" && e.why === war.on) war.lost++;
  }
}
