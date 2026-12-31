import { expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { aboutOf } from "../../src/app/storage";
import { PLACE } from "../../src/content/place-words";
import { embark } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";

it("begins on Arcadia regardless of luck, with a player distinct from the ship", () => {
  for (const luck of ["rain", "shine"]) {
    const game = embark(luck);
    expect(islandById(game.world, game.home).name).toBe("Arcadia");
    game.player = "Éva May";
    game.called = "Another Ship";
    const opened = parseSave(writeSave(game));
    expect(new Session(opened).notices).toHaveLength(0);
    expect(opened.player).toBe("Éva May");
    expect(PLACE.game(aboutOf(opened))).toContain("Éva May");
    expect(opened.called).toBe("Another Ship");
  }
});

it("updates home but keeps the ship label of a game begun before Clara", () => {
  const game = embark("old");
  islandById(game.world, game.home).name = "Mild Biscuit";
  const file = JSON.parse(writeSave(game));
  file.version = 19;
  delete file.game.player;
  const opened = parseSave(JSON.stringify(file));
  expect(opened.player).toBeNull();
  expect(islandById(opened.world, opened.home).name).toBe("Arcadia");
  expect(PLACE.game(aboutOf(opened))).toContain(game.called);
});

it("refuses invalid character names in imported saves", () => {
  const game = embark("bad");
  for (const player of ["  ", "a".repeat(41), 42, "A\nB"]) {
    const file = JSON.parse(writeSave(game));
    file.game.player = player;
    expect(() => parseSave(JSON.stringify(file))).toThrow(/player/);
  }
});
