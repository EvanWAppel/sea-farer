import { describe, expect, it } from "vitest";
import { deal, flee, hunt, newHunter } from "../../src/bot/hunt";
import { TRAFFIC } from "../../src/content/boats";
import { givePassage } from "../../src/sim/deep-passage";
import { type Command, type Game, newGame, step } from "../../src/sim/game";
import { dist, type Vec } from "../../src/sim/geometry";
import { powerOf } from "../../src/sim/powers";
import { type Boat, ticksIn } from "../../src/sim/state";
import { coastRadius, type Island } from "../../src/sim/world";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { calmWind, gameAt, openSea } from "../helpers/game";
import { give } from "../helpers/powers";

const STRONG = { kind: "cutter", hands: 10, gear: ["muskets", "guns"] } as const;
const WEAK = { kind: "skiff", hands: 2, gear: ["muskets"] } as const;
type Side = typeof STRONG | typeof WEAK;

/** At sea with nothing about but one boat of the Bureau's. */
function sea(kind: Boat["kind"], mine: Side, theirs: Side, terms: "peace" | "war", off = 700) {
  const game = calmWind(openSea(gameAt({ x: 3000, y: 0 })));
  givePassage(game);
  Object.assign(game.ship, { ...mine, gear: [...mine.gear] });
  // With an island to its name, or there would be nobody left to be at war with.
  give(game, "bureau", game.home);
  powerOf(game, "bureau").terms.kind = terms;
  const ship = { ...theirs, gear: [...theirs.gear], x: 3000 + off, y: 0, speed: 0 };
  const boat = addBoat(game, kind, ship, { flag: "bureau" });
  return { game, boat };
}

/** Let it get away, or not, for this many ticks. */
function sail(game: Game, ticks: number): void {
  for (let i = 0; i < ticks && !game.battle; i++)
    step(game, i % 5 === 0 ? (flee(game, true) ?? []) : []);
}

describe("the bot and the powers", () => {
  it("lets boats under a flag go by at peace, and hunts an enemy's", () => {
    for (const kind of ["trader", "patrol"] as const) {
      const at = sea(kind, STRONG, WEAK, "peace", 150);
      expect(hunt(at.game, newHunter()).some((o) => o.type === "hail")).toBe(false);
      meet(at.game, at.boat, { talked: true });
      expect(deal(at.game, true)).toEqual([{ type: "part" }]);
      const war = sea(kind, STRONG, WEAK, "war", 150);
      expect(hunt(war.game, newHunter())).toEqual([{ type: "hail", boat: war.boat.id }]);
      meet(war.game, war.boat, { talked: true });
      expect(["demand", "attack"]).toContain(deal(war.game, true)?.[0]?.type);
    }
  });

  it("never goes after its own captains, nor fights one it has met", () => {
    const { game, boat } = sea("trader", STRONG, WEAK, "peace", 150);
    delete boat.flag;
    boat.captain = 1;
    expect(hunt(game, newHunter()).some((o) => o.type === "hail")).toBe(false);
    meet(game, boat, { talked: true });
    expect(deal(game, true)).toEqual([{ type: "part" }]);
  });

  it.each([
    [10, "commandeer"],
    [2, "loot"],
  ])("with %i hands, wants to %s a bigger ship it has beaten", (hands, choose) => {
    const { game, boat } = sea("pirate", WEAK, WEAK, "peace");
    Object.assign(boat.ship, { kind: "sloop", hold: { ...boat.ship.hold, glow: 2 } });
    game.ship.hands = hands;
    joinBattle(game, boat, {}, { out: "struck" }, { stage: "spoils" });
    const [order] = deal(game, true) ?? [];
    expect(order).toMatchObject({ type: "spoils", choose });
    expect(step(game, [order as Command]).map((e) => e.type)).not.toContain("refused");
    expect(game.ship.kind).toBe(choose === "loot" ? "skiff" : "sloop");
  });

  it("has searched a region once it is off the land on top of its middle", () => {
    const game = newGame("planet 3");
    givePassage(game);
    const covers = (i: Island, r: Vec) =>
      dist(i, r) + 700 < coastRadius(i, Math.atan2(r.y - i.y, r.x - i.x));
    const land = game.world.islands.find((i) => {
      const region = game.world.regions[i.region] as Vec;
      return i.reach > 1000 && covers(i, region);
    }) as Island;
    const ship = gameAt({ x: land.x + land.reach + 300, y: land.y }).ship;
    Object.assign(game.ship, { ...ship, hands: 8, anchored: false });
    game.boats = [];
    const me = newHunter();
    hunt(game, me);
    expect(me.searched).toContain(land.region);
  });

  it("runs from a patrol that would beat it, and only while it is being chased", () => {
    const { game, boat } = sea("patrol", WEAK, STRONG, "war");
    expect(flee(game, true)).toBeNull();
    boat.mood = "chasing";
    sail(game, ticksIn(0.1));
    expect(game.ship.x).toBeLessThan(2700);
    game.quiet = game.tick + ticksIn(TRAFFIC.quiet);
    expect(flee(game, true)).toBeNull();
  });

  it("stands and fights one that it can beat, unless it has nothing to fight with", () => {
    const { game, boat } = sea("patrol", STRONG, WEAK, "war");
    boat.mood = "chasing";
    expect(flee(game, true)).toBeNull();
    expect(flee(game, false)).not.toBeNull();
  });

  it("makes for a port when that is nearer to it than to them", () => {
    const { game, boat } = sea("patrol", WEAK, STRONG, "war", -1200);
    boat.mood = "chasing";
    const [home] = game.world.islands;
    if (!home) throw new Error("no land");
    // Somebody's who has nothing against it, or it would be shut.
    game.world.islands.push({ ...home, id: 999, x: 3000, y: 900 });
    game.world.ports = [{ island: 999 } as never];
    sail(game, ticksIn(0.04));
    // Without one it would have gone straight away from them, with the wind.
    expect(game.ship.y).toBeGreaterThan(150);
    expect(Math.abs(game.ship.x - 3000)).toBeLessThan(game.ship.y);
  });
});
