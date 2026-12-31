import { FIELD } from "../content/battle";
import { CONTEST } from "../content/hub";
import { DISC } from "../content/tuning";
import { calmAt } from "./beasts";
import { currentAt } from "./fields";
import { dist, polar, type Vec } from "./geometry";
import {
  ahead,
  FACINGS,
  type Facing,
  facingOf,
  type Hex,
  hexDistance,
  hexesWithin,
  hexKey,
  hexPoint,
  sameHex,
} from "./hex";
import { currentShare, windIn } from "./relics";
import { type Battle, type Game, secondsOf } from "./state";
import { worksAt } from "./works";
import { coastRadius, type World } from "./world";

const MIDDLE: Hex = { q: 0, r: 0 };

/** Whether this place is ashore, or within `off` of it. */
function isAshore(world: Pick<World, "islands">, at: Vec, off = 0): boolean {
  return world.islands.some((island) => {
    const d = dist(at, island);
    if (d >= island.reach + off) return false;
    return d < coastRadius(island, Math.atan2(at.y - island.y, at.x - island.x)) + off;
  });
}

/** The hexes that are land on a map centred here: middle ashore, or half of what is around it. */
export function landAround(world: World, centre: Vec): Hex[] {
  const wide = FIELD.hex * (FIELD.radius + 1);
  const near = { islands: world.islands.filter((i) => dist(i, centre) < i.reach + wide) };
  if (near.islands.length === 0) return [];
  return hexesWithin(FIELD.radius).filter((hex) => {
    const { x, y } = hexPoint(hex, FIELD.hex);
    const middle = { x: centre.x + x, y: centre.y + y };
    if (isAshore(near, middle)) return true;
    const ashore = FACINGS.filter((f) => {
      const off = hexPoint(ahead(MIDDLE, f), FIELD.hex * 0.4);
      return isAshore(near, { x: middle.x + off.x, y: middle.y + off.y });
    });
    return ashore.length >= FACINGS.length / 2;
  });
}

/** Where to centre the map: here, or the nearest place that isn't mostly land. */
function wetterPlace(world: World, at: Vec): { centre: Vec; land: Hex[] } {
  const most = FIELD.mostLand * hexesWithin(FIELD.radius).length;
  let best = { centre: at, land: landAround(world, at) };
  for (let off = 1; off <= FIELD.look && best.land.length > most; off++)
    for (let i = 0; i < 12 && best.land.length > most; i++) {
      const step = polar((i * Math.PI) / 6, off * FIELD.hex);
      const centre = { x: at.x + step.x, y: at.y + step.y };
      const land = landAround(world, centre);
      if (land.length < best.land.length) best = { centre, land };
    }
  return best;
}

/** The largest stretch of water on the map that is all one piece. */
export function openWater(land: readonly Hex[]): Hex[] {
  const ashore = new Set(land.map(hexKey));
  const left = new Set(
    hexesWithin(FIELD.radius)
      .map(hexKey)
      .filter((k) => !ashore.has(k)),
  );
  let best: Hex[] = [];
  for (const start of hexesWithin(FIELD.radius)) {
    if (!left.delete(hexKey(start))) continue;
    const sea = [start];
    for (const at of sea)
      for (const f of FACINGS) {
        const next = ahead(at, f);
        if (left.delete(hexKey(next))) sea.push(next);
      }
    if (sea.length > best.length) best = sea;
  }
  return best;
}

/** Where two ships start: on the line between them if they can, in the same water, with room to move. */
export function startingPlaces(land: readonly Hex[], bearing: number): [Hex, Hex] {
  const water = openWater(land);
  const wet = new Set(water.map(hexKey));
  const free = water.filter(
    (h) => FACINGS.filter((f) => wet.has(hexKey(ahead(h, f)))).length >= FIELD.room,
  );
  const half = polar(bearing, FIELD.apart / 2);
  /** How far each free hex is from where a ship would ideally be. */
  const offs = (side: number) =>
    free.map((hex) => {
      const { x, y } = hexPoint(hex);
      return { hex, off: Math.hypot(x - half.x * side, y - half.y * side) };
    });
  const theirs = offs(1);
  let best: [Hex, Hex] | null = null;
  let bestOff = Number.POSITIVE_INFINITY;
  for (const { hex: a, off: offA } of offs(-1))
    for (const { hex: b, off: offB } of theirs) {
      if (offA + offB >= bestOff || sameHex(a, b)) continue;
      // Being the right distance apart matters more than being in the right place.
      const wrong = Math.abs(hexDistance(a, b) - FIELD.apart);
      const total = offA + offB + wrong * FIELD.radius;
      if (total >= bestOff) continue;
      best = [a, b];
      bestOff = total;
    }
  if (!best) throw new Error("nowhere on this map to float two ships");
  return best;
}

/** What putting a ship a hex nearer to or farther from its lead than two costs, and near an enemy. */
const LOOSE = 2;
const CROWDED = 4;

/**
 * Where the ships that came with one of the two start: near it, with room to move, and as far from
 * the other side as it is, or so many hexes nearer.
 */
export function placesBeside(
  land: readonly Hex[],
  [mine, theirs]: readonly [Hex, Hex],
  taken: readonly Hex[],
  count: number,
  nearer = 0,
): Hex[] {
  const water = openWater(land);
  const wet = new Set(water.map(hexKey));
  const apart = hexDistance(mine, theirs) - nearer;
  const cost = (at: Hex) =>
    LOOSE * Math.abs(hexDistance(at, mine) - 2) +
    CROWDED * Math.max(0, apart - hexDistance(at, theirs)) +
    Math.max(0, hexDistance(at, theirs) - apart) +
    (FACINGS.filter((f) => wet.has(hexKey(ahead(at, f)))).length < FIELD.room ? CROWDED : 0);
  const free = water.filter((h) => !taken.some((t) => sameHex(t, h)));
  return free.sort((a, b) => cost(a) - cost(b)).slice(0, count);
}

export type Field = Pick<Battle, "land" | "wind" | "drift" | "works"> & { places: [Hex, Hex] };

/** The sea around two ships, as a map to fight on. `places` are where the two of them start. */
export function fieldAround(game: Game, a: Vec, b: Vec): Field {
  const { centre, land } = wetterPlace(game.world, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // The field has one wind. Bellows and a hush affect it, a ship's heading never does.
  const wind = windIn(game.world, centre, secondsOf(game));
  return {
    land,
    wind: { to: facingOf(wind.to), strength: wind.strength * calmAt(game, centre) },
    drift: driftAt(game, centre),
    places: startingPlaces(land, Math.atan2(b.y - a.y, b.x - a.x)),
  };
}

/**
 * The water around the machine. Everybody starts on the same side of it, with the wardens in between
 * and nothing in the way of leaving. The wind gets down there somehow, and the current doesn't.
 */
export function fieldBelow(game: Game, ships: number): Required<Field> {
  const wind = windIn(game.world, game.ship, secondsOf(game));
  const from = facingOf(Math.atan2(game.ship.y, game.ship.x));
  const out = (far: number) =>
    Array.from({ length: far }).reduce<Hex>((at) => ahead(at, from), MIDDLE);
  return {
    ...worksAt(MIDDLE, ships),
    wind: { to: facingOf(wind.to), strength: wind.strength },
    drift: null,
    places: [out(CONTEST.start + FIELD.apart), out(CONTEST.start)],
  };
}

function driftAt(game: Game, at: Vec): { to: Facing; every: number } | null {
  const current = currentAt(game.world, at);
  const speed = Math.hypot(current.x, current.y) * currentShare(game, at);
  if (speed < FIELD.slack) return null;
  return {
    to: facingOf(Math.atan2(current.y, current.x)),
    every: Math.max(1, Math.round(FIELD.drift / speed)),
  };
}

/**
 * The nearest clear water to a place, `off` from it or more, looking first along `toward`. Never
 * farther out than the place itself once past the last of the land, where there is no way back.
 */
export function clearWaterNear(world: World, at: Vec, radius: number, off = 0, toward = 0): Vec {
  const outermost = Math.max(Math.hypot(at.x, at.y), DISC.radius - DISC.landLimit);
  for (let far = off; far <= DISC.radius; far += FIELD.hex / 2)
    for (const turn of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
      const step = polar(toward + (turn * Math.PI) / 6, far);
      const spot = { x: at.x + step.x, y: at.y + step.y };
      // Four times its size is what it takes to count as no longer aground.
      if (Math.hypot(spot.x, spot.y) <= outermost && !isAshore(world, spot, radius * 4))
        return spot;
    }
  throw new Error("no water left on the planet");
}
