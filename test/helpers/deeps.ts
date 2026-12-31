import { HULLS, type HullId } from "../../src/content/hulls";
import { type Depth, SHELF } from "../../src/content/tuning";
import { depthAt, draftBetween, watersOf } from "../../src/sim/depths";
import type { Game } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { type Island, islandById } from "../../src/sim/world";
import { anchorBy, calmWind, freshGame, noPowers } from "./game";
import { emptyIslands } from "./holdings";

/** How far the shallows go on this heading from home. */
function edgeOf({ world, home }: Game, heading: number): number {
  const { x, y } = islandById(world, home);
  let far = 0;
  const isShallow = () => {
    const off = polar(heading, far);
    return depthAt(world, { x: x + off.x, y: y + off.y }) === "shallow";
  };
  while (isShallow()) far += 5;
  return far;
}

/** A ship this far past the edge of home's shallows, or short of it, heading out, with nobody about. */
export function pastEdge(by: number, kind: HullId = "skiff", seed = "deeps"): Game {
  const game = calmWind(freshGame(seed));
  noPowers(game);
  Object.assign(game.world, { hazards: [], relics: [] });
  const home = islandById(game.world, game.home);
  // Neither toward the rim nor toward the hub, so that what is out there is deep water.
  const heading = Math.atan2(home.y, home.x) + Math.PI / 2;
  const off = polar(heading, edgeOf(game, heading) + by);
  const at = { x: home.x + off.x, y: home.y + off.y };
  Object.assign(game.ship, { kind, ...at, heading, speed: 60, sail: 2, anchored: false });
  game.ship.hands = HULLS[kind].minHands;
  game.boats = [];
  return game;
}

/** Put the player at anchor off an island of nobody's that takes a ship for water this deep to get home from. */
export function goAbroad(game: Game, over: Exclude<Depth, "shallow">): Island {
  const { world } = game;
  const home = islandById(world, game.home);
  const there = emptyIslands(game).find(
    (i) =>
      draftBetween(world, i, home) === over &&
      (over !== "deep" || world.regions[i.region]?.difficulty === 2),
  );
  if (!there) throw new Error(`nowhere is over the ${over}`);
  anchorBy(game, there);
  there.seen = true;
  return there;
}

/** Along the line to the next sea, in units outside the home border. */
export function homeBorder(g: Game) {
  const crossing = watersOf(g.world).crossings[0];
  if (!crossing) throw Error("Missing crossing");
  const { from, to } = crossing;
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  const at = (off: number) => ({
    x: (from.x + to.x) / 2 + off * Math.cos(heading),
    y: (from.y + to.y) / 2 + off * Math.sin(heading),
  });
  return { at, heading };
}

/** On the rim side of the ocean in emptyRealm, closer to a deep island than a rim one. */
export function besideOcean(game: Game) {
  Object.assign(game.ship, polar(-Math.PI / 2 - 0.2, SHELF.ocean.outer + 75), { anchored: false });
}

/** Four seas each way from home. The nearer island as the crow flies is farther by the open arc. */
export function acrossRim(game: Game) {
  const { islands, regions } = game.world;
  const ends = islands.filter((i) => regions[i.region]?.difficulty === 4);
  const from = ends.find((i) => i.x > 0);
  const opposite = ends.filter((i) => i.x < 0).sort((a, b) => a.y - b.y);
  const near = opposite[0],
    far = opposite.at(-1);
  if (!from || !near || !far) throw Error("Missing ends of the arc");
  return { from, near, far };
}
