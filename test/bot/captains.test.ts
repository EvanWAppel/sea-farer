import { describe, expect, it } from "vitest";
import { command, layDown, pantry, payroll, servedBy, takeOn } from "../../src/bot/captains";
import { dueIn } from "../../src/bot/outlook";
import { hireFee } from "../../src/sim/captains";
import { type Game, obey } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import { type Holding, ticksIn } from "../../src/sim/state";
import { layUp } from "../helpers/fleet";
import { emptyIslands, hold } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { archipelago, commission } from "../helpers/routes";

/** Give every order it can think of, and say what each captain was told. */
function told(game: Game, patrols: number) {
  for (let letter = command(game, patrols); letter; letter = command(game, patrols))
    expect(obey(game, letter)).toEqual([]);
  return game.captains.map((c) => c.order);
}

describe("a landlord with captains", () => {
  it("sends each to a different island, the one that can least afford to wait first", () => {
    const { game, holdings } = archipelago(3);
    for (const [i, h] of holdings.entries()) h.stores.provisions = [30, 0, 12][i] as number;
    const [, hungry, next] = holdings.map((h) => h.island) as [number, number, number];
    commission(game, game.home);
    commission(game, game.home);
    const from = game.home;
    expect(told(game, 0)).toEqual([
      { kind: "supply", from, to: hungry },
      { kind: "supply", from, to: next },
    ]);
    // Home again, with that one fed and another in want.
    (holdings[1] as Holding).stores.provisions = 40;
    (holdings[0] as Holding).stores.provisions = 0;
    expect(told(game, 0)[0]).toMatchObject({ to: holdings[0]?.island });
  });

  it("sets the first of them to a patrol if it wants one, and leaves them at it", () => {
    const { game, islands } = archipelago(2);
    for (let i = 0; i < 2; i++) commission(game, game.home);
    const [first, second] = told(game, 1);
    const regions = islands.map((id) => regionOf(game, id));
    expect(first).toMatchObject({ kind: "patrol" });
    expect(regions).toContain((first as { region: number }).region);
    expect(second).toMatchObject({ kind: "supply" });
    expect(command(game, 1)).toBeNull();
  });

  it("leaves them the islands they see to, and keeps food at home and coin for them", () => {
    const { game, holdings } = archipelago(4, { garrison: 6 });
    const [near] = holdings as [Holding];
    near.stores.provisions = 12;
    near.visited = game.tick - ticksIn(20);
    expect(servedBy(game)).toEqual([]);
    expect([pantry(game), payroll(game)]).toEqual([0, 0]);
    expect(dueIn(game, near)).toBeLessThan(0);
    commission(game, game.home);
    told(game, 0);
    expect(servedBy(game)).toHaveLength(3);
    expect(pantry(game)).toBeGreaterThan(0);
    expect(payroll(game)).toBeGreaterThan(0);
    const mine = game.holdings.filter((h) => !servedBy(game).includes(h));
    expect(mine).toHaveLength(1);
    for (const h of servedBy(game)) {
      Object.assign(h, { visited: game.tick - ticksIn(20) }).stores.provisions = 12;
      expect(dueIn(game, h)).toBe(Number.POSITIVE_INFINITY);
      h.stores.provisions = 0;
      expect(dueIn(game, h)).toBeLessThan(0);
    }
  });
});

describe("a landlord who wants captains", () => {
  it("signs one on with coin to spare and a ship for them, up to as many as it wants", () => {
    const { game, port } = gameInPort();
    const applicant = { name: "Ines Marl", habit: "early" } as const;
    port.bridge = { captain: { ...applicant }, until: game.tick + ticksIn(5) };
    game.coin = 500;
    for (const { id } of emptyIslands(game).slice(0, 2)) hold(game, id);
    const berthed = layUp(game, "skiff");
    expect(takeOn(game, 1)).toBeNull();
    hold(game, emptyIslands(game).at(-1)?.id as number);
    expect(takeOn(game, 0)).toBeNull();
    game.coin = hireFee(applicant, berthed) + 10;
    expect(takeOn(game, 1)).toBeNull();
    game.coin = 500;
    const hire = takeOn(game, 1);
    expect(hire).toEqual({ type: "hire-captain", which: 0 });
    expect(obey(game, hire as NonNullable<typeof hire>)).toMatchObject([{ type: "captain-hired" }]);
    expect(takeOn(game, 1)).toBeNull();
  });

  it("builds a ship at home for the next one, and not one more than it needs", () => {
    const { game } = archipelago(3);
    Object.assign(game.stores, { timber: 99, planks: 99, canvas: 99, metal: 99, fibre: 99 });
    expect(layDown(game, 0)).toBeNull();
    const build = layDown(game, 1);
    expect(build).toEqual({ type: "build-ship", hull: "skiff" });
    expect(obey(game, build as NonNullable<typeof build>)).not.toMatchObject([{ type: "refused" }]);
    expect(layDown(game, 1)).toBeNull();
  });
});
