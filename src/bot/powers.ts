import { REGION } from "../content/holdings";
import { type OuterRing, POWER_IDS, type PowerId } from "../content/powers";
import { TICKS_PER_SECOND } from "../content/tuning";
import { newGame } from "../sim/game";
import { domainOn } from "../sim/holdings";
import { passPowers } from "../sim/powers";
import { countsAsSea, regionOf } from "../sim/regions";
import { type Game, type GameEvent, ticksIn } from "../sim/state";

/** What becomes of a planet whose player never leaves harbour (T-606). */

export { step } from "../sim/game";

/** The powers move when everything slow does. */
export const STRIDE = TICKS_PER_SECOND / 2;

/** Let time pass for the powers and nobody else, which is all there is with the player at anchor. */
export function tick(game: Game): GameEvent[] {
  game.tick += STRIDE;
  return passPowers(game, STRIDE / ticksIn(1));
}

/** A planet after this many days of being left to the powers. */
export function settled(seed: string, days: number): Game {
  const game = newGame(seed);
  while (game.tick < ticksIn(days)) tick(game);
  return game;
}

/** Each power's islands, the regions it controls, and its coin, on one day. */
export interface Standing {
  day: number;
  islands: Record<PowerId, number>;
  regions: Record<PowerId, number>;
  coin: Record<PowerId, number>;
  /** Share of the ports in each ring that nobody holds. */
  free: Record<OuterRing, number>;
}

export interface Chronicle {
  seed: string;
  /** Islands outside the hub. */
  islands: number;
  standings: Standing[];
  /** Islands that changed hands in each ten days, and how many of them were another power's. */
  taken: number[];
  won: number[];
  fell: { power: PowerId; day: number }[];
  wars: { between: [PowerId, PowerId]; day: number; days: number | null }[];
}

export function standing(game: Game, day: number): Standing {
  const each = (of: (id: PowerId) => number) =>
    Object.fromEntries(POWER_IDS.map((id) => [id, of(id)])) as Record<PowerId, number>;
  const held = new Map<string, number>();
  for (const { by, island } of game.domains) {
    const region = regionOf(game, island);
    if (!countsAsSea(game.world.regions[region])) continue;
    const key = `${by} ${region}`;
    held.set(key, (held.get(key) ?? 0) + 1);
  }
  const controls = (id: PowerId) =>
    [...held].filter(([key, n]) => key.startsWith(`${id} `) && n >= REGION.hold).length;
  const freeIn = (ring: OuterRing) => {
    const ports = game.world.ports.filter(
      ({ island }) => game.world.regions[regionOf(game, island)]?.ring === ring,
    );
    return ports.filter(({ island }) => !domainOn(game, island)).length / ports.length;
  };
  return {
    day,
    free: { inner: freeIn("inner"), deep: freeIn("deep"), rim: freeIn("rim") },
    islands: each((id) => game.domains.filter((d) => d.by === id).length),
    regions: each(controls),
    coin: each((id) => game.powers.find((p) => p.id === id)?.coin ?? 0),
  };
}

/** Watch a planet for this many days, and write down how it stood every ten. */
export function watch(seed: string, days: number): Chronicle {
  const game = newGame(seed);
  const hubs = game.world.regions.filter((r) => r.ring === "hub").map((r) => r.id);
  const report: Chronicle = {
    seed,
    islands: game.world.islands.filter((i) => !hubs.includes(i.region)).length,
    standings: [standing(game, 0)],
    taken: [],
    won: [],
    fell: [],
    wars: [],
  };
  for (let day = 10; day <= days; day += 10) {
    const taken: Extract<GameEvent, { type: "taken" }>[] = [];
    while (game.tick < ticksIn(day))
      for (const event of tick(game)) {
        const now = game.tick / ticksIn(1);
        if (event.type === "taken") taken.push(event);
        if (event.type === "fell") report.fell.push({ power: event.power, day: now });
        if (event.type === "powers-war")
          report.wars.push({ between: event.between, day: now, days: null });
        if (event.type !== "powers-peace") continue;
        const war = report.wars.findLast(
          (w) => w.days === null && event.between.every((id) => w.between.includes(id)),
        );
        if (war) war.days = now - war.day;
      }
    report.taken.push(taken.length);
    report.won.push(taken.filter((t) => t.from !== null).length);
    report.standings.push(standing(game, day));
  }
  return report;
}
