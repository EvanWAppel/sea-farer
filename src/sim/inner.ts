import { BLOCKADE as B, GUARDS, type Guard, LINES } from "../content/breaking-in";
import { HULLS } from "../content/hulls";
import { dist, type Vec } from "./geometry";
import { onRim } from "./regions";
import { written } from "./sea-memory";
import type { Game } from "./state";
import { type Region, regionAt, type World } from "./world";

export function missingSeas(g: Game) {
  return g.world.regions
    .filter((r) => r.ring === "deep" && written(g.world, r.id) && g.seas[r.name]?.settled == null)
    .map((r) => r.name);
}
export function innerWarning(g: Game) {
  const open = g.world.regions.filter((r) => g.inner.open.includes(r.id));
  const left = missingSeas(g);
  const closed = g.world.regions.some((r) => r.ring === "inner" && !open.includes(r));
  return [
    closed && (left.length ? B.missing(left) : B.need),
    open.length && B.open(open.map((r) => r.name)),
  ]
    .filter(Boolean)
    .join(" ");
}

export function inside(r: Region) {
  return r.ring === "inner" || r.ring === "hub" || (r.ring === "stopover" && !onRim(r));
}

/** The stopovers in the gaps have no blockade of their own. Split them between their neighbours. */
export function sideAt(world: World, at: Vec) {
  return world.regions
    .filter((r) => r.ring === "inner")
    .reduce((a, b) => (dist(a, at) < dist(b, at) ? a : b));
}
/** A seat can move. Its line stays where the power began. */
export function postGuards(g: Game) {
  const guards: Record<number, Guard> = {};
  const sides = g.world.regions.filter((r) => r.ring === "inner");
  const powers = Object.keys(GUARDS) as Guard[];
  for (const by of powers) {
    const home = sides.find((r) => r.name === GUARDS[by].sea);
    if (home) guards[home.id] = by;
  }
  for (const p of g.powers) {
    if (p.id === "unmoored" || !powers.includes(p.id) || Object.values(guards).includes(p.id))
      continue;
    const id = g.world.islands.find((i) => i.id === p.seat)?.region;
    if (id !== undefined && sides.some((r) => r.id === id)) guards[id] ??= p.id;
  }
  const left = powers.filter((by) => !Object.values(guards).includes(by));
  for (const r of sides) guards[r.id] ??= left.shift() ?? "nobles";
  return guards;
}
export function guard(g: Game, side: number) {
  const by = g.inner.guards[side];
  if (!by) throw Error("missing blockade");
  return by;
}
export function guardHail(g: Game, side: number) {
  return LINES[guard(g, side)];
}

export function barred(g: Game, ship: Game["ship"], from: Vec, to: Vec) {
  const end = regionAt(g.world, to);
  if (!inside(end) || inside(regionAt(g.world, from))) return false;
  const side = end.ring === "inner" ? end : sideAt(g.world, to);
  return HULLS[ship.kind].draft !== "ocean" || !g.inner.open.includes(side.id);
}
