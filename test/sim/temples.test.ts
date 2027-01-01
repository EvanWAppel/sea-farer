import { describe, expect, it } from "vitest";
import { embark } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { burnTemple, templeStands } from "../../src/sim/temples";

describe("the temples of Ur-Gamesh", () => {
  it("stand until they burn, and stay burned in a save", () => {
    const game = embark("fire");
    const zamug = game.world.islands.find((i) => i.name === "Zamug");
    if (!zamug) throw new Error("no Zamug");
    expect(templeStands(game, zamug.id)).toBe(true);
    burnTemple(game, zamug.id);
    burnTemple(game, zamug.id);
    const again = parseSave(writeSave(game));
    expect(again.claims.burned).toEqual([zamug.id]);
    expect(templeStands(again, zamug.id)).toBe(false);
  });

  it("are nowhere else", () => {
    const game = embark("fire");
    expect(templeStands(game, game.home)).toBe(false);
    expect(() => burnTemple(game, game.home)).toThrow();
    game.claims.burned.push(game.home);
    expect(() => parseSave(writeSave(game))).toThrow();
  });
});
