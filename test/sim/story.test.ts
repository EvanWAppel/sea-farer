import { describe, expect, it } from "vitest";
import { EVENT_IDS } from "../../src/content/events";
import { STORY_PLACES, STORY_ROCK, type StoryPlace } from "../../src/content/story-places";
import { LANDMARK_IDS } from "../../src/content/tales";
import { TRADE_IDS } from "../../src/content/trades";
import { DISC, SITES } from "../../src/content/tuning";
import { findFault } from "../../src/sim/faults";
import { thePlanet } from "../../src/sim/frozen";
import { embark, step } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { landmarkHere } from "../../src/sim/landmarks";
import { addStories } from "../../src/sim/story";
import { wayOut } from "../../src/sim/tales";
import { channelTo, islandById, regionAt } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";

/** One to put down here, whatever there is in the game's own list. */
const first: StoryPlace = {
  id: "stool",
  at: "Nowhere",
  name: "The Folding Stool",
  nick: "The Shitter",
  note: "seats one",
  title: "The Folding Stool",
  text: "There is a stool.",
  choices: [
    { says: "Sit", after: "You sit.", gives: { coin: 2 } },
    { says: "Leave", after: "You leave." },
  ],
};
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

  const choice = (more: object, i = 0) => ({
    choices: first.choices.map((c, at) => (at === i ? { ...c, ...more } : c)),
  });
  const more = Array.from({ length: 5 }, () => first.choices[1]);
  it.each<[string, string, object]>([
    ["one choice", "1 choice: it takes from 2 to 4", { choices: more.slice(4) }],
    ["five", "5 choices: it takes from 2 to 4", { choices: more }],
    ["no list of them", "has no choices", { choices: undefined }],
    ["none that does nothing", "every choice does something", choice({ gives: { coin: 1 } }, 1)],
    ["an empty name", "its name is empty", { name: "" }],
    ["a nick of spaces", "its nick is empty", { nick: "  " }],
    ["no title", "its title is empty", { title: undefined }],
    ["an empty text", "its text is empty", { text: "" }],
    ["an empty note", "its note is empty", { note: "" }],
    ["a capital in its id", "small letters, digits and dashes", { id: "Stool" }],
    ["a space in its id", "small letters, digits and dashes", { id: "a stool" }],
    ["an event's id", "an event in events.ts has that id", { id: EVENT_IDS[0] }],
    ["a landmark's id", "a landmark in tales.ts has that id", { id: LANDMARK_IDS[0] }],
    ["no `at`", "it has no `at`", { at: undefined }],
    ["an `at` with only x", "has no y", { at: { x: 5 } }],
    ["an `at` with only y", "has no x", { at: { y: 5 } }],
    ["an x that is a word", "the x of its `at` isn't a number", { at: { x: "5", y: 5 } }],
    ["a key nobody reads", 'it has "titel"', { titel: "Oh" }],
    ["nothing on a button", "the `says` of choice 1 is empty", choice({ says: "" })],
    ["nothing said afterwards", "the `after` of choice 2 is empty", choice({ after: "" }, 1)],
    [
      "a good there isn't",
      'has "gold", and there is no such good',
      choice({ gives: { goods: { gold: 1 } } }),
    ],
    [
      "the same in a cost",
      'has "gold", and there is no such good',
      choice({ costs: { goods: { gold: 1 } } }),
    ],
    ["a gift there isn't", 'the `gives` of choice 1 has "coins"', choice({ gives: { coins: 1 } })],
    ["a cost there isn't", 'the `costs` of choice 1 has "hull"', choice({ costs: { hull: 1 } })],
    ["a power there isn't", "no such power", choice({ gives: { view: { crown: 1 } } })],
    ["a trade there isn't", "no such trade", choice({ gives: { trade: "goose" } })],
    [
      "too much",
      "coin in the `gives` of choice 1 is 201: it takes a whole number from -200 to 200",
      choice({ gives: { coin: 201 } }),
    ],
    ["half a coin", "is 0.5: it takes a whole number", choice({ gives: { coin: 0.5 } })],
    [
      "an amount in quotes",
      "it takes a whole number",
      choice({ gives: { goods: { timber: "2" } } }),
    ],
    ["not a number at all", "is NaN", choice({ gives: { hull: Number.NaN } })],
    [
      "a cost that pays",
      "is -3: it takes a whole number from 1 to 200",
      choice({ costs: { coin: -3 } }),
    ],
    ["a chance over 1", "a `chance` between 0 and 1", choice({ or: { chance: 25, after: "Oh." } })],
    [
      "a chance that gives what there isn't",
      "of the `or` of choice 1",
      choice({ or: { chance: 0.5, after: "Oh.", gives: { gold: 1 } } }),
    ],
    ["a gadget by name", "can only be true", choice({ gives: { gadget: "muskets" } })],
  ])("are refused for what is wrong with them, by name: %s", (_, why, wrong) => {
    const bad = { ...first, ...wrong } as StoryPlace;
    expect(adding(bad)).toThrow(why);
    expect(adding(bad)).toThrow(`story place "${bad.id}": `);
  });

  it("are called by name, or by where they are in the list, without an id to go by", () => {
    expect(adding(place({ id: "" }))).toThrow('story place "The Folding Stool": its id is empty');
    expect(adding(place({ id: "", name: "" }))).toThrow("story place number 1: its id is empty");
  });

  it("can have everything there is to give", () => {
    const { world, free } = planet();
    const all = {
      costs: { coin: 200, goods: { timber: 20 } },
      promised: true,
      gives: {
        goods: { timber: -1 },
        coin: 1,
        hull: 1,
        rig: 1,
        hands: 1,
        view: { all: 1, bureau: -1 },
        loyalty: 1,
        goodwill: 1,
        stability: 1,
        trade: TRADE_IDS[0],
        gadget: true,
        charts: true,
      },
      or: { chance: 0.5, after: "Oh.", gives: { coin: -1 } },
    };
    const at = free[0]?.name ?? "";
    expect(() =>
      addStories(world, [{ ...place({ at }), ...choice(all) } as StoryPlace]),
    ).not.toThrow();
  });
});

describe("a place put somewhere", () => {
  const { world, free } = planet();
  const [one, other] = free.map((i) => i.name) as [string, string];
  const nameOf = (id: number | undefined) => islandById(world, id ?? -1).name;
  const landmark = nameOf(world.landmarks[0]?.island);
  const port = nameOf(world.ports[0]?.island);
  const home = nameOf(world.home);
  const shoals = world.sites.filter((s) => s.island === null);
  /** A point this far from one of these that is clear of land, by enough for a rock. */
  const besideOne = (some: readonly Vec[], off: number, isClear = (_: Vec) => true): Vec => {
    for (const o of some)
      for (let i = 0; i < 36; i++) {
        const step = polar((i / 36) * TAU, off);
        const at = { x: o.x + step.x, y: o.y + step.y };
        const { id, ring } = regionAt(world, at);
        const isFree = world.islands.every(
          (l) => dist(l, at) - l.reach - STORY_ROCK >= channelTo(l, id),
        );
        if (ring !== "hub" && isFree && isClear(at)) return at;
      }
    throw new Error("nowhere there is clear of land");
  };
  const danger = besideOne(world.hazards, STORY_ROCK, (at) =>
    shoals.every((s) => dist(s, at) - STORY_ROCK >= SITES.offshore),
  );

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
    [
      "a name used by the crew for Log",
      'somewhere else is called "The Stool"',
      [place({ at: one, name: "The Stool" })],
    ],
    ["the hub's waters", "in the hub's waters", [place({ at: { x: 700, y: 0 } })]],
    ["the edge", "too near the edge", [place({ at: { x: DISC.radius - 800, y: 0 } })]],
    [
      "a rock on top of an island",
      `too close to ${one}`,
      [place({ at: { x: free[0]?.x ?? 0, y: free[0]?.y ?? 0 } })],
    ],
    [
      "one name for both",
      "the crew has to have a name of its own for it",
      [place({ at: one, name: "The Same", nick: "The Same" })],
    ],
    [
      "a rock right against an island",
      `too close to ${one}`,
      [
        place({
          at: {
            x: (free[0]?.x ?? 0) + (free[0]?.reach ?? 0) + STORY_ROCK + 100,
            y: free[0]?.y ?? 0,
          },
        }),
      ],
    ],
    [
      "a rock beside a place to work",
      "too close to somewhere to work",
      [place({ at: besideOne(shoals, STORY_ROCK + SITES.offshore - 10) })],
    ],
    ["a rock in a hazard", "in reach of a hazard", [place({ at: danger })]],
  ])("is refused, with why: %s", (_, why, places) => {
    expect(adding(...places)).toThrow(why);
    expect(adding(...places)).toThrow(`story place "${places.at(-1)?.id}"`);
  });

  it("is refused if its rock would let a small ship across to other waters", () => {
    const like = structuredClone(planet().world);
    const [region, island, site] = [like.regions[1], like.islands[1], like.sites[0]];
    if (!region || !island || !site) throw new Error("nothing to copy");
    // Two clusters with deep water between them, and somewhere to work a long way out from the second.
    const middles = [-2000, 4000];
    const round = { coast: new Array<number>(40).fill(300), reach: 300 };
    const sea = () => ({
      ...like,
      regions: middles.map((x, id) => ({ ...region, id, x, y: 0, name: `Water ${id}` })),
      islands: middles.flatMap((x, i) =>
        [0, 1].map((k) => ({ ...island, ...round, x, y: 0, id: 2 * i + k, region: i })),
      ),
      sites: [{ ...site, x: 1380, y: 0, island: null, region: 1, home: true }],
      home: 0,
      ports: [],
      hazards: [],
      landmarks: [],
    });
    const put = (x: number) => () => addStories(sea(), [place({ at: { x, y: 0 } })]);
    expect(put(980)).toThrow("980, 0 would join the shallows of Water 0 to those of Water 1");
    expect(put(-1000)).not.toThrow();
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
        addStories(world, [place({ name: "A Rock", nick: "That Rock", at })]);
        return true;
      } catch {
        return false;
      }
    });
    expect(done).toBe(true);
    expect(world.islands).toHaveLength(before + 1);
    const rock = world.islands.at(-1);
    if (!rock) throw new Error("no rock");
    // No save has a card that isn't in the game's own list.
    expect(world.landmarks.pop()).toMatchObject({ id: first.id, island: rock.id });
    expect(findFault(game)).toBeNull();
    for (const s of world.sites)
      if (s.island === null)
        expect(dist(s, rock) - rock.reach).toBeGreaterThanOrEqual(SITES.offshore);
  });
});

describe.each(STORY_PLACES.map((p) => [p.id, p] as const))("the one there is: %s", (id, own) => {
  it("comes up beside its island, once, and can be left alone", () => {
    const game = embark("a");
    const { world } = game;
    const mark = world.landmarks.find((l) => l.id === id);
    if (!mark) throw new Error("not on the planet");
    anchorBy(game, islandById(world, mark.island));
    mark.told = false;
    expect(landmarkHere(game)).toBe(id);
    for (let i = 0; i < 60 && !game.tale; i++) step(game, []);
    expect(game.tale).toEqual({ id });
    const { coin } = game;
    step(game, [{ type: "choose", choice: wayOut(own) ?? -1 }]);
    expect([game.tale, game.coin]).toEqual([null, coin]);
    expect(landmarkHere(game)).toBeNull();
  });
});
