import { describe, expect, it } from "vitest";
import {
  againstLimits,
  emptiest,
  freePoints,
  gapBetween,
  LIMIT_IDS,
  lopsided,
  namesToTry,
  neighbours,
  newLuck,
  repeats,
  SEED_WORDS,
  type Survey,
  scoreOf,
  surveyOf,
} from "../../src/bot/planets";
import { STORY_PLACES } from "../../src/content/story-places";
import { DISC, SEED_LENGTH, SIGHT } from "../../src/content/tuning";
import { canReach, type Outline } from "../../src/sim/depths";
import { thePlanet } from "../../src/sim/frozen";
import { embark, newGame, step } from "../../src/sim/game";
import { polar, type Vec } from "../../src/sim/geometry";
import { addStories } from "../../src/sim/story";
import { islandById, regionAt } from "../../src/sim/world";

const round = (x: number, y: number, reach: number): Outline => ({
  x,
  y,
  reach,
  coast: new Array<number>(72).fill(reach),
});

/** A planet nothing is wrong with. */
const fine: Survey = {
  name: "Fine",
  gaps: { home: 13000, least: 11000, hub: 45000 },
  home: {
    islands: 8,
    ports: 2,
    sites: { timber: 2, fibre: 2, ore: 2, fish: 1, wreck: 1 },
    wreck: 380,
  },
  landmarks: 7,
  hazards: 3,
  continents: [
    { name: "One", whole: true, near: true, seat: null },
    { name: "Two", whole: true, near: false, seat: null },
  ],
  sloop: 11,
  coal: 4000,
  themes: 6,
  alike: 0,
  empty: 11500,
  repeats: 7,
  straight: false,
  powers: { nearest: 46000, side: 110 },
  words: { regions: [], islands: [] },
};

describe("what rules a planet out", () => {
  it("is nothing on one that is as it should be", () => {
    expect(againstLimits(fine)).toEqual([]);
  });

  const { home } = fine;
  const sites = (change: Survey["home"]["sites"]) => ({
    home: { ...home, sites: { ...home.sites, ...change } },
  });
  it.each<[string, Partial<Survey>]>([
    ["home-gap", { gaps: { ...fine.gaps, home: 9999 } }],
    ["least-gap", { gaps: { ...fine.gaps, least: 7999 } }],
    ["cluster", { home: { ...home, islands: 7 } }],
    ["cluster", { home: { ...home, islands: 9 } }],
    ["ports", { home: { ...home, ports: 1 } }],
    ["mix", sites({ ore: 0 })],
    ["mix", sites({ fish: 0 })],
    // A steamer wants something to burn besides what everybody builds with.
    ["mix", sites({ timber: 1 })],
    ["timber", { ...sites({ timber: 0, coal: 2 }) }],
    ["wreck", { home: { ...home, wreck: null } }],
    ["wreck", { home: { ...home, wreck: SIGHT.site } }],
    ["oddities", { landmarks: 6 }],
    ["oddities", { hazards: 2 }],
    ["whole", { continents: fine.continents.slice(0, 1) }],
    ["whole", { continents: fine.continents.map((c) => ({ ...c, whole: false })) }],
    ["seats", { continents: fine.continents.map((c) => ({ ...c, seat: "bureau" as const })) }],
    ["sloop", { sloop: 10 }],
    ["coal", { coal: null }],
  ])("%s: %o", (limit, change) => {
    expect(againstLimits({ ...fine, ...change })).toEqual([limit]);
    expect(LIMIT_IDS).toContain(limit);
  });

  it("lets a garden feed people, and a seam feed a boiler", () => {
    expect(againstLimits({ ...fine, ...sites({ fish: 0, garden: 1 }) })).toEqual([]);
    expect(againstLimits({ ...fine, ...sites({ timber: 1, coal: 1 }) })).toEqual([]);
  });
});

describe("which of two planets is better", () => {
  it.each<[string, Partial<Survey>]>([
    ["with a theme missing", { themes: 5 }],
    ["with like beside like", { alike: 4 }],
    ["with an empty quarter", { empty: 13000 }],
    ["with the same names over and over", { repeats: 13 }],
    ["with nothing on the way to the hub", { straight: true }],
    [
      "with no continent a sloop can get to",
      { continents: fine.continents.map((c) => ({ ...c, near: false })) },
    ],
    ["with less to be found near home", { home: { ...fine.home, sites: { wreck: 9 } } }],
    ["with the powers close by", { powers: { nearest: 6500, side: 110 } }],
    ["with the powers all on one side", { powers: { nearest: 46000, side: 270 } }],
  ])("is not the one %s", (_, change) => {
    expect(scoreOf({ ...fine, ...change })).toBeLessThan(scoreOf(fine));
  });
});

describe("measuring", () => {
  it("finds the water between two shelves", () => {
    expect(gapBetween(round(0, 0, 1000), round(3500, 0, 1000))).toBeCloseTo(1500, 5);
  });

  it("calls two regions neighbours if nothing lies between them", () => {
    const row = [0, 1000, 2000].map((x) => ({ x, y: 0 }));
    expect(neighbours(row)).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });

  it("looks for empty water as far out as the rim seas", () => {
    expect(emptiest([round(0, 0, 1000)])).toBeGreaterThan(45000);
  });

  it("finds the farthest anybody can be from land", () => {
    const ring = Array.from({ length: 12 }, (_, i) => polar((i / 12) * Math.PI * 2, 9000));
    const shelves = [{ x: 0, y: 0 }, ...ring].map((at) => round(at.x, at.y, 2000));
    const whole = emptiest(shelves);
    const missing = emptiest(shelves.filter((_, i) => i !== 4 && i !== 5));
    expect(missing).toBeGreaterThan(whole + 500);
    // The middle of a shelf is far from its edge, but it isn't empty.
    expect(emptiest([round(0, 0, DISC.radius)])).toBe(0);
  });

  it("says how much of the disc has none of them in it", () => {
    const at = (...degrees: number[]): Vec[] => degrees.map((d) => polar((d * Math.PI) / 180, 5));
    expect(lopsided(at(0, 90, 180, 270))).toBeCloseTo(90, 5);
    expect(lopsided(at(-20, 0, 20, 40))).toBeCloseTo(300, 5);
  });

  it("counts words that come up again, but not the little ones", () => {
    expect(repeats(["Old Kettle", "New Regret", "Damp Kettle", "Old Shin"])).toBe(2);
    expect(repeats(["The Listening Ear", "The Other Hill", "Sea of This", "Gulf of That"])).toBe(0);
  });
});

describe("a survey", () => {
  const name = "Trivet Major";
  const game = newGame(name);
  const survey = surveyOf(name, game);

  it("agrees with the planet it is of", () => {
    const { world, home } = game;
    const { region } = islandById(world, home);
    const near = world.islands.filter((i) => i.region === region);
    expect(survey.home.islands).toBe(near.length);
    // The wreck every home has, and nothing of the home island's own.
    expect(survey.home.sites.wreck).toBeGreaterThanOrEqual(1);
    const all = Object.values(survey.home.sites).reduce((a, b) => a + b, 0);
    expect(all).toBe(world.sites.filter((s) => s.region === region && !s.home).length);
    expect(survey.gaps.home).toBeGreaterThanOrEqual(survey.gaps.least);
    expect(survey.gaps.hub).toBeGreaterThanOrEqual(survey.gaps.home);
    expect(survey.words.regions).toHaveLength(world.regions.length);
    expect(survey.powers.nearest).toBeGreaterThanOrEqual(6500);
  });

  it("says how far off a coast the wreck by home is", () => {
    const off = (planet: string, move = false) => {
      const game = newGame(planet);
      if (move) {
        const wreck = game.world.sites.find(
          (s) => s.kind === "wreck" && s.region === islandById(game.world, game.home).region,
        );
        if (!wreck) throw Error("no wreck");
        wreck.y += 6000;
      }
      return surveyOf(planet, game).home.wreck;
    };
    expect(off("Brim Adjacent Again")).toBeCloseTo(362, -1);
    // Out of sight from every shore, and a bot after its salvage never came across it.
    expect(off("Colander Proper Again", true)).toBeGreaterThan(SIGHT.site);
  });

  it("counts the regions a sloop can get to", () => {
    const { world, home } = game;
    const from = islandById(world, home);
    const outer = world.regions.filter((r) => r.ring !== "hub" && r.id !== from.region);
    expect(survey.sloop).toBe(outer.filter((r) => canReach(world, from, r, "deep")).length);
  });

  it("knows which continents only a frigate gets to", () => {
    const { regions, islands } = game.world;
    expect(survey.continents).toHaveLength(2);
    for (const { name, near } of survey.continents) {
      const land = islands.find((i) => i.name === name);
      expect(near).toBe(regions[land?.region ?? 0]?.ring === "rim");
    }
  });

  it("sees a seat on a continent", () => {
    const [continent] = survey.continents;
    const land = game.world.islands.find((i) => i.name === continent?.name);
    const powers = game.powers.map((p, i) => (i === 1 ? { ...p, seat: land?.id ?? null } : p));
    const [found] = surveyOf(name, { ...game, powers }).continents;
    expect(found?.seat).toBe(powers[1]?.id);
  });
});

describe("the names it goes through", () => {
  it("are the title screen's first, then longer ones of the same words, each once", () => {
    const names = namesToTry(600);
    const usual = SEED_WORDS.first.length * SEED_WORDS.last.length;
    expect(names.slice(0, usual)).toContain("Tilt Adjacent");
    expect(names.slice(0, usual).every((n) => n.split(" ").length === 2)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBeGreaterThan(400);
    for (const n of names) expect(n.length).toBeLessThanOrEqual(SEED_LENGTH);
    expect(namesToTry(10)).toEqual(names.slice(0, 10));
  });
});

describe("other luck on the same planet", () => {
  it("changes what happens and not where it is", () => {
    const [a, b, again] = [1, 2, 1].map((luck) => newLuck("Trivet Major", "steam", luck));
    if (!a || !b || !again) throw new Error("three games");
    expect(a.world).toEqual(b.world);
    expect(a.powers).toEqual(b.powers);
    expect(a.started).toBe("steam");
    expect(a.sky.systems).not.toEqual(b.sky.systems);
    expect(again).toEqual(a);
    for (const game of [a, b, again]) for (let i = 0; i < 900; i++) step(game, []);
    expect(again).toEqual(a);
    expect(a.rng).not.toEqual(b.rng);
  });

  it("is a new game's own with none asked for", () => {
    expect(newLuck("Trivet Major", "sail", 0)).toEqual(newGame("Trivet Major"));
  });
});

describe("the points at sea it lists", () => {
  const { world } = embark("0");
  const home = islandById(world, world.home).region;
  const list = freePoints();

  it("are thirty, some in every sea but the hub and none in stopovers", () => {
    const outer = world.regions.filter((r) => r.ring !== "hub" && r.ring !== "stopover");
    expect(outer).toHaveLength(24);
    expect(list.map((l) => l.region)).toEqual(outer.map((r) => r.name));
    expect(list.flatMap((l) => l.points)).toHaveLength(30);
    for (const { region, points } of list) expect(points.length, region).toBeGreaterThan(0);
  });

  it("each have room for a story place, and say which a skiff can get to", () => {
    for (const { region, points } of list)
      for (const { x, y, skiff } of points) {
        const { world } = thePlanet();
        expect(regionAt(world, { x, y }).name).toBe(region);
        const place = { ...STORY_PLACES[0], id: "point", at: { x, y }, name: "A Rock", nick: "It" };
        expect(() => addStories(world, [place])).not.toThrow();
        expect(skiff).toBe(world.regions[home]?.name === region);
        expect(canReach(world, islandById(world, world.home), { x, y }, "shallow")).toBe(skiff);
      }
  });
});
