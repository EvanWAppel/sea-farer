import { expect, it } from "vitest";
import { contactOn, moodOn } from "../../src/app/contact";
import { PLANET_DATA } from "../../src/content/planet-data";
import { GREETINGS, greetingFor } from "../../src/content/reception";
import { watersOf } from "../../src/sim/depths";
import { thaw } from "../../src/sim/frozen";
import { embark } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { clearSky, fillSky } from "../../src/sim/sky";
import { islandById } from "../../src/sim/world";

const cast = {
  Gamesh: "King Shumeb",
  "Tell Ushmu": "Hadda",
  Qarit: "Temmet",
  Zamug: "Kubbat",
  Shikkar: "Amat",
  Dubbar: "Ilshu",
  Erubat: "Ennan",
  Hursan: "Dakku",
  Abna: "Sister Belet",
};

it("one sea turnwise has nine named hosts, each greeting a stranger in person", () => {
  const game = embark("arrival");
  const { world } = game;
  const next = islandById(world, world.home).region + 1;
  expect(world.regions[next]).toMatchObject({ name: "Ur-Gamesh", difficulty: 1, ring: "rim" });
  const here = world.islands.filter((i) => i.region === next);
  expect(here.map((i) => i.name).sort()).toEqual(Object.keys(cast).sort());
  for (const { id, name } of here) {
    const host = contactOn(game, id);
    if (!host || !("greeting" in host)) throw Error(name);
    expect(host.name).toBe(cast[name as keyof typeof cast]);
    expect(moodOn(game, id)).toBe("neutral");
    expect(greetingFor(host.name, "neutral").line).toBe(host.greeting);
    expect(GREETINGS[host.name]?.neutral).toBeTruthy();
  }
  expect(here.sort((a, b) => b.reach - a.reach)[0]?.name).toBe("Gamesh");
  for (const [name, kind] of [
    ["Zamug", "coal"],
    ["Hursan", "timber"],
    ["Erubat", "ore"],
    ["Shikkar", "garden"],
  ]) {
    const id = here.find((i) => i.name === name)?.id;
    expect(world.sites.some((s) => s.island === id && s.kind === kind)).toBe(true);
  }
});

it("changes only names in the old sea, leaves crossings alone and opens its old saves", () => {
  const old = thaw(JSON.parse(PLANET_DATA));
  const game = embark("before");
  const { world } = game;
  const sea = old.regions.find((r) => r.name === "The Last Dry Thought");
  if (!sea) throw Error("missing old sea");
  expect(watersOf(world).crossings).toEqual(watersOf(old).crossings);
  const region = world.regions[sea.id];
  expect(region).toEqual({ ...sea, name: "Ur-Gamesh" });
  world.regions[sea.id] = sea;
  for (const island of world.islands.filter((i) => i.region === sea.id)) {
    const before = islandById(old, island.id);
    expect(island.nick).not.toBe(before.nick);
    expect(island).toEqual({ ...before, name: island.name, nick: island.nick });
    Object.assign(island, before);
    expect(contactOn(game, island.id)).toBeNull();
  }
  // The former sea had no dust. Its sky must otherwise be identical, including future luck.
  const sky = game.sky;
  game.sky = clearSky(game.seed);
  fillSky(game);
  expect(game.sky).toEqual({ ...sky, systems: sky.systems.map(({ dust, ...system }) => system) });
  expect(parseSave(writeSave(game))).toEqual(game);
});
