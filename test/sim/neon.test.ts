import { expect, it } from "vitest";
import { NEON } from "../../src/content/neon";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { embark, step } from "../../src/sim/game";
import { passNeon } from "../../src/sim/neon";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";

const interval = NEON.seconds * TICKS_PER_SECOND;

it("lights and clears every sea, including home and the hub, on its own replayable stream", () => {
  const game = embark("shore");
  const { world } = game;
  const twin = embark("shore");
  expect(game.neon).toEqual(twin.neon);
  expect(game.neon.islands.length).toBeGreaterThan(0);
  expect(game.neon).not.toEqual(embark("rock").neon);
  const play = game.rng.s;
  const weather = game.sky.rng.s;
  Object.assign(game.ship, { x: 5000, y: 0 });
  Object.assign(twin.ship, { x: 5000, y: 0 });
  const lit = new Set<number>();
  const dark = new Set<number>();
  for (let n = 1; n <= 180; n++) {
    game.tick = twin.tick = n * interval;
    passNeon(game);
    passNeon(twin);
    expect(game.neon).toEqual(twin.neon);
    const seas = new Set(game.neon.islands.map((id) => islandById(world, id).region));
    expect(seas.size).toBe(game.neon.islands.length);
    for (const { id } of world.regions) {
      if (seas.has(id)) lit.add(id);
      else if (lit.has(id)) dark.add(id);
    }
  }
  expect(dark.size).toBe(world.regions.length);
  expect([game.rng.s, game.sky.rng.s]).toEqual([play, weather]);
});

it("protects both a bare shore and a lit one within sight, without changing the draws elsewhere", () => {
  const game = embark("watch");
  const { world, home } = game;
  const distant = world.islands.find((i) => i.region !== game.region);
  if (!distant) throw new Error("no distant shore");
  const watched = { x: distant.x, y: distant.y, halfWidth: 2000, halfHeight: 2000 };
  for (const lit of [false, true]) {
    game.neon.islands = lit ? [home, distant.id] : [];
    const unattended = structuredClone(game);
    for (let n = 1; n <= 120; n++) {
      game.tick = unattended.tick = n * interval;
      passNeon(game, watched);
      passNeon(unattended);
      expect(game.neon.islands.includes(home)).toBe(lit);
      expect(game.neon.islands.includes(distant.id)).toBe(lit);
      expect(game.neon.rng).toEqual(unattended.neon.rng);
    }
  }
});

it("advances on game time, carries on through a save and opens a game from before the signs", () => {
  const game = embark("night");
  const file = JSON.parse(writeSave(game));
  delete file.game.neon;
  expect(() => parseSave(JSON.stringify(file))).toThrow(/damaged/);
  file.version = SAVE_VERSION - 1;
  expect(parseSave(JSON.stringify(file))).toEqual(game);
  const initial = structuredClone(game.neon);
  game.tick = interval - 2;
  step(game, []);
  expect(game.neon).toEqual(initial);
  const again = parseSave(writeSave(game));
  step(game, []);
  step(again, []);
  expect(game.neon.rng).not.toEqual(initial.rng);
  expect(again.neon).toEqual(game.neon);
});

it("rejects bad luck, unknown islands, two signs in one sea and a missing crew flag", () => {
  const game = embark("broken");
  const pair = game.world.islands
    .filter((i) => i.region === game.region)
    .slice(0, 2)
    .map((i) => i.id);
  for (const bad of [{ rng: { s: -1 } }, { islands: [-1] }, { islands: pair }, { asked: null }]) {
    expect(() =>
      parseSave(writeSave({ ...game, neon: { ...game.neon, ...bad } } as typeof game)),
    ).toThrow(/damaged/);
  }
});
