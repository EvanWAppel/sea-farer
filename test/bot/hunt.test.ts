import { describe, expect, it } from "vitest";
import { deal, flee, hunt, newHunter } from "../../src/bot/hunt";
import { TRAFFIC } from "../../src/content/boats";
import { type Game, step } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { type Boat, ticksIn } from "../../src/sim/state";
import { addBoat, meet } from "../helpers/fight";
import { calmWind, gameAt, openSea } from "../helpers/game";
import { give } from "../helpers/powers";

const STRONG = { kind: "cutter", hands: 10, gear: ["muskets", "guns"] } as const;
const WEAK = { kind: "skiff", hands: 2, gear: ["muskets"] } as const;
type Side = typeof STRONG | typeof WEAK;

/** At sea with nothing about but one boat of the Bureau's. */
function sea(kind: Boat["kind"], mine: Side, theirs: Side, terms: "peace" | "war", off = 700) {
  const game = calmWind(openSea(gameAt({ x: 3000, y: 0 })));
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
