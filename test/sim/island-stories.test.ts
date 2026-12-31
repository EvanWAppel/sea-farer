import { expect, it } from "vitest";
import { cardOf } from "../../src/app/tales";
import { CONTACTS } from "../../src/content/contacts";
import { STORY_PLACES } from "../../src/content/story-places";
import { embark } from "../../src/sim/game";
import { claimsHere, portOn, takeIsland } from "../../src/sim/holdings";
import { localIsland } from "../../src/sim/industry";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";

it.each([
  ["Lignite Mountain", "Herschel"],
  ["Monument Island", "The Docent"],
  ["Lesser Arcadia", "Demeter"],
  ["Sabot", "George"],
  ["Island of the Old Man", "Lewis"],
  ["Widow's Kettle", "Lisa"],
] as const)("%s has a single local claim contact, %s", (name, person) => {
  const game = embark("stories");
  const islands = game.world.islands.filter((i) => i.name === name);
  expect(islands.length).toBe(1);
  const [island] = islands;
  if (!island) throw Error(name);
  expect(localIsland(game, island.id)).toBe(true);
  anchorBy(game, island);
  expect(claimsHere(game).some((c) => c.island === island.id)).toBe(true);
  expect(CONTACTS.filter((c) => c.island === name).map((c) => c.name)).toEqual([person]);
  if (name === "Lesser Arcadia") expect(portOn(game, island.id)).not.toBeNull();
});

it("keeps the landmark's saved identity and its optional reward at Monument Island", () => {
  const story = STORY_PLACES.find((s) => s.id === "bench");
  expect(story?.name).toBe("Monument Island");
  expect(story?.text).toMatch(/statue/i);
  expect(story?.choices[0].gives.coin).toBe(2);
});

it("refreshes default names on this planet without resetting visits, holdings or story history", () => {
  const game = embark("prior");
  const mark = game.world.landmarks.find((l) => l.id === "bench");
  if (!mark) throw Error("Missing landmark");
  const land = islandById(game.world, mark.island);
  const names = game.world.islands.map((i) => i.name);
  const nick = land.nick;
  game.player = "Nell";
  takeIsland(game, land.id, "agreement");
  game.visitedMarkets = game.world.ports.map((p) => p.island);
  land.name = "The Public Bench";
  land.nick = "The Ass Rest";
  mark.told = true;
  const old = ["Andesite Mountain", "New Biscuit", "Upper Regret", "Great Comfort", "Damp Shin"];
  for (const [i, name] of [
    "Lignite Mountain",
    "Lesser Arcadia",
    "Sabot",
    "Island of the Old Man",
    "Birch Landing",
  ].entries()) {
    const island = game.world.islands.find((a) => a.name === name);
    if (!island) throw Error(name);
    island.name = old[i] as string;
  }
  const loaded = parseSave(writeSave(game));
  expect(loaded.world.islands.map((i) => i.name)).toEqual(names);
  expect(islandById(loaded.world, land.id).nick).toBe(nick);
  expect(loaded.holdings).toEqual(game.holdings);
  expect(loaded.visitedMarkets).toEqual(game.visitedMarkets);
  expect(loaded.player).toBe(game.player);
  expect(parseSave(writeSave(loaded))).toEqual(loaded);
  expect(loaded.world.landmarks.find((l) => l.id === "bench")?.told).toBe(true);
  expect(cardOf(loaded, "bench").title).toBe("Monument Island");
});

it("only corrects default chart names on the chosen planet", () => {
  const game = embark("old mine");
  const mine = game.world.islands.find((i) => i.name === "Lignite Mountain");
  if (!mine) throw Error("missing mine");
  const openedName = () => islandById(parseSave(writeSave(game)).world, mine.id).name;
  mine.name = "Nearer Umbrage";
  expect(openedName()).toBe("Lignite Mountain");
  mine.name = "Coal Town";
  expect(openedName()).toBe("Coal Town");
  game.seed = "Elsewhere";
  mine.name = "Nearer Umbrage";
  expect(openedName()).toBe("Nearer Umbrage");
});
