import { describe, expect, it } from "vitest";
import { GOOD_IDS } from "../../src/content/goods";
import { HUB } from "../../src/content/names";
import { HUB_NICK, ISLAND_NICKS, type NickForm, REGION_NICKS } from "../../src/content/nicknames";
import { THEME_IDS, THEME_MOST, THEMES } from "../../src/content/themes";
import { SITES } from "../../src/content/tuning";
import { nicksFor, themesFor } from "../../src/sim/places";
import { type BandOrHub, bandOrHub } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { generateWorld, type Ring, type World } from "../../src/sim/world";

const SEEDS = Array.from({ length: 40 }, (_, i) => `place-${i}`);
const OUTER = ["easy", "middling", "hard"] as const;
/** Each planet once, however many tests look at it. None of them changes one. */
const planets = new Map<string, World>();
function planet(seed: string): World {
  const world = planets.get(seed) ?? generateWorld(seed);
  planets.set(seed, world);
  return world;
}

/** What there was to deal in before there was any fuel, which came with generators of its own. */
const DEALT_THEN = GOOD_IDS.filter(
  (g) => g !== "coal" && g !== "oil" && g !== "bitumen" && g !== "longBox",
);

/**
 * What a planet is before landmarks touch it, boiled down to one number. The islands' names, places
 * and coasts aren't in it: landmarks rename and reshape some, and a continent moves its neighbours.
 * `land` below has those.
 */
const landmarks = (w: World) =>
  seedRng(
    JSON.stringify([
      w.home,
      w.wind.heading,
      w.wind.phases,
      w.regions.map((r) => [r.id, r.ring, r.name, r.x, r.y]),
      w.islands.map((i) => [i.id, i.region]),
      w.ports.map((p) => [
        p.island,
        p.makes,
        p.lacks,
        p.goodwill,
        DEALT_THEN.map((g) => [p.stock[g], p.usual[g]]),
      ]),
    ]),
  ).s;

/** Where the land is, what it is called and what is on it, landmarks and all: the same in one number. */
const land = (w: World) =>
  seedRng(
    JSON.stringify([
      w.islands.map((i) => [i.id, i.region, i.name, i.x, i.y, i.reach, i.coast]),
      w.landmarks.map((l) => [l.id, l.island]),
      w.ports.map((p) => [p.island, DEALT_THEN.map((g) => [p.stock[g], p.usual[g]])]),
    ]),
  ).s;

describe("a new planet", () => {
  // Taken from the generator for the new disc (D-136), with six names moved on the rim (D-139).
  // If one of these moves again, so has what every seed anybody has shared leads to. A planet in play
  // is in its save, and stays as it is.
  it.each([
    ["brim", 2059084997],
    ["test", 3627386600],
    ["rich", 524209076],
    ["seed-7", 1602771892],
    ["", 4030200733],
  ])("is where it was: %j", (seed, was) => {
    const world = generateWorld(seed);
    // D-162 renamed the sea three places widdershins. Compare under its original name.
    const market = world.regions.filter((r) => r.ring === "rim")[9];
    expect(market).toMatchObject({ name: "The Bleeding Edge", difficulty: 3 });
    if (market) market.name = "The Audible Edge";
    expect(landmarks(world)).toBe(was);
  });

  it.each([
    ["brim", 2566653429],
    ["test", 1104037759],
    ["rich", 2536307347],
    ["seed-7", 4094153421],
    ["", 705289816],
    ["round-3", 980135708],
    ["marks-12", 1099350539],
  ])("has its land and its landmarks where they were: %j", (seed, was) => {
    expect(land(generateWorld(seed))).toBe(was);
  });
});

describe("themes", () => {
  it("are the six of the chart, each making something common", () => {
    expect(THEME_IDS).toEqual(["pinewood", "marsh", "rock", "gardens", "shoals", "ruins"]);
    for (const id of THEME_IDS) {
      expect(THEMES[id].name).toMatch(/^[A-Z][a-z]+( [a-z]+)?$/);
      const times = Object.values<number>(THEMES[id].common);
      expect(times.length).toBeGreaterThan(0);
      for (const n of times) expect(n).toBeGreaterThan(1);
    }
  });

  it.each(SEEDS)("give every region but the hub one, and no band too much of one: %s", (seed) => {
    const { regions } = planet(seed);
    for (const region of regions) {
      if (region.ring === "hub") expect(region.theme).toBeNull();
      else {
        const band = bandOrHub(region);
        if (band === "hub" || !region.theme) throw Error("missing theme");
        expect(THEME_IDS).toContain(region.theme);
        const available = { ...SITES.onLand[band], ...SITES.inWater[band] };
        for (const kind of Object.keys(THEMES[region.theme].common))
          expect(available).toHaveProperty(kind);
      }
    }
    for (const ring of OUTER)
      for (const id of THEME_IDS) {
        const sharing = regions.filter((r) => bandOrHub(r) === ring && r.theme === id);
        expect(sharing.length, `${ring} ${id}`).toBeLessThanOrEqual(THEME_MOST[ring]);
      }
  });

  it("lean by difficulty: ruins in hard seas, pinewood and gardens in easy ones", () => {
    const share = (ring: BandOrHub, ids: string[]) => {
      const all = SEEDS.flatMap((seed) => planet(seed).regions).filter(
        (r) => bandOrHub(r) === ring,
      );
      return all.filter((r) => ids.includes(r.theme ?? "")).length / all.length;
    };
    expect(share("middling", ["ruins"])).toBe(0);
    expect(share("easy", ["ruins"])).toBe(0);
    expect(share("hard", ["ruins"])).toBeGreaterThan(share("middling", ["ruins"]) * 2);
    expect(share("hard", ["ruins"])).toBeGreaterThan(0.25);
    const woods = ["pinewood", "gardens"];
    expect(share("easy", woods)).toBeGreaterThan(0.5);
    expect(share("easy", woods)).toBeGreaterThan(share("middling", woods) * 1.4);
    expect(share("middling", woods)).toBeGreaterThan(share("hard", woods));
  });

  it("differ between planets, and every one turns up", () => {
    const of = (seed: string) => planet(seed).regions.map((r) => r.theme);
    expect(generateWorld("place-0").regions.map((r) => r.theme)).toEqual(of("place-0"));
    expect(of("place-0")).not.toEqual(of("place-1"));
    expect(new Set(SEEDS.flatMap(of))).toEqual(new Set([null, ...THEME_IDS]));
  });

  it("cope with more regions than any planet has, as an edited save might", () => {
    const rings: BandOrHub[] = [
      "hub",
      ...Array<BandOrHub>(60).fill("hard"),
      ...Array<BandOrHub>(39).fill("easy"),
    ];
    const themes = themesFor("crowded", rings);
    expect(themes).toHaveLength(100);
    expect(themes.slice(1).every((t) => t !== null)).toBe(true);
  });
});

/** Every name one way of making them can make. */
const everyNick = (form: NickForm) =>
  form.first.flatMap((a) => form.last.filter((b) => b !== a).map((b) => `${a}${form.join}${b}`));
const SWEARS = /shit|shat|fuck|piss|crap|fart|damn|bastard|balls|\bass\b/i;

describe("what the crew calls places", () => {
  const islandForms = Object.values<NickForm>(ISLAND_NICKS);
  const regionForms = Object.values<NickForm>(REGION_NICKS);

  it("has names to spare for the biggest planet a save can hold", () => {
    for (const form of [...islandForms, ...regionForms]) {
      expect(new Set(form.first).size).toBe(form.first.length);
      expect(new Set(form.last).size).toBe(form.last.length);
    }
    const islands = islandForms.flatMap(everyNick);
    const regions = regionForms.flatMap(everyNick);
    expect(new Set(islands).size).toBe(islands.length);
    expect(new Set(regions).size).toBe(regions.length);
    expect(islands.length).toBeGreaterThan(2000);
    expect(regions.length).toBeGreaterThan(200);
    for (const hub of [HUB_NICK.region, HUB_NICK.island]) {
      expect(islands).not.toContain(hub);
      expect(regions).not.toContain(hub);
    }
  });

  it("can make the ones in the brief", () => {
    const islands = islandForms.flatMap(everyNick);
    for (const nick of ["Shitpan", "Widow's Elbow", "That Fucking Reef", "Dead Goat", "Old Wet"])
      expect(islands).toContain(nick);
  });

  it.each(SEEDS)("gives every place one of its own, beside the official name: %s", (seed) => {
    const { regions, islands } = planet(seed);
    const nicks = [...regions, ...islands].map((p) => p.nick);
    for (const nick of nicks) expect(nick).toMatch(/^[A-Z][A-Za-z' ]+$/);
    expect(new Set(nicks).size).toBe(nicks.length);
    expect(nicks.length).toBeGreaterThanOrEqual(25 + 1 + 16 * 8 + 8);
    const official = new Set([...regions, ...islands].map((p) => p.name));
    for (const nick of nicks) expect(official.has(nick)).toBe(false);

    const hub = regions.find((r) => r.ring === "hub");
    expect(hub).toMatchObject({ name: HUB.region, nick: HUB_NICK.region });
    expect(islands.find((i) => i.region === hub?.id)).toMatchObject({
      name: HUB.island,
      nick: HUB_NICK.island,
    });
    // About one in three swears, at most.
    expect(islands.filter((i) => SWEARS.test(i.nick)).length).toBeLessThan(islands.length / 3);
  });

  // "Old Turnip" can be made from the chart's words as well as from the crew's, and four more can.
  it.each(["scan-25", "scan-38", "scan-55"])(
    "never calls a place what the chart calls any place: %s",
    (seed) => {
      const { regions, islands } = generateWorld(seed);
      const places = [...regions, ...islands];
      const official = new Set(places.map((p) => p.name));
      expect(places.map((p) => p.nick).filter((nick) => official.has(nick))).toEqual([]);
      expect(new Set(places.map((p) => p.nick)).size).toBe(places.length);
    },
  );

  it("never does on any of a hundred and sixty planets", () => {
    const shared: string[] = [];
    for (let i = 0; i < 160; i++) {
      const { regions, islands } = generateWorld(`sweep-${i}`);
      const places = [...regions, ...islands];
      const official = new Set(places.map((p) => p.name));
      for (const { nick } of places) if (official.has(nick)) shared.push(`sweep-${i}: ${nick}`);
    }
    expect(shared).toEqual([]);
  });

  it("keeps clear of whatever names it is told the chart has", () => {
    const rings: Ring[] = ["hub", "inner", "deep", "rim"];
    const homes = Array.from({ length: 300 }, (_, i) => i % rings.length);
    const free = nicksFor("taken", rings, homes, []);
    // Every name it would have used is the chart's now, so none of them will do.
    const taken = [...free.regions, ...free.islands].filter(
      (nick) => nick !== HUB_NICK.region && nick !== HUB_NICK.island,
    );
    const nicks = nicksFor("taken", rings, homes, taken);
    const made = [...nicks.regions, ...nicks.islands];
    expect(made.filter((nick) => taken.includes(nick))).toEqual([]);
    expect(new Set(made).size).toBe(made.length);
    expect(made).toHaveLength(rings.length + homes.length);
  });

  it("never says one word twice, as in Wet Wet", () => {
    const forms = [...islandForms, ...regionForms];
    const twice = forms.flatMap((form) =>
      form.first.filter((word) => form.last.includes(word)).map((w) => `${w}${form.join}${w}`),
    );
    // Some word has to be in both halves of one way of making a name, or this shows nothing.
    expect(twice).toContain("Wet Wet");
    const rings: Ring[] = ["hub", ...Array<Ring>(99).fill("rim")];
    const homes = Array.from({ length: 1000 }, (_, i) => i % 100);
    const said: string[] = [];
    for (let i = 0; i < 40; i++) {
      const nicks = nicksFor(`twice-${i}`, rings, homes, []);
      said.push(...[...nicks.regions, ...nicks.islands].filter((nick) => twice.includes(nick)));
    }
    expect(said).toEqual([]);
  });

  it("swears now and then, about whole waters too, and uses every way of making a name", () => {
    const worlds = SEEDS.map((seed) => planet(seed));
    const waters = worlds.flatMap((w) => w.regions.map((r) => r.nick));
    const crude = waters.filter((nick) => SWEARS.test(nick)).length;
    expect(crude).toBeGreaterThan(waters.length / 20);
    expect(crude).toBeLessThan(waters.length / 3);
    const rocks = worlds.flatMap((w) => w.islands.map((i) => i.nick));
    expect(rocks.filter((nick) => SWEARS.test(nick)).length).toBeGreaterThan(rocks.length / 8);
    for (const form of islandForms) {
      const made = new Set(everyNick(form));
      expect(rocks.some((nick) => made.has(nick))).toBe(true);
    }
  });

  it("is the same for one seed and different for another", () => {
    const of = (seed: string) => planet(seed).islands.map((i) => i.nick);
    expect(generateWorld("place-0").islands.map((i) => i.nick)).toEqual(of("place-0"));
    expect(of("place-0")).not.toEqual(of("place-1"));
  });

  it("copes with the most places a save can hold", () => {
    const rings: Ring[] = ["hub", ...Array<Ring>(99).fill("rim")];
    const homes = Array.from({ length: 1000 }, (_, i) => i % 100);
    const nicks = nicksFor("crowded", rings, homes, []);
    expect(new Set(nicks.regions).size).toBe(100);
    expect(new Set(nicks.islands).size).toBe(1000);
    // Only the first island in the hub is the hub's.
    expect(nicks.islands.filter((n) => n === HUB_NICK.island)).toHaveLength(1);
  });
});
