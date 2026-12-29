import { HULLS, type HullId } from "../../src/content/hulls";
import { depthAt } from "../../src/sim/depths";
import { type Game, newGame } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { islandById } from "../../src/sim/world";
import { calmWind, noPowers } from "./game";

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
  const game = calmWind(newGame(seed));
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
