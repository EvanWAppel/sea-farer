import { GOOD_IDS } from "../content/goods";
import { HULLS } from "../content/hulls";
import { LESSON_IDS } from "../content/lessons";
import { LOCAL } from "../content/reasonable";
import { TEST_GAME } from "../content/test-games";
import { UR_GAMESH } from "../content/ur-gamesh";
import { berth, moor } from "./berth";
import { givePassage } from "./deep-passage";
import { tooDeepAt } from "./deeps";
import { levelOf, TOP_LEVEL, xpFor } from "./experience";
import { nearEdge } from "./fields";
import { dist, polar, TAU, wrap } from "./geometry";
import { freshName, walkOut } from "./people";
import { onRim } from "./regions";
import { type Game, type GameEvent, isHeld, refuse, secondsOf } from "./state";
import { regionAt } from "./world";

/**
 * Test games (D-080): for trying things out without earning them first. A game is one from the
 * moment it is begun, or never. Coin and the stores at home are made good after every order,
 * nothing takes goods but a fire, and the crew doesn't eat. The rest goes by the rules, the room on a queue
 * and in a hold and the needs of other islands included, or there would be nothing to test.
 *
 * What takes no goods is whatever asks a price in them: `pay` in port.ts, which everything made,
 * built, claimed, mended and settled goes through, a patch at sea, and feeding old machinery.
 */

/** Make good whatever a test game has spent. */
export function topUp(game: Game): void {
  if (!game.testing) return;
  game.coin = Math.max(game.coin, TEST_GAME.coin);
  for (const good of GOOD_IDS) game.stores[good] = Math.max(game.stores[good], TEST_GAME.goods);
}

/** What stands in the way of any shortcut a test game has. */
export function testBar(game: Game) {
  if (!game.testing) return "not-a-test";
  return isHeld(game) ? "engaged" : null;
}

/** Go up one level, to where it begins. Only a test game can, as its queue goes by the level too. */
export function levelUp(game: Game): GameEvent[] {
  const bar = testBar(game);
  if (bar) return refuse(bar);
  const level = levelOf(game) + 1;
  if (level > TOP_LEVEL) return refuse("top-level");
  game.xp = xpFor(level);
  return [{ type: "level", level }];
}

/** The title offers the rim, the whole deep and all inner seas. A restart can be farther in. */
export function startInSea(game: Game, region: number): void {
  const { world, ship, sky } = game;
  const sea = world.regions[region];
  if (!game.testing || !sea) throw new Error("invalid test sea");
  const { gear, oil, spacing, bearings, limit } = TEST_GAME.voyage;
  game.memory.quick = sea.name === UR_GAMESH;
  game.region = region;
  game.player = freshName(game);
  game.taught = [...LESSON_IDS];
  game.firstDrive = false;
  ship.kind = onRim(sea) ? "brig" : sea.ring === "inner" ? "leviathan" : "frigate";
  if (sea.ring === "inner") {
    game.inner.open.push(region);
    game.inner.launched = true;
  }
  if (!onRim(sea)) givePassage(game);
  ship.drive = "diesel";
  ship.gear = [...gear];
  ship.hands = HULLS[ship.kind].maxHands;
  ship.hold.provisions = LOCAL.provisions;
  ship.hold.oil = oil;
  ship.anchored = false;
  for (const island of world.islands) if (island.region === region) island.seen = true;

  // Give a gathering storm its full reach. Don't move it or change the forecast.
  const avoid = [
    ...world.islands,
    ...world.hazards,
    ...sky.systems.filter((s) => s.kind === "storm"),
  ];
  for (let far = 0; far <= limit; far += spacing) {
    for (let n = 0; n < (far ? bearings : 1); n++) {
      const offset = polar((n * TAU) / bearings, far);
      const at = { x: sea.x + offset.x, y: sea.y + offset.y };
      if (nearEdge(at) || regionAt(world, at).id !== region) continue;
      if (avoid.some((p) => dist(p, at) <= p.reach + spacing) || tooDeepAt(game, at)) continue;
      Object.assign(ship, at);
      return;
    }
  }
  throw new Error(`no clear water in sea ${region}`);
}

/** Move only the ship. Dropping anchor, and whatever that begins, is still the player's order. */
export function testIsland(game: Game, id: number): GameEvent[] {
  const bar = testBar(game);
  if (bar) return refuse(bar);
  const { world, ship } = game;
  const island = world.islands.find((i) => i.id === id);
  if (
    !island ||
    (island.region !== regionAt(world, ship).id && !(game.memory.quick && id === game.home))
  )
    return refuse("not-now");
  const heading = wrap(berth(world, island, secondsOf(game)));
  const events = walkOut(game);
  delete game.course;
  delete ship.rounding;
  game.work = null;
  Object.assign(ship, moor(island, heading, ship.kind), {
    heading,
    anchored: false,
    aground: null,
    sail: 0,
    speed: 0,
    turn: 0,
    rudder: 0,
  });
  return events;
}
