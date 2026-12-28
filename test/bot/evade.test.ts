import { describe, expect, it } from "vitest";
import { evade } from "../../src/bot/hunt";
import type { HullId } from "../../src/content/hulls";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { type Game, step } from "../../src/sim/game";
import type { Vec } from "../../src/sim/geometry";
import { addBoat } from "../helpers/fight";
import { calmWind, gameAt, openSea } from "../helpers/game";

const LIKES = 1.3;

/** A sloop with coin aboard, and a pirate this far off who has seen it. */
function chased(kind: HullId = "cutter", hands = 10, coin = 500, off = 700, at = 3000): Game {
  const game = calmWind(openSea(gameAt({ x: at, y: 0 })));
  Object.assign(game, { coin, quiet: 0 });
  Object.assign(game.ship, { kind: "sloop", hands: 10, gear: ["muskets", "sails"] });
  game.ship.hold.provisions = 15;
  const gear = ["muskets", "guns"] as const;
  const ship = { kind, hands, gear: [...gear], x: at - off, y: 0, speed: 0 };
  addBoat(game, "pirate", ship, { mood: "chasing" });
  return game;
}

/** Whether they come alongside within five minutes, with the player going about business of its own. */
function isCaught(game: Game, away: boolean): boolean {
  for (let i = 0; i < 300 * TICKS_PER_SECOND; i++) {
    if (game.meeting) return true;
    if (game.boats.every((b) => b.mood !== "chasing")) return false;
    const orders = away && i % 5 === 0 ? evade(game, LIKES) : null;
    step(game, orders ?? []);
  }
  throw new Error("still at it");
}

describe("a pirate in sight", () => {
  it("is left behind by a faster ship, and has a share of its coin otherwise", () => {
    expect(isCaught(chased(), false)).toBe(true);
    expect(isCaught(chased(), true)).toBe(false);
  });

  it("isn't worth running from with nothing to lose, or little to fear, or no hope", () => {
    expect(evade(chased(), LIKES)).not.toBeNull();
    expect(evade(chased("cutter", 10, 20), LIKES)).toBeNull();
    expect(evade(chased("skiff", 2), LIKES)).toBeNull();
    const slow = chased();
    Object.assign(slow.ship, { kind: "skiff", hands: 3, gear: ["muskets"] });
    expect(evade(slow, LIKES)).toBeNull();
    // A full hold is as good as a skiff.
    const laden = chased();
    laden.ship.hold.ore = 25;
    expect(evade(laden, LIKES)).toBeNull();
  });

  it("isn't worth turning round for with a harbour nearer than they are", () => {
    const port = (away: number): Vec => ({ x: 3000 + away, y: 0 });
    expect(evade(chased(), LIKES, port(300))).toBeNull();
    expect(evade(chased(), LIKES, port(1500))).not.toBeNull();
  });

  it("isn't run from toward the rim, which asks for more", () => {
    const out = (share: number) =>
      evade(chased("cutter", 10, 500, 700, DISC.radius * share), LIKES);
    expect(out(0.5)).not.toBeNull();
    expect(out(0.779)).toBeNull();
  });
});
