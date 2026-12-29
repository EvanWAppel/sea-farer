import { describe, expect, it } from "vitest";
import { prospects } from "../../src/bot/worth";
import { STORY_PLACES, type StoryPlace } from "../../src/content/story-places";
import { LANDMARK_IDS, MARKS } from "../../src/content/tales";
import { SITES } from "../../src/content/tuning";
import { canReach } from "../../src/sim/depths";
import { findFault } from "../../src/sim/faults";
import { thePlanet } from "../../src/sim/frozen";
import { embark, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { landmarkHere } from "../../src/sim/landmarks";
import { addStories } from "../../src/sim/story";
import { wayOut } from "../../src/sim/tales";
import { islandById, regionAt } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";

const [first] = STORY_PLACES;
/** The planet with nothing put on it yet, and an island that is free and one of each that isn't. */
const planet = () => {
  const { world } = thePlanet();
  const taken = [...world.ports, ...world.landmarks].map((o) => o.island);
  const free = world.islands.filter(
    (i) => !taken.includes(i.id) && i.id !== world.home && regionAt(world, i).ring !== "hub",
  );
  return { world, free };
};
const place = (more: Partial<StoryPlace>): StoryPlace => ({ ...first, ...more });
const adding = (...places: StoryPlace[]) => {
  const { world } = planet();
  return () => addStories(world, places);
};

describe("the places put on the planet by hand", () => {
  it("can all be put there", () => {
    expect(adding(...STORY_PLACES)).not.toThrow();
  });

  it("have ids nothing the generator deals out has", () => {
    const ids: string[] = STORY_PLACES.map((p) => p.id);
    expect(LANDMARK_IDS.filter((id) => ids.includes(id))).toEqual([]);
  });
});

describe("a place put somewhere", () => {
  const { world, free } = planet();
  const [one, other] = free.map((i) => i.name) as [string, string];
  const nameOf = (id: number | undefined) => islandById(world, id ?? -1).name;
  const landmark = nameOf(world.landmarks[0]?.island);
  const port = nameOf(world.ports[0]?.island);
  const home = nameOf(world.home);

  it("gives the island its name, the crew's name, and a card", () => {
    const { world } = planet();
    const { id } = world.islands.find((i) => i.name === one) ?? {};
    addStories(world, [place({ at: one })]);
    expect(islandById(world, id ?? -1)).toMatchObject({ name: first.name, nick: first.nick });
    expect(world.landmarks.at(-1)).toEqual({ id: first.id, island: id, told: false });
  });

  it.each<[string, string, StoryPlace[]]>([
    ["an island that isn't there", 'no island called "Nowhere"', [place({ at: "Nowhere" })]],
    ["one with a landmark", "has a landmark already", [place({ at: landmark })]],
    ["home", "is home", [place({ at: home })]],
    ["a port", "is a port", [place({ at: port })]],
    ["the hub", "is the hub", [place({ at: nameOf(0) })]],
    [
      "one with another of these on it",
      `no island called "${one}"`,
      [place({ at: one }), place({ at: one, id: "b", name: "B", nick: "C" })],
    ],
    [
      "two with one id",
      "another with that id",
      [place({ at: one }), place({ at: other, name: "B", nick: "C" })],
    ],
    [
      "two with one name",
      `somewhere else is called "${first.name}"`,
      [place({ at: one }), place({ at: other, id: "b", nick: "C" })],
    ],
    [
      "a name that is taken",
      `somewhere else is called "${other}"`,
      [place({ at: one, name: other })],
    ],
    ["a nickname that is taken", "somewhere else is called", [place({ at: one, nick: port })]],
    ["the hub's waters", "in the hub's waters", [place({ at: { x: 700, y: 0 } })]],
    ["the edge", "too near the edge", [place({ at: { x: 16_000, y: 0 } })]],
    [
      "a rock on top of an island",
      `too close to ${one}`,
      [place({ at: { x: free[0]?.x ?? 0, y: free[0]?.y ?? 0 } })],
    ],
  ])("is refused, with why: %s", (_, why, places) => {
    expect(adding(...places)).toThrow(why);
    expect(adding(...places)).toThrow(`story place "${places.at(-1)?.id}"`);
  });

  it("stands on a rock of its own at a point at sea", () => {
    const game = embark("a");
    const { world } = game;
    const home = islandById(world, world.home);
    const region = regionAt(world, home);
    const before = world.islands.length;
    const spots = Array.from({ length: 400 }, (_, i) => ({
      x: region.x + ((i % 20) - 10) * 150,
      y: region.y + (Math.floor(i / 20) - 10) * 150,
    }));
    const done = spots.some((at) => {
      try {
        addStories(world, [place({ id: "bell", name: "A Rock", nick: "That Rock", at })]);
        return true;
      } catch {
        return false;
      }
    });
    expect(done).toBe(true);
    expect(world.islands).toHaveLength(before + 1);
    const rock = world.islands.at(-1);
    if (!rock) throw new Error("no rock");
    expect(findFault(game)).toBeNull();
    for (const s of world.sites)
      if (s.island === null)
        expect(dist(s, rock) - rock.reach).toBeGreaterThanOrEqual(SITES.offshore);
  });
});

describe("the one there is", () => {
  it("is in home's cluster, where the first boat can get to it, and is told once", () => {
    const game = embark("a");
    const { world } = game;
    const mark = world.landmarks.find((l) => l.id === "bench");
    const island = islandById(world, mark?.island ?? -1);
    const home = islandById(world, game.home);
    expect(island.region).toBe(home.region);
    expect(canReach(world, home, { x: island.x + island.reach + 60, y: island.y }, "shallow")).toBe(
      true,
    );
    anchorBy(game, island);
    if (mark) mark.told = false;
    expect(landmarkHere(game)).toBe("bench");
    for (let i = 0; i < 60 && !game.tale; i++) step(game, []);
    expect(game.tale).toEqual({ id: "bench" });
    const { coin } = game;
    step(game, [{ type: "choose", choice: 0 }]);
    expect(game.coin).toBe(coin + 2);
    expect(landmarkHere(game)).toBeNull();
  });

  it("is worth next to nothing, and can be left alone", () => {
    const { choices } = MARKS.bench;
    expect(Math.max(...choices.map((c) => prospects(c).mean))).toBeLessThanOrEqual(3);
    expect(wayOut(MARKS.bench)).not.toBeNull();
  });
});
