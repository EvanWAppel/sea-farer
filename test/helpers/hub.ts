import { REGION } from "../../src/content/holdings";
import { givePassage } from "../../src/sim/deep-passage";
import { newGame, obey } from "../../src/sim/game";
import { type Hex, hexDistance } from "../../src/sim/hex";
import { hubIsland, regionsHeld } from "../../src/sim/hub";
import { controls } from "../../src/sim/regions";
import type { Ship } from "../../src/sim/sailing";
import type {
  Battle,
  BattleAct,
  Boat,
  Command,
  Fighter,
  Game,
  GameEvent,
  Hub,
  Works,
} from "../../src/sim/state";
import { worksAt } from "../../src/sim/works";
import { alongside, command } from "./captains";
import { crowd, type Entry } from "./company";
import { neighbours } from "./dealings";
import { anchorBy } from "./game";
import { hold, islandsIn } from "./upkeep";

/** Give a planet whose land has been cleared its middle back, which every page at sea counts on. */
export function withMiddle(game: Game): Game {
  game.world.islands.push(hubIsland(newGame(game.seed)));
  return game;
}

/** Where the machine is, in every fight about it. */
export const MIDDLE: Hex = { q: 0, r: 0 };

/** Built of old machinery, and about as strong as the cutters in `crowd`. */
const BUILT: Partial<Ship> = { kind: "cutter", hands: 8, gear: ["guns", "guns"] };

/**
 * A fight about the machine in its first round, with the player to move: wardens on one side, and the
 * player and any captains on the other. Nobody starts next to it unless told to.
 */
export function below(
  wardens: readonly Entry[],
  ours: readonly Entry[] = [],
  mine: Entry = {},
  rest: Partial<Battle> = {},
): Game {
  const built = wardens.map((e) => ({ ...e, ship: { ...BUILT, ...e.ship } }));
  const { land, works } = worksAt(MIDDLE, 1 + ours.length);
  const game = crowd(built, ours, mine, { land, works, ...rest });
  const sent = new Set(game.battle?.fighters.flatMap((f) => (f.side === "them" ? [f.boat] : [])));
  for (const boat of game.boats) if (sent.has(boat.id)) boat.kind = "warden";
  Object.assign(game.hub, { stage: "open", cleared: true, fight: "machine", tries: 2 });
  return game;
}

export const fighterOf = (game: Game, who: number): Fighter =>
  (game.battle as Battle).fighters[who] as Fighter;

export const boatBehind = (game: Game, who: number): Boat =>
  game.boats.find((b) => b.id === fighterOf(game, who).boat) as Boat;

export const farFrom = (at: Hex): number => hexDistance(at, MIDDLE);

/**
 * At anchor beside the hub with it open, in a cutter with muskets and guns, and this many captains.
 * They have sloops, or the deep water round the middle would turn them for home.
 */
export function hubGame(captains = 0, hub: Partial<Hub> = {}): Game {
  const game = neighbours();
  anchorBy(game, hubIsland(game));
  Object.assign(game.ship, { kind: "cutter", hands: 10, gear: ["muskets", "guns"] });
  Object.assign(game.hub, { stage: "open", ...hub });
  // Whoever is at the hub came through the deep and an inner sea.
  givePassage(game);
  game.inner.open = game.world.regions.filter((r) => r.ring === "inner").map((r) => r.id);
  for (let i = 0; i < captains; i++)
    alongside(
      game,
      command(game, { kind: "sloop" }, { called: `Second Kettle ${i}` }),
      -150,
      100 * i,
    );
  return game;
}

/**
 * End the fight at the hub in one act, whichever way it is to go, and see to whatever comes of it.
 * The orders go by way of `give`, for whoever else has to hear of them.
 */
export function settleBy(
  game: Game,
  how: "won" | "lost" | "fled" | "tended",
  give = (command: Command): GameEvent[] => obey(game, command),
): GameEvent[] {
  const { fighters, works } = game.battle as Battle;
  const [you, ...others] = fighters as [Fighter, ...Fighter[]];
  const act = (a: BattleAct) => give({ type: "battle", act: a });
  if (how === "tended") {
    Object.assign(works as Works, { done: (works as Works).needs - 1 });
    you.at = { q: 0, r: -2 };
    return act({ do: "tend" });
  }
  if (how === "fled") {
    Object.assign(you, { at: { q: 8, r: 0 }, facing: 0, moves: you.most });
    for (const f of others) if (f.side === "them") f.at = { q: -8, r: others.indexOf(f) };
    return act({ do: "flee" });
  }
  const [them] = others as [Fighter];
  Object.assign(you, { at: { q: 0, r: 3 }, facing: 0 });
  Object.assign(them, { at: { q: 0, r: 5 } });
  if (how === "lost") {
    game.ship.hull = 1;
    game.ship.hands = 1;
    const events: GameEvent[] = [];
    while (game.battle) events.push(...act({ do: "end" }));
    return events;
  }
  const boat = game.boats.find((b) => b.id === them.boat) as Boat;
  boat.ship.hands = 1;
  them.began = 10;
  Object.assign(them, { at: { q: 0, r: 4 }, braced: false });
  const events: GameEvent[] = [];
  while (game.battle?.stage === "fight") {
    you.acted = false;
    game.ship.hands = 10;
    events.push(...act({ do: "board", at: 1 }));
  }
  while (game.battle) events.push(...give({ type: "spoils", choose: "release", take: {} }));
  return events;
}

/** Hold enough of so many regions, home's among them, to control them. */
export function control(game: Game, regions: number): void {
  const outer = game.world.regions
    .filter((r) => islandsIn(game, r.id).length >= REGION.hold)
    .sort((a, b) => a.difficulty - b.difficulty)
    .map((r) => r.id);
  for (const region of outer) {
    if (regionsHeld(game) >= regions) return;
    for (const island of islandsIn(game, region).slice(0, REGION.hold)) {
      if (controls(game, region)) break;
      if (!game.holdings.some((h) => h.island === island)) hold(game, island, { garrison: 5 });
    }
  }
}
