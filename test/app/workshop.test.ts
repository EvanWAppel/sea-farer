import { describe, expect, it } from "vitest";
import { noteFor } from "../../src/app/pages";
import { whyNot } from "../../src/app/trial";
import { benchHere, type Line, shelvesHere } from "../../src/app/workshop";
import { DRIVES, REFITS } from "../../src/content/drives";
import { ASHORE } from "../../src/content/empire-words";
import { FITTINGS } from "../../src/content/fittings";
import { BARS, FITTING, PAGE_NOTES, REFIT, WANTED } from "../../src/content/fleet-words";
import { GOOD_IDS, RECIPE_IDS, RECIPES } from "../../src/content/goods";
import { HARBOUR_BARS, HARBOUR_LEVELS } from "../../src/content/harbour";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { CATEGORIES, QUEUE, QUEUE_BARS, QUEUE_WORDS } from "../../src/content/levels";
import { FLEET } from "../../src/content/tuning";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { type Game, newGame, obey } from "../../src/sim/game";
import { categoryOf } from "../../src/sim/queue";
import { type Holding, ticksIn } from "../../src/sim/state";
import { awayYard, gameAtHome, gameAtYard, layUp } from "../helpers/fleet";
import { anchorHome } from "../helpers/game";
import { setHome } from "../helpers/harbour";
import { seasoned } from "../helpers/queue";

/** At home at this level, with plenty of everything in the stores. */
function homeAt(level: number): Game {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.xp = xpFor(level);
  for (const good of GOOD_IDS) game.stores[good] = 90;
  return game;
}

const shelf = (game: Game, id: (typeof CATEGORIES)[number]) => {
  const found = shelvesHere(game).find((s) => s.id === id);
  if (!found) throw new Error(`no tab for ${id}`);
  return found;
};
const line = (game: Game, tab: (typeof CATEGORIES)[number], id: string): Line => {
  const found = shelf(game, tab).lines.find((l) => l.id === id);
  if (!found) throw new Error(`${id} isn't under ${tab}`);
  return found;
};

describe("what the workshop here has on offer, under its tabs", () => {
  it("has a tab for each kind with anything in it, in the order they are kept in, then boats and home", () => {
    const tabs = shelvesHere(homeAt(1));
    expect(tabs.map((t) => t.id)).toEqual(["refined", "fittings", "weapons", "boats", "home"]);
    expect(tabs.map((t) => t.name)).toEqual([
      "Refined goods",
      "Fittings",
      "Weapons",
      "Boats",
      "Home",
    ]);
    // Gadgets are found, not made.
    expect(tabs.map((t) => t.id)).not.toContain("gadgets");
    const order = tabs.map((t) => CATEGORIES.indexOf(t.id));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("lists what the player's level can make, then the next level's, locked, and nothing further off", () => {
    for (const level of [1, 2, 5]) {
      const game = homeAt(level);
      const ids = shelvesHere(game).flatMap((s) => s.lines.map((l) => l.id));
      const recipes = (at: (n: number) => boolean) =>
        RECIPE_IDS.filter((id) => at(RECIPES[id].level));
      const hulls = (at: (n: number) => boolean) => HULL_IDS.filter((id) => at(HULLS[id].level));
      for (const id of [...recipes((n) => n <= level + 1), ...hulls((n) => n <= level + 1)])
        expect(ids).toContain(id);
      for (const id of [...recipes((n) => n > level + 1), ...hulls((n) => n > level + 1)])
        expect(ids).not.toContain(id);
      for (const { id, lines } of shelvesHere(game)) {
        const locked = lines.map((l) => l.locked !== null);
        // The locked ones come after all the others.
        expect(locked, id).toEqual([...locked].sort((a, b) => Number(a) - Number(b)));
        for (const l of lines.filter((l) => l.locked !== null)) {
          expect(l.locked).toBe(level + 1);
          expect(l.bar).toBeNull();
        }
      }
    }
  });

  it("says of a recipe what it is, what it makes, how long it takes and how much room", () => {
    const game = homeAt(1);
    const planks = line(game, "refined", "planks");
    expect(planks).toMatchObject({
      name: "Saw planks",
      days: RECIPES.planks.days,
      spaces: 1,
      needs: RECIPES.planks.needs,
      locked: null,
      bar: null,
      order: { type: "craft", recipe: "planks" },
    });
    expect(planks.about).toBe(`${RECIPES.planks.about} Makes 4 planks.`);
    expect(planks.have).toBe("");
    // A fitting says what it does aboard, and how many there are already.
    game.ship.gear = ["sails"];
    const sails = line(game, "fittings", "sails");
    expect(sails.about).toContain(RECIPES.sails.about);
    expect(sails.have).toBe(FITTING.aboard(1));
    expect(sails.notes.join(" ")).toContain(FITTING.toLocker);
    expect(line(game, "fittings", "hold").notes).toEqual([]);
    expect(line(game, "weapons", "muskets").spaces).toBe(RECIPES.muskets.spaces);
    expect(categoryOf({ recipe: "muskets" })).toBe("weapons");
  });

  it("says why something can't be queued, in the words the rules give", () => {
    const game = homeAt(1);
    for (const good of GOOD_IDS) game.stores[good] = 0;
    game.stores.timber = 2;
    expect(line(game, "refined", "planks").bar).toBe(BARS.craft.short);
    expect(line(game, "boats", "skiff").bar).toBe(BARS["build-ship"].short);
    expect(line(game, "home", "level-2").locked).toBe(2);
    // With no room left, that is said before what is short.
    for (const good of GOOD_IDS) game.stores[good] = 90;
    while (obey(game, { type: "craft", recipe: "planks" }).length === 0);
    expect(game.jobs).toHaveLength(QUEUE.room(1));
    expect(line(game, "refined", "planks").bar).toBe(QUEUE_BARS["queue-full"]);
    expect(line(game, "refined", "planks").bar).toBe(whyNot("craft", "queue-full"));
    expect(line(game, "boats", "skiff").bar).toBe(QUEUE_BARS["queue-full"]);
  });

  it("lists hulls under boats, with why anybody would want one, and the yard a big one needs", () => {
    const game = seasoned(homeAt(1));
    const cutter = line(game, "boats", "cutter");
    expect(cutter).toMatchObject({
      name: "Cutter",
      days: HULLS.cutter.days,
      spaces: HULLS.cutter.spaces,
      needs: HULLS.cutter.needs,
      order: { type: "build-ship", hull: "cutter" },
      bar: null,
    });
    expect(cutter.about).toBe(`${WANTED.cutter} ${HULLS.cutter.about}`);
    expect(cutter.notes).toEqual([REFIT.asBuilt]);
    expect(line(game, "boats", "brig").bar).toBe(whyNot("build-ship", "no-yard"));
    // Every berth taken.
    const full = seasoned(homeAt(1));
    for (let i = 0; i < FLEET.home; i++) layUp(full, "skiff");
    expect(line(full, "boats", "skiff").bar).toBe(whyNot("build-ship", "no-room"));
  });

  it("lists every other drive under boats, with what it takes beside goods", () => {
    const { game } = awayYard();
    game.xp = xpFor(REFITS.steam.level);
    for (const good of GOOD_IDS) (game.holdings[0] as Holding).stores[good] = 90;
    const steam = line(game, "boats", "steam");
    expect(steam).toMatchObject({
      name: "Refit: steam",
      about: DRIVES.steam.about,
      days: REFITS.steam.days,
      spaces: REFITS.steam.spaces,
      needs: REFITS.steam.needs,
      notes: [],
      locked: null,
      bar: null,
      order: { type: "refit", drive: "steam" },
    });
    expect(line(game, "boats", "solar").locked).toBe(REFITS.solar.level);
    expect(shelf(game, "boats").lines.map((l) => l.id)).not.toContain("sail");
    game.xp = xpFor(TOP_LEVEL);
    expect(line(game, "boats", "diesel").notes).toEqual([REFIT.yard]);
    const nuclear = line(game, "boats", "nuclear");
    expect(nuclear.notes).toEqual([REFIT.yard, REFIT.part(FITTINGS.core.name)]);
    expect(nuclear.bar).toBe(BARS.refit["no-part"]);
    obey(game, steam.order);
    expect(line(game, "boats", "solar").bar).toBe(BARS.refit.busy);
  });

  it("has a drive that is made and of no use to the ship here, to be taken to bits", () => {
    const { game } = awayYard();
    const there = game.holdings[0] as Holding;
    game.xp = xpFor(TOP_LEVEL);
    for (const good of GOOD_IDS) there.stores[good] = 50;
    obey(game, { type: "refit", drive: "steam" });
    const name = QUEUE_WORDS.refitFor("Steam", game.called);
    expect(benchHere(game)?.hand).toMatchObject([{ name, spare: false }]);
    Object.assign(there.jobs[0] as object, { ticks: 0 });
    game.ship.drive = "steam";
    expect(benchHere(game)?.made).toMatchObject([
      { name, spare: true, standing: REFIT.same(game.called) },
    ]);
  });

  it("lists home's next level under home, with what it brings, and nothing at the top", () => {
    const game = homeAt(2);
    const jetty = line(game, "home", "level-2");
    const [, second] = HARBOUR_LEVELS;
    expect(jetty).toMatchObject({
      name: "Jetty",
      about: second.about,
      days: second.days,
      spaces: second.spaces,
      needs: second.needs,
      order: { type: "improve" },
      locked: null,
      bar: null,
    });
    expect(jetty.notes).toEqual(["It brings richer sites at home (50% more)."]);
    obey(game, { type: "improve" });
    expect(line(game, "home", "level-2").bar).toBe(HARBOUR_BARS.improve.improving);
    // The level after is two above the player's: not listed, but the tab stays.
    setHome(game, 2);
    expect(shelf(game, "home").lines).toEqual([]);
    game.xp = xpFor(3);
    expect(line(game, "home", "level-3").locked).toBe(4);
    game.xp = xpFor(4);
    for (const good of GOOD_IDS) game.stores[good] = 0;
    expect(line(game, "home", "level-3").bar).toBe(HARBOUR_BARS.improve.short);
    setHome(seasoned(game), HARBOUR_LEVELS.length);
    expect(shelf(game, "home").lines).toEqual([]);
  });

  it("goes by what the island has: recipes with a workshop, boats with a harbour, and never home", () => {
    const { game } = gameAtYard(["workshop"]);
    expect(shelvesHere(game).map((t) => t.id)).toEqual(["refined", "fittings", "weapons"]);
    const yard = gameAtYard(["harbour", "yard"]);
    expect(shelvesHere(yard.game).map((t) => t.id)).toEqual(["boats"]);
    expect(line(yard.game, "boats", "brig").bar).toBe(BARS["build-ship"].short);
    const both = gameAtYard(["workshop", "harbour"]);
    expect(shelvesHere(both.game).map((t) => t.id)).toEqual([
      "refined",
      "fittings",
      "weapons",
      "boats",
    ]);
    // Away from anywhere there is nothing.
    both.game.ship.anchored = false;
    expect(shelvesHere(both.game)).toEqual([]);
    expect(benchHere(both.game)).toBeNull();
  });
});

describe("the queue here, as the workshop shows it", () => {
  it("is empty to begin with, and says how much room there is", () => {
    const game = homeAt(2);
    expect(benchHere(game)).toEqual({
      room: QUEUE_WORDS.room(0, 8),
      share: 0,
      hand: [],
      waiting: [],
      made: [],
    });
  });

  it("puts what is in hand first, then what waits, each with its room and where it can be moved to", () => {
    const game = homeAt(3);
    game.jobs = [
      { recipe: "planks", ticks: 0, left: 2 },
      { recipe: "canvas", ticks: ticksIn(0.2) },
      { recipe: "muskets", ticks: ticksIn(1) },
      { recipe: "planks", ticks: 0, left: 1 },
      { hull: "cutter", called: "Plain Kettle", ticks: ticksIn(2) },
      { level: 2, ticks: ticksIn(1.5) },
    ];
    const bench = benchHere(game);
    expect(bench?.room).toBe(QUEUE_WORDS.room(1 + 1 + 2 + 1 + 3 + 3, 10));
    expect(bench?.share).toBeCloseTo(1.1);
    expect(bench?.hand).toEqual([
      {
        which: 1,
        name: "Weave canvas",
        state: "hand",
        standing: "Ready in 0.2 days.",
        spaces: 1,
        spare: false,
        up: null,
        down: null,
      },
    ]);
    expect(
      bench?.waiting.map(({ which, name, spaces, up, down }) => [which, name, spaces, up, down]),
    ).toEqual([
      [2, "Muskets", 2, null, 4],
      [4, QUEUE_WORDS.hull("Cutter", "Plain Kettle"), 3, 2, 5],
      [5, QUEUE_WORDS.level("Jetty"), 3, 4, null],
    ]);
    expect(bench?.waiting[0]?.standing).toBe("1 day");
    expect(bench?.made.map((r) => [r.which, r.standing])).toEqual([
      [0, ASHORE.noRoom],
      [3, ASHORE.noRoom],
    ]);
    // Moved where it says, it is where it said.
    const [, cutter] = bench?.waiting ?? [];
    obey(game, { type: "move-job", from: cutter?.which ?? -1, to: cutter?.up ?? -1 });
    expect(benchHere(game)?.waiting.map((r) => r.name)).toEqual([
      QUEUE_WORDS.hull("Cutter", "Plain Kettle"),
      "Muskets",
      QUEUE_WORDS.level("Jetty"),
    ]);
  });

  it("has more in hand where there are more benches", () => {
    const game = seasoned(homeAt(1));
    setHome(game, 4);
    game.jobs = [
      { recipe: "canvas", ticks: ticksIn(0.2) },
      { recipe: "muskets", ticks: ticksIn(1) },
      { recipe: "planks", ticks: ticksIn(1) },
    ];
    const bench = benchHere(game);
    expect(bench?.hand.map((r) => r.name)).toEqual(["Weave canvas", "Muskets"]);
    expect(bench?.waiting).toMatchObject([{ name: "Saw planks", up: null, down: null }]);
  });
});

describe("the notes beside a harbour's pages", () => {
  it("says on the ship's page that a ship waits, once the one you have is sound", () => {
    const game = gameAtHome();
    expect(noteFor(game, "ship")).toBe(PAGE_NOTES.sound);
    layUp(game, "cutter");
    expect(noteFor(game, "ship")).toBe(PAGE_NOTES.waiting(1));
    layUp(game, "sloop", {}, { how: "coming", ready: ticksIn(3) });
    expect(noteFor(game, "ship")).toBe(PAGE_NOTES.waiting(1));
    game.ship.hull = 40;
    expect(noteFor(game, "ship")).toBe(PAGE_NOTES.mend);
  });
});
