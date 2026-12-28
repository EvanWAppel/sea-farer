import { describe, expect, it } from "vitest";
import { FOLLOWER } from "../../src/content/rim";
import { isFond, swim } from "../../src/sim/beasts";
import { dist } from "../../src/sim/geometry";
import { ticksIn } from "../../src/sim/state";
import { addBeast, outThere } from "../helpers/edge";
import { ofType, run } from "../helpers/game";

const followed = (provisions = 25, off: number = FOLLOWER.keeps) => {
  const game = outThere();
  game.ship.hold.provisions = provisions;
  game.ship.anchored = true;
  return { game, beast: addBeast(game, "follower", off) };
};
const throwIt = (amount: number) => [{ type: "jettison", good: "provisions", amount }] as const;

describe("the follower", () => {
  it("comes up to its distance, and no nearer", () => {
    const { game, beast } = followed(25, 600);
    for (let i = 0; i < 30 * 10; i++) swim(game);
    expect(dist(beast, game.ship)).toBeCloseTo(FOLLOWER.keeps, 0);
    beast.x = game.ship.x + 100;
    for (let i = 0; i < 30 * 5; i++) swim(game);
    expect(dist(beast, game.ship)).toBeGreaterThan(FOLLOWER.keeps - 65);
  });

  it("now and then has some of the provisions", () => {
    const { game, beast } = followed();
    beast.next = game.tick;
    const events = ofType(run(game, 15), "beast-ate");
    expect(events).toHaveLength(1);
    const [least, most] = FOLLOWER.helping;
    const ate = 25 - game.ship.hold.provisions;
    expect(ate).toBeGreaterThanOrEqual(least);
    expect(ate).toBeLessThanOrEqual(most);
    expect(events[0]).toMatchObject({ good: "provisions", amount: ate });
    expect(beast.next - game.tick).toBeGreaterThan(ticksIn(FOLLOWER.eats[0]) - 30);
  });

  it("can't reach anything from too far", () => {
    const { game, beast } = followed(25, 900);
    beast.next = game.tick;
    run(game, 15);
    expect(game.ship.hold.provisions).toBe(25);
  });

  it("is slower than a skiff in a good wind, and gives up once it has lost it", () => {
    expect(FOLLOWER.speed).toBeLessThan(126 * 0.9);
    const { game } = followed(25, FOLLOWER.loses + 100);
    game.ship.anchored = false;
    expect(ofType(run(game, 15), "beast-gone")).toEqual([
      { type: "beast-gone", beast: "follower" },
    ]);
    expect(game.beasts).toEqual([]);
  });

  it("loses interest in a ship with next to nothing aboard, and in one that is back near home", () => {
    const { game, beast } = followed(FOLLOWER.stays - 1);
    run(game, 15);
    expect(beast.until).toBeLessThanOrEqual(game.tick);
    const before = dist(beast, game.ship);
    run(game, 30);
    expect(dist(beast, game.ship)).toBeGreaterThan(before);

    const home = outThere("inner");
    home.ship.hold.provisions = 25;
    const near = addBeast(home, "follower", 230);
    run(home, 15);
    expect(near.until).toBeLessThanOrEqual(home.tick);
  });

  it("is made a friend of by throwing it enough, and then brings things instead", () => {
    const { game, beast } = followed();
    expect(ofType(run(game, 1, [...throwIt(FOLLOWER.fill - 1)]), "beast-fed")).toEqual([]);
    expect(isFond(beast)).toBe(false);
    expect(ofType(run(game, 1, [...throwIt(1)]), "beast-fed")).toHaveLength(1);
    expect(beast.until - game.tick).toBeCloseTo(ticksIn(FOLLOWER.fond), -1);
    beast.next = game.tick;
    const before = { ...game.ship.hold };
    const [brought] = ofType(run(game, 15), "beast-brought");
    if (!brought) throw new Error("it brought nothing");
    expect(FOLLOWER.brings).toContain(brought.good);
    expect(game.ship.hold[brought.good]).toBe(before[brought.good] + 1);
    expect(game.ship.hold.provisions).toBe(before.provisions);
  });

  it("takes no notice of anything but food, or of food nobody threw", () => {
    const { game, beast } = followed();
    game.ship.hold.ore = 10;
    run(game, 1, [{ type: "jettison", good: "ore", amount: 10 }]);
    expect(beast.had).toBe(0);
    game.ship.hold.provisions = 2;
    run(game, 1, [...throwIt(999)]);
    expect(beast.had).toBe(2);
  });
});
