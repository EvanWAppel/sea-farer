import { POWER_IDS, POWERS, type PowerId, PURSE, REALM, VIEW } from "../content/powers";
import { callHome, landFleets, upkeepOf } from "./fleets";
import { dist } from "./geometry";
import { domainOn } from "./holdings";
import { countsAsSea, holdsRegion, landOf, outerBand, outerRing } from "./regions";
import { makePeace, passRivalry } from "./rivalry";
import { int, type Rng, range, seedRng } from "./rng";
import { think } from "./schemes";
import { type Domain, type Game, type GameEvent, type Power, ticksIn } from "./state";
import { atCoast, type Island, islandById, regionAt } from "./world";

/** The other powers: where they are, what they live on, and what they do from day to day (T-601). */

export { placeOf } from "./fleets";
export { targetsAmong } from "./schemes";

export function powerOf(game: Pick<Game, "powers">, id: PowerId): Power {
  const power = game.powers.find((p) => p.id === id);
  if (!power) throw new Error(`no power ${id}`);
  return power;
}

/** Contact never overwrites a treaty, a war or an earlier introduction. */
export function meet(game: Game, id: PowerId): void {
  const { terms } = powerOf(game, id);
  if (terms.kind === "unaware") terms.kind = "neutral";
}

/** Crossing into controlled waters or reaching one of their coasts is an introduction. */
export function meetNeighbours(game: Game): void {
  if (!game.powers.some((p) => p.terms.kind === "unaware")) return;
  const ships = [
    game.ship,
    ...game.boats.filter((b) => b.captain !== undefined).map((b) => b.ship),
  ];
  const regions = new Set(ships.map((ship) => regionAt(game.world, ship).id));
  for (const { id, terms } of game.powers) {
    if (terms.kind !== "unaware") continue;
    if (
      [...regions].some((region) => holdsRegion(game, id, region)) ||
      game.domains.some(
        (d) => d.by === id && ships.some((ship) => atCoast(landOf(game, d.island), ship)),
      )
    )
      meet(game, id);
  }
}

/** The islands each power begins with, its seat first. */
export type Realms = Record<PowerId, readonly number[]>;

/**
 * Where the powers begin. It belongs to the planet, not to chance, and leaves alone whatever the
 * player already has. With `realms`
 * they have been told where, and only how strong they are there and what they think is left to draw.
 */
export function seatPowers(
  game: Pick<Game, "seed" | "world" | "home" | "holdings" | "tick">,
  realms?: Realms,
): Pick<Game, "powers" | "domains"> {
  const { seed, world, tick } = game;
  const rng = seedRng(`powers:${seed}`);
  const home = islandById(world, game.home);
  const free = new Set(
    world.islands.filter(
      (i) =>
        countsAsSea(world.regions[i.region]) &&
        dist(i, home) >= REALM.clear &&
        !game.holdings.some((h) => h.island === i.id),
    ),
  );
  const domains: Domain[] = [];
  const seats: Island[] = [];
  const powers = POWER_IDS.map((id): Power => {
    const { ring, islands, coin, walls } = POWERS[id];
    const given = realms?.[id].map((island) => islandById(world, island));
    const places = [...free].filter(
      (i) =>
        outerRing(game, i.region) === ring &&
        outerBand(game, i.region) === "hard" &&
        !seats.some((s) => s.region === i.region),
    );
    const seat = given ? (given[0] ?? null) : seatFor(rng, places, [home, ...seats]);
    if (seat) seats.push(seat);
    const nearest = (to: Island) =>
      [...free]
        .filter((i) => i.region === to.region)
        .sort((a, b) => dist(a, to) - dist(b, to))
        .slice(0, islands);
    const near = given ?? (seat ? nearest(seat) : []);
    for (const island of near) {
      free.delete(island);
      const usual = REALM.strength[outerBand(game, island.region)] * walls;
      const strength = usual * (island === seat ? REALM.seat : range(rng, 0.8, 1.2));
      domains.push({ island: island.id, by: id, strength, since: tick });
    }
    return {
      id,
      coin,
      seat: seat?.id ?? null,
      view: VIEW.starts[id],
      toward: { bureau: 0, salvage: 0, unmoored: 0, attendants: 0 },
      wars: [],
      terms: { kind: "unaware", until: null, tribute: null },
      wants: null,
      // Not all at once.
      thinks: tick + int(rng, 1, 1000),
      hears: tick,
    };
  });
  for (const [i, one] of powers.entries())
    for (const other of powers.slice(i + 1)) {
      // JSON saves turn negative zero into zero. Start with the same value.
      const view = Math.round(range(rng, ...VIEW.others)) || 0;
      one.toward[other.id] = view;
      other.toward[one.id] = view;
    }
  return { powers, domains };
}

/**
 * One of the places farthest from everybody already seated: the largest island in its region. Null
 * if there is nowhere.
 */
function seatFor(rng: Rng, places: readonly Island[], others: readonly Island[]): Island | null {
  const largest = new Map<number, Island>();
  for (const island of places) {
    const best = largest.get(island.region);
    if (!best || island.reach > best.reach) largest.set(island.region, island);
  }
  const apart = (i: Island) => Math.min(...others.map((o) => dist(i, o)));
  const best = [...largest.values()].sort((a, b) => apart(b) - apart(a)).slice(0, REALM.seats);
  return best[int(rng, 0, best.length - 1)] ?? null;
}

/** What the powers do over the `days` that end now. No two of them think at the same moment. */
export function passPowers(game: Game, days: number): GameEvent[] {
  const { tick } = game;
  const events = [...keepSeats(game), ...landFleets(game), ...keepSeats(game)];
  const since = tick - Math.round(ticksIn(1) * days);
  if (Math.floor(tick / ticksIn(1)) > Math.floor(since / ticksIn(1))) {
    for (const power of game.powers) earn(game, power);
    events.push(...passRivalry(game));
  }
  const power = game.powers.find((p) => p.seat !== null && tick >= p.thinks);
  if (!power) return events;
  power.thinks = tick + ticksIn(REALM.thinks);
  events.push(...think(game, power));
  return events;
}

/** A power that has lost its seat runs things from its strongest island, or not at all. */
function keepSeats(game: Game): GameEvent[] {
  const events: GameEvent[] = [];
  for (const power of game.powers) {
    const { id, seat } = power;
    if (seat === null || domainOn(game, seat)?.by === id) continue;
    let best: Domain | null = null;
    for (const domain of game.domains)
      if (domain.by === id && domain.strength > (best?.strength ?? -1)) best = domain;
    power.seat = best?.island ?? null;
    if (!best) events.push(...fall(game, power));
  }
  return events;
}

/** A written home port can end a power even when it still holds outposts. */
export function defeat(game: Game, id: PowerId, terms: "keep" | "reset" = "keep"): GameEvent[] {
  const power = powerOf(game, id);
  if (terms === "reset") {
    power.wants = null;
    power.terms = { kind: "neutral", tribute: null, until: null };
  }
  if (power.seat === null) return [];
  game.domains = game.domains.filter((d) => d.by !== id);
  power.seat = null;
  return fall(game, power);
}

/** There is nothing left of it. Its fleets go home, wherever that is now. */
function fall(game: Game, power: Power): GameEvent[] {
  callHome(game, (f) => f.by === power.id);
  const over = game.powers.filter((p) => p.wars.includes(power.id));
  return [{ type: "fell", power: power.id }, ...over.map((other) => makePeace(power, other))];
}

/**
 * A day's coin from every island, less what it costs to run them all, which grows faster than they
 * do. When there isn't enough, nobody on the walls is paid, and some of them notice.
 */
function earn(game: Game, power: Power): void {
  const mine = game.domains.filter((d) => d.by === power.id);
  const left = power.coin + incomeOf(game, power);
  power.coin = Math.max(0, left);
  if (left < 0) for (const domain of mine) domain.strength *= PURSE.unpaid;
}

/** The coin a power makes in a day, after upkeep. Large ones can lose money. */
export function incomeOf(game: Pick<Game, "world" | "domains">, { id }: Power): number {
  const mine = new Set(game.domains.filter((d) => d.by === id).map((d) => d.island));
  const ports = game.world.ports.filter((p) => mine.has(p.island)).length;
  const brings = (mine.size * PURSE.island + ports * PURSE.port) * POWERS[id].earns;
  return Math.round(brings - upkeepOf(mine.size));
}
