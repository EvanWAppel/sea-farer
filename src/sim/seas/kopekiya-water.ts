import { ICE, notices, RESUME, RULES, SEA, words } from "../../content/seas/kopekiya";
import { HULL, TICKS_PER_SECOND } from "../../content/tuning";
import { dist, polar, TAU } from "../geometry";
import { blankSea } from "../sea-memory";
import { type Boat, type Game, type GameEvent, secondsOf } from "../state";
import { atCoast, type Region, regionAt } from "../world";

export const barefoot = (g: Game) =>
  g.world.regions[g.region]?.name === SEA && !g.seas[SEA]?.facts.shoes && !firebrand(g);
export const visiting = (g: Game, id: number) => g.seas[SEA]?.facts[`visit${id}`] === true;
export function anchorHere(g: Game): GameEvent[] {
  if (g.world.regions[g.region]?.name !== SEA) return [];
  const island = g.world.islands.find((i) => i.region === g.region && atCoast(i, g.ship));
  if (!island || visiting(g, island.id)) return [];
  g.seas[SEA] ??= blankSea();
  const m = g.seas[SEA];
  m.facts[`visit${island.id}`] = true;
  return island.name === "Pechat" ? [{ type: "claim-log", text: notices.stamp }] : [];
}
export function resume(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (!f?.resume) return;
  const claimed = g.world.islands
    .filter(
      (i) =>
        g.holdings.some((h) => h.island === i.id) ||
        g.claims.problems.some((p) => p.island === i.id && p.claimed),
    )
    .map((i) => i.name);
  return [
    RESUME,
    notices.resume(g.player ?? "", claimed, g.losses),
    f.approved ? notices.approved : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function ice(g: Game, sea: Region) {
  const out = [];
  const phase = (secondsOf(g) * TAU) / ICE.period;
  for (let n = 0; n < ICE.count; n++) {
    const offset = polar(phase + n * TAU * Math.SQRT2, ICE.inner + n * ICE.spacing);
    const at = { x: sea.x + offset.x, y: sea.y + offset.y };
    if (!g.world.islands.some((i) => i.region === sea.id && dist(i, at) < i.reach + ICE.clear))
      out.push(at);
  }
  return out;
}
export function passIce(g: Game): GameEvent[] {
  const sea = g.world.regions[g.region];
  if (
    sea?.name !== SEA ||
    g.ship.anchored ||
    !ice(g, sea).some((at) => dist(at, g.ship) <= ICE.radius)
  )
    return [];
  const before = g.ship.hull;
  g.ship.hull = Math.max(0, before - ICE.wear / TICKS_PER_SECOND);
  if (before >= HULL.holed && g.ship.hull < HULL.holed) return [{ type: "holed" }];
  return g.tick % TICKS_PER_SECOND === 0 ? [{ type: "claim-log", text: notices.ice }] : [];
}
export function inspector(g: Game, b: Boat) {
  return (
    b.kind === "pirate" &&
    g.world.regions[g.region]?.name === SEA &&
    g.seas[SEA]?.settled == null &&
    regionAt(g.world, b.ship).name === SEA
  );
}
export function inspection(g: Game, b: Boat) {
  if (g.meeting?.toll == null || !inspector(g, b)) return;
  return g.gender === "neither"
    ? words.neither
    : g.seas[SEA]?.facts.resume
      ? `${words.papers} ${notices.wrong}`
      : words.papers;
}
export const bureaucrat = (g: Game) => !!g.seas[SEA]?.facts.organized;
export const firebrand = (g: Game) => !!g.seas[SEA]?.facts.forged;
export const patrolRange = (g: Game, b: Boat) =>
  b.kind === "patrol" && b.flag && b.flag !== "unmoored"
    ? bureaucrat(g)
      ? 0
      : firebrand(g)
        ? RULES.hesitate
        : 1
    : 1;
