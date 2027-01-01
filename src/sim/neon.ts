import { NEON } from "../content/neon";
import { MARKET } from "../content/seas/bleeding-edge";
import { SIGHT, TICKS_PER_SECOND } from "../content/tuning";
import { dist, type Vec } from "./geometry";
import { next, pick, type Rng, seedRng } from "./rng";
import type { Game } from "./state";
import { effectsOf } from "./trades";
import type { Island } from "./world";

export interface Neon {
  rng: Rng;
  islands: number[];
  asked: boolean;
}

/** The last view actually painted, in world units, with room for the lettering. */
export interface Watched extends Vec {
  halfWidth: number;
  halfHeight: number;
}

function shores<T extends Pick<Island, "region">>(islands: T[]) {
  const seas = new Map<number, T[]>();
  for (const island of islands) {
    const sea = seas.get(island.region);
    if (sea) sea.push(island);
    else seas.set(island.region, [island]);
  }
  return seas.values();
}

export function freshNeon(seed: string, islands: Pick<Island, "id" | "region">[]): Neon {
  const rng = seedRng(`neon:${seed}`);
  const lit: number[] = [];
  for (const sea of shores(islands)) {
    if (next(rng) < NEON.initial) lit.push(pick(rng, sea).id);
  }
  return { rng, islands: lit, asked: false };
}

export function passNeon(game: Game, view?: Watched): void {
  if (game.tick % (NEON.seconds * TICKS_PER_SECOND)) return;
  const { neon, ship, world } = game;
  const appear = game.seas[MARKET]?.facts.moreSigns ? NEON.ordered : NEON.appear;
  const sight = SIGHT.island * effectsOf(game).sight;
  const lit: number[] = [];
  for (const sea of shores(world.islands)) {
    // Always take both draws, even when someone is looking or a sign is already up.
    const roll = next(neon.rng);
    const candidate = pick(neon.rng, sea);
    const current = sea.find((i) => neon.islands.includes(i.id));
    const at = current ?? candidate;
    const watched =
      dist(ship, at) <= sight + at.reach ||
      (view &&
        Math.abs(view.x - at.x) <= view.halfWidth + at.reach &&
        Math.abs(view.y - at.y) <= view.halfHeight + at.reach);
    if (current ? watched || roll >= NEON.disappear : !watched && roll < appear) lit.push(at.id);
  }
  neon.islands = lit;
}
