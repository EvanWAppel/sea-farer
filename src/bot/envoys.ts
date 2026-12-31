import { POWERS, type PowerId, REALM, SCHEMES } from "../content/powers";
import { isGone, mightOf, payPrice, playersMight, standing } from "../sim/dealings";
import type { Command, Game } from "../sim/game";
import { dist } from "../sim/geometry";
import { domainOn } from "../sim/holdings";
import { powerOf } from "../sim/powers";
import { landOf } from "../sim/regions";
import type { Holding, Power } from "../sim/state";
import { payroll } from "./captains";
import type { Landlord } from "./outlook";
import type { War } from "./war";

/** How a campaign gets on with the powers: by letter, and mostly by paying them. Wars are in `war.ts`. */

/** Coin a day it pays to be left alone, for each island there is to lose, times that in a war, and the most it ever does. */
const WORTH = { each: 3, war: 3, most: 40 };
/** Days of a tribute to have in hand before promising it. */
const HAND = 3;

/** How many of the player's islands a power is near enough to take. */
const inReachOf = (game: Game, id: PowerId): number => {
  const theirs = game.domains.filter((d) => d.by === id).map((d) => landOf(game, d.island));
  return game.holdings.filter((h) => {
    const mine = landOf(game, h.island);
    return theirs.some((land) => dist(land, mine) < REALM.reach);
  }).length;
};

/** Whether a power attacks the player as things are, war or no war. */
export function isDanger(game: Game, { id, view, terms }: Power): boolean {
  if (game.holdings.length < REALM.modest || isGone(game, id)) return false;
  if (terms.kind === "war") return true;
  const preys = POWERS[id].temper.prey >= SCHEMES.preys && view < SCHEMES.spares;
  return preys && (terms.kind === "peace" || terms.kind === "neutral") && !terms.tribute;
}

/** Whether anybody who would attack an island is near enough to. */
export function isThreatened(game: Game, { island }: Holding): boolean {
  const from = landOf(game, island);
  const dangers = game.powers.filter((p) => isDanger(game, p)).map((p) => p.id);
  if (dangers.length === 0) return false;
  return game.domains.some(
    (d) => dangers.includes(d.by) && dist(landOf(game, d.island), from) < REALM.reach,
  );
}

/** Whether being left alone by a power is worth this much a day, and there is the coin for it. */
function isWorth(game: Game, id: PowerId, coin: number): boolean {
  const each = WORTH.each * (powerOf(game, id).terms.kind === "war" ? WORTH.war : 1);
  const most = Math.min(WORTH.most, inReachOf(game, id) * each);
  return coin <= most && game.coin >= payroll(game) + coin * HAND;
}

/**
 * The next letter to send to any of the powers, if there is anything to say. Whoever it means to be at
 * war with hears nothing, and is promised nothing.
 */
export function parley(game: Game, war: Pick<War, "on"> | null = null): Command | null {
  for (const power of game.powers) {
    const { id: to, wants } = power;
    if (war?.on === to) {
      if (wants) return { type: "answer", to, yes: false };
      continue;
    }
    if (wants) {
      const yes = wants.what !== "tribute" || isWorth(game, to, wants.coin);
      return { type: "answer", to, yes };
    }
    if (standing(game, to, "truce") === null) return { type: "propose", to, what: "truce" };
    if (standing(game, to, "pact") === null) return { type: "propose", to, what: "pact" };
    if (standing(game, to, "peace") === null) return { type: "propose", to, what: "peace" };
    const pays = isDanger(game, power) && standing(game, to, "pay") === null;
    if (pays && isWorth(game, to, payPrice(game, to))) return { type: "propose", to, what: "pay" };
  }
  return null;
}

/**
 * Whether an island is its to attack: nobody's, that of whoever it has chosen to be at war with, or of
 * somebody weaker who is at war with it already. Never of anybody it has an agreement with.
 */
export function isFairTarget(game: Game, { war }: Pick<Landlord, "war">, island: number): boolean {
  const by = domainOn(game, island)?.by;
  if (!by) return true;
  const { kind, tribute } = powerOf(game, by).terms;
  if (war?.on === by)
    return (
      kind === "war" || ((kind === "peace" || kind === "neutral" || kind === "unaware") && !tribute)
    );
  return kind === "war" && playersMight(game) > mightOf(game, by);
}
