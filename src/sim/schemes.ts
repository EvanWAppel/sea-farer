import { ESCORT, POWERS, PURSE, REALM, RIVALRY, SCHEMES } from "../content/powers";
import { launchAt } from "./dealings";
import {
  cargoWorth,
  guardedBy,
  isFree,
  isLastFree,
  mostOn,
  priceOf,
  sendFleet,
  upkeepOf,
  usualOn,
} from "./fleets";
import { dist } from "./geometry";
import { portOn } from "./holdings";
import { defenceOf, holdOdds, militiaOf } from "./raids";
import { entersHome } from "./reasonableSea";
import { landOf, outerBand } from "./regions";
import { declareWar, isNear, realmsOf, warLevel } from "./rivalry";
import { next } from "./rng";
import { written } from "./sea-memory";
import type { Game, GameEvent, Holding, Power } from "./state";
import type { Island } from "./world";

/** What a power could do next, how much it would like to, and which of them it does (T-602). */

interface Scheme {
  weight: number;
  act: () => GameEvent[];
}

/** Weigh everything it could do and could pay for, then draw one. Often enough, that is nothing. */
export function think(game: Game, power: Power): GameEvent[] {
  const schemes = schemesOf(game, power);
  const total = schemes.reduce((sum, s) => sum + s.weight, 0);
  let at = next(game.rng) * (total + SCHEMES.idle);
  for (const { weight, act } of schemes) {
    at -= weight;
    if (at < 0) return act();
  }
  return [];
}

function schemesOf(game: Game, power: Power): Scheme[] {
  const { temper } = POWERS[power.id];
  const mine = ownIslands(game, power);
  const ashore = [...wars(game, power), ...walls(game, power, mine)];
  if (game.fleets.filter((f) => f.by === power.id).length >= REALM.fleets) return ashore;
  return [
    ...ashore,
    ...shared(temper.settle, settling(game, power, mine)),
    ...shared(temper.attack, [
      ...attacking(game, power, mine),
      ...targetsAmong(game, power).map(({ holding, weight, strength }) => ({
        weight,
        act: () => launchAt(game, power.id, holding, strength),
      })),
    ]),
    ...shared(temper.trade * SCHEMES.trade, trading(game, power)),
  ];
}

const ownIslands = (game: Game, { id }: Power): Island[] =>
  game.domains.filter((d) => d.by === id).map((d) => landOf(game, d.island));

/**
 * Many places to do the same thing don't make it more tempting, only the best of them do. Together
 * they weigh what a likely one does alone, times the temper.
 */
function shared(temper: number, schemes: Scheme[]): Scheme[] {
  const total = schemes.reduce((sum, s) => sum + s.weight, 0);
  return schemes.map((s) => ({ ...s, weight: (temper * s.weight * s.weight) / total }));
}

/** What one more island would add to a power's income, next to an ordinary one that costs nothing. */
function gainOf(game: Game, { id }: Power, island: number, held: number): number {
  const brings = PURSE.island + (portOn(game, island) ? PURSE.port : 0);
  return (brings * POWERS[id].earns - upkeepOf(held + 1) + upkeepOf(held)) / PURSE.island;
}

interface Reach {
  from: Island;
  /** From 1 beside it down to 0 out of reach. */
  near: number;
}

/** The nearest of its islands to somewhere, and how near that is. Null if it is too far. */
function reachTo(game: Game, mine: readonly Island[], to: Island): Reach | null {
  let from: Island | null = null;
  let far: number = REALM.reach;
  for (const island of mine) {
    const d = dist(island, to);
    if (d >= far || entersHome(game.world, island, to)) continue;
    from = island;
    far = d;
  }
  return from && { from, near: 1 / (1 + (far / (REALM.reach / 2)) ** 2) };
}

const isPolite = (game: Game, island: Island) =>
  game.world.regions[island.region]?.difficulty === 0;

/** Places outside the hub that it could take, isn't on its way to, and doesn't have. */
function prospects(game: Game, power: Power): Island[] {
  const taking = game.fleets.filter((f) => f.why === "attack" || f.why === "settle");
  const bound = new Set(taking.filter((f) => f.by === power.id).map((f) => f.to));
  const taken = new Set([game.home, ...game.holdings.map((h) => h.island)]);
  for (const { island, by } of game.domains) if (!power.wars.includes(by)) taken.add(island);
  return game.world.islands.filter(
    (i) =>
      !taken.has(i.id) &&
      !bound.has(i.id) &&
      game.world.regions[i.region]?.ring !== "hub" &&
      !protectedHost(game, i) &&
      !isPolite(game, i),
  );
}

function protectedHost(game: Game, i: Island) {
  const sea = written(game.world, i.region);
  return sea?.protectedClaims && sea.conflict?.island === i.name;
}

function settling(game: Game, power: Power, mine: readonly Island[]): Scheme[] {
  return prospects(game, power).flatMap((to): Scheme[] => {
    const reach = isFree(game, to.id) ? reachTo(game, mine, to) : null;
    if (!reach) return [];
    const strength = usualOn(game, power.id, to.id) * SCHEMES.least;
    const weight = gainOf(game, power, to.id, mine.length) * reach.near;
    const extra = PURSE.settle;
    if (weight <= 0 || priceOf(power.id, strength) + extra > power.coin) return [];
    const orders = { why: "settle", strength, from: reach.from.id, to: to.id, extra } as const;
    return [{ weight, act: () => sent(game, power, orders) }];
  });
}

function sent(...order: Parameters<typeof sendFleet>): GameEvent[] {
  sendFleet(...order);
  return [];
}

function attacking(game: Game, power: Power, mine: readonly Island[]): Scheme[] {
  const domains = new Map(game.domains.map((d) => [d.island, d]));
  return prospects(game, power).flatMap((to): Scheme[] => {
    const theirs = domains.get(to.id);
    if (!theirs && !portOn(game, to.id)) return [];
    const reach = reachTo(game, mine, to);
    if (!reach || isLastFree(game, to.id)) return [];
    const defence = theirs ? guardedBy(game, theirs) : militiaOf(game, to.id);
    const gain = Math.max(0, gainOf(game, power, to.id, mine.length));
    const prize = theirs ? gain + SCHEMES.spite : gain * SCHEMES.free[outerBand(game, to.region)];
    const plan = weigh(game, power, to.id, defence, prize);
    if (!plan) return [];
    const { strength, weight } = plan;
    const orders = { why: "attack", strength, from: reach.from.id, to: to.id } as const;
    return [{ weight: weight * reach.near, act: () => sent(game, power, orders) }];
  });
}

/** How strong a fleet it would send against this, and what it thinks of the idea. Null if badly. */
function weigh(
  game: Game,
  power: Power,
  island: number,
  defence: number,
  prize: number,
): { strength: number; weight: number } | null {
  const { hires, temper } = POWERS[power.id];
  const usual = usualOn(game, power.id, island);
  const least = usual * SCHEMES.least;
  const wanted = Math.max(least, defence * SCHEMES.force);
  const strength = Math.min(wanted, power.coin / (PURSE.strength * hires));
  if (strength < Math.max(least, defence * SCHEMES.dares)) return null;
  const odds = 1 - holdOdds(defence, strength);
  // Win or lose, the fleet is paid for. The less of its coin that takes, the better.
  const share = priceOf(power.id, strength) / power.coin;
  const weak = Math.max(0, 1 - defence / usual);
  const weight = (odds * prize - SCHEMES.thrift * share) * (1 + temper.prey * weak);
  return weight > 0 ? { strength, weight } : null;
}

export interface Target {
  holding: Holding;
  /** How much it would like to, next to everything else it could be doing. */
  weight: number;
  /** What it would send. */
  strength: number;
}

/** The player's islands that a power would like to have, by the same reasoning as anybody's. */
export function targetsAmong(game: Game, power: Power): Target[] {
  const { kind, tribute } = power.terms;
  const grasping = POWERS[power.id].temper.prey >= SCHEMES.preys;
  const preys =
    (kind === "peace" || kind === "neutral") && !tribute && grasping && power.view < SCHEMES.spares;
  if (game.holdings.length < REALM.modest || !(kind === "war" || preys)) return [];
  const mine = ownIslands(game, power);
  const free = game.holdings.filter((h) => !h.raid && game.tick >= h.rested);
  return free.flatMap((holding): Target[] => {
    const to = landOf(game, holding.island);
    const reach = reachTo(game, mine, to);
    if (!reach || isPolite(game, to) || written(game.world, to.region)?.protectedClaims) return [];
    const gain = Math.max(0, gainOf(game, power, to.id, mine.length));
    const prize = gain + (kind === "war" ? SCHEMES.spite : 0);
    const plan = weigh(game, power, to.id, defenceOf(game, holding), prize);
    if (!plan) return [];
    const weight = plan.weight * reach.near * (1 + SCHEMES.unhappy[holding.stage]);
    return [{ holding, weight, strength: plan.strength }];
  });
}

/** Ports that would let it in: its own, free ones, and those of anybody it isn't at war with. */
function trading(game: Game, power: Power): Scheme[] {
  const { seat, wars, terms, id } = power;
  const strength = ESCORT.trade;
  const cost = priceOf(id, strength);
  if (seat === null || cost > power.coin) return [];
  const shut = new Set(game.domains.filter((d) => wars.includes(d.by)).map((d) => d.island));
  const yours = terms.kind === "war" ? [] : [game.home];
  if (terms.kind === "war") for (const { island } of game.holdings) shut.add(island);
  return [...game.world.ports.map((p) => p.island), ...yours].flatMap((to): Scheme[] => {
    if (to === seat || shut.has(to)) return [];
    const weight = (cargoWorth(game, id, seat, to) - cost) / PURSE.cargo;
    const orders = { why: "trade", strength, from: seat, to } as const;
    return weight > 0 ? [{ weight, act: () => sent(game, power, orders) }] : [];
  });
}

/** Make the island that most needs it stronger, or send somebody to sail round it for a while. */
function walls(game: Game, power: Power, mine: readonly Island[]): Scheme[] {
  const realms = realmsOf(game);
  const others = game.powers.filter((p) => p !== power);
  const foes = others.filter((p) => power.wars.includes(p.id)).flatMap((p) => realms[p.id]);
  const rest = others.filter((p) => !power.wars.includes(p.id)).flatMap((p) => realms[p.id]);
  const yours = game.holdings.map((h) => landOf(game, h.island));
  (power.terms.kind === "war" ? foes : rest).push(...yours);
  const { threat } = SCHEMES;
  const menace = (island: Island) => {
    if (isNear([island], foes, REALM.reach)) return threat.war;
    return isNear([island], rest, RIVALRY.close) ? threat.near : threat.none;
  };
  let worst: { island: Island; need: number; lacks: number } | null = null;
  for (const domain of game.domains) {
    if (domain.by !== power.id) continue;
    const island = landOf(game, domain.island);
    const most = mostOn(game, power, domain.island);
    const need = menace(island) * (1 - guardedBy(game, domain) / most);
    if (need > (worst?.need ?? 0)) worst = { island, need, lacks: most - domain.strength };
  }
  if (!worst) return [];
  const { island, need, lacks } = worst;
  const { hires, temper } = POWERS[power.id];
  const usual = usualOn(game, power.id, island.id);
  const more = Math.min(lacks, usual * SCHEMES.wall, power.coin / (PURSE.strength * hires));
  const schemes: Scheme[] = [];
  if (more > 0)
    schemes.push({
      weight: temper.guard * need,
      act: () => strengthen(game, power, island.id, more),
    });
  const strength = usual * ESCORT.patrol;
  const from = mine.find((i) => i.id === power.seat) as Island;
  const out = game.fleets.filter((f) => f.by === power.id).length;
  if (
    !entersHome(game.world, from, island) &&
    out < REALM.fleets &&
    priceOf(power.id, strength) <= power.coin
  ) {
    const orders = { why: "patrol", strength, from: from.id, to: island.id } as const;
    schemes.push({
      weight: temper.guard * SCHEMES.patrol * need,
      act: () => sent(game, power, { ...orders, days: ESCORT.days }),
    });
  }
  return schemes;
}

function strengthen(game: Game, power: Power, island: number, more: number): GameEvent[] {
  power.coin -= priceOf(power.id, more);
  const domain = game.domains.find((d) => d.island === island);
  if (domain) domain.strength += more;
  return [];
}

/** Whom it would go to war with: somebody in reach, whom it has come to dislike enough. */
function wars(game: Game, power: Power): Scheme[] {
  const realms = realmsOf(game);
  const { attack, prey } = POWERS[power.id].temper;
  const might = (p: Power) =>
    game.domains.reduce((sum, d) => sum + (d.by === p.id ? d.strength : 0), 0);
  const ours = might(power);
  return game.powers.flatMap((other): Scheme[] => {
    if (other === power || other.seat === null || power.wars.includes(other.id)) return [];
    const past = warLevel(prey, ours, might(other)) - power.toward[other.id];
    if (past < 0 || !isNear(realms[power.id], realms[other.id], REALM.reach)) return [];
    const weight = (SCHEMES.war * attack * (1 + past / 10)) / (1 + power.wars.length);
    return [{ weight, act: () => [declareWar(power, other)] }];
  });
}
