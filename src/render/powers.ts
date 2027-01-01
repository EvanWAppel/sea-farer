import { REGION } from "../content/holdings";
import { HEARD } from "../content/power-words";
import type { PowerId } from "../content/powers";
import { trackOf } from "../sim/fleets";
import { dist, type Vec } from "../sim/geometry";
import { placeOf, powerOf } from "../sim/powers";
import { countsAsSea, landOf } from "../sim/regions";
import type { Boat, Fleet, Game } from "../sim/state";
import type { Access } from "../sim/waterway";
import { type Camera, inView, toScreen } from "./camera";
import { POWER_INK } from "./ink";
import { drawCount, drawSeals, drawStandards, flagCounts, type Marked } from "./signs";

/** What the chart shows of the other powers: only what the player has seen, or a friend has shown them. */
export interface Realms {
  /** Who holds each island that has been seen, if a power does. */
  owners: Map<number, PowerId>;
  /** Which powers are known to control each region, by its id. */
  regions: PowerId[][];
}

export function realmsSeen(game: Pick<Game, "world" | "domains">): Realms {
  const held = new Map(game.domains.map((d) => [d.island, d.by]));
  const owners = new Map<number, PowerId>();
  const regions = game.world.regions.map((): PowerId[] => []);
  const counts = new Map<string, number>();
  for (const { id, region, seen } of game.world.islands) {
    const by = held.get(id);
    if (!seen || !by) continue;
    owners.set(id, by);
    if (!countsAsSea(game.world.regions[region])) continue;
    const key = `${region} ${by}`;
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    if (n === REGION.hold) regions[region]?.push(by);
  }
  return { owners, regions };
}

/** Fleets the player knows of: whoever is coming for them, whatever a friend has out, and what can be seen. */
export function fleetsKnown(game: Game): Fleet[] {
  const { fleets, ship, holdings, home } = game;
  if (fleets.length === 0) return [];
  const mine = new Set(holdings.map((h) => h.island));
  const posts = [ship, ...[home, ...mine].map((id) => landOf(game, id))];
  return fleets.filter((fleet) => {
    if (fleet.why === "attack" && mine.has(fleet.to)) return true;
    if (powerOf(game, fleet.by).terms.kind === "pact") return true;
    const at = placeOf(game, fleet);
    return posts.some((post) => dist(post, at) <= HEARD.fleets);
  });
}

/** How many points a fleet's course is drawn with. It can go round the hub. */
const STEPS = 12;

/** Where a fleet still has to go, from where it is now. */
export function courseOf(
  game: Pick<Game, "world" | "tick">,
  fleet: Pick<Fleet, "from" | "to" | "left" | "lands">,
  draft?: Access,
): Vec[] {
  const { lands } = fleet;
  const { tick } = game;
  const at = trackOf(game, fleet, draft);
  return Array.from({ length: STEPS + 1 }, (_, i) => at(tick + ((lands - tick) * i) / STEPS));
}

/** Whether any of the line between two places could be on the screen. */
const crosses = ({ width, height }: Camera, a: Vec, b: Vec): boolean =>
  Math.min(a.x, b.x) < width &&
  Math.min(a.y, b.y) < height &&
  Math.max(a.x, b.x) > 0 &&
  Math.max(a.y, b.y) > 0;

/** Fleets on their way, and where to. If the player has never seen the place, only the fleet. */
export function drawFleets(
  ctx: CanvasRenderingContext2D,
  game: Game,
  camera: Camera,
  boats: readonly Boat[],
): void {
  const known = fleetsKnown(game);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const fleet of known) {
    if (!landOf(game, fleet.to).seen) continue;
    const points = courseOf(game, fleet).map((at) => toScreen(camera, at));
    ctx.strokeStyle = POWER_INK[fleet.by];
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 4]);
    // Round ends on every dash take longer than all the rest of it.
    ctx.lineCap = "butt";
    ctx.beginPath();
    for (const [i, to] of points.entries()) {
      const from = points[i - 1];
      // Every dash costs time, on the screen or off it.
      if (!from || !crosses(camera, from, to)) continue;
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = "round";
    drawHead(ctx, points.at(-2) as Vec, points.at(-1) as Vec);
  }
  // One that is in sight is a boat, with a flag of its own.
  const met = new Set(boats.map((b) => b.fleet));
  const seals = known
    .filter((fleet) => !met.has(fleet.id))
    .map((fleet): Marked => ({ by: fleet.by, ...toScreen(camera, placeOf(game, fleet)) }));
  drawSeals(ctx, seals, 1);
}

/** An arrowhead at the end of a line. */
export function drawHead(ctx: CanvasRenderingContext2D, from: Vec, to: Vec): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  for (const turn of [2.6, 0, -2.6]) {
    const size = turn === 0 ? 0 : 8;
    ctx.lineTo(to.x + Math.cos(angle + turn) * size, to.y + Math.sin(angle + turn) * size);
  }
  ctx.stroke();
}

/** A flag on every island the powers are known to hold. */
export function drawOwners(
  ctx: CanvasRenderingContext2D,
  game: Game,
  { owners }: Realms,
  camera: Camera,
  whole: boolean,
): void {
  const flags: (Marked & { region: number })[] = [];
  for (const [id, by] of owners) {
    const island = landOf(game, id);
    if (inView(camera, island, 40 / camera.zoom))
      flags.push({ by, region: island.region, ...toScreen(camera, island) });
  }
  if (!whole) {
    drawStandards(ctx, flags, 1);
    return;
  }
  const counts = flagCounts(flags);
  drawStandards(
    ctx,
    flags.filter((m) => counts.get(m) !== 0),
    0.72,
  );
  for (const [at, count] of counts) if (count) drawCount(ctx, at, count);
}
