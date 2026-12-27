import { POWER_IDS, POWERS, type PowerId, REALM, VIEW } from "../content/powers";
import { dist } from "./geometry";
import { outerRing } from "./regions";
import { int, type Rng, range, seedRng } from "./rng";
import type { Domain, Game, GameEvent, Power } from "./state";
import { type Island, islandById } from "./world";

/** The other powers: where they are, what they want, and what they do about it (T-601, T-602). */

export function powerOf(game: Pick<Game, "powers">, id: PowerId): Power {
  const power = game.powers.find((p) => p.id === id);
  if (!power) throw new Error(`no power ${id}`);
  return power;
}

/**
 * Where the powers begin. It belongs to the planet, not to chance, and leaves alone whatever the
 * player already has, so that a game begun before there were powers can have them too.
 */
export function seatPowers(
  game: Pick<Game, "seed" | "world" | "home" | "holdings" | "tick">,
): Pick<Game, "powers" | "domains"> {
  const { seed, world, tick } = game;
  const rng = seedRng(`powers:${seed}`);
  const home = islandById(world, game.home);
  const free = new Set(
    world.islands.filter(
      (i) =>
        world.regions[i.region]?.ring !== "hub" &&
        dist(i, home) >= REALM.clear &&
        !game.holdings.some((h) => h.island === i.id),
    ),
  );
  const domains: Domain[] = [];
  const seats: Island[] = [];
  const powers = POWER_IDS.map((id): Power => {
    const { ring, islands, coin, walls } = POWERS[id];
    const places = [...free].filter((i) => outerRing(game, i.region) === ring);
    const seat = seatFor(rng, places, [home, ...seats]);
    if (seat) seats.push(seat);
    const near = seat
      ? [...free].sort((a, b) => dist(a, seat) - dist(b, seat)).slice(0, islands)
      : [];
    for (const island of near) {
      free.delete(island);
      const usual = REALM.strength[outerRing(game, island.region)] * walls;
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
      terms: { kind: "peace", until: null, tribute: null },
      wants: null,
      // Not all at once.
      thinks: tick + int(rng, 1, 1000),
      hears: tick,
    };
  });
  for (const [i, one] of powers.entries())
    for (const other of powers.slice(i + 1)) {
      const view = Math.round(range(rng, ...VIEW.others));
      one.toward[other.id] = view;
      other.toward[one.id] = view;
    }
  return { powers, domains };
}

/**
 * One of the places farthest from everybody already seated: the largest island in its region. Null
 * if there is nowhere, as on the small planets that saves from version 1 have.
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

/** What the powers do over the `days` that end now. */
export function passPowers(_game: Game, _days: number): GameEvent[] {
  return [];
}
