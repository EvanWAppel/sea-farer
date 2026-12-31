import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALL_PLACES,
  copyPlace,
  downloadPlace,
  downloadSave,
  emptyPlace,
  firstEmpty,
  isFull,
  Keeper,
  lastPlayed,
  lookAt,
  onMoved,
  openPlace,
  TEST_PLACE,
} from "../../src/app/storage";
import { PLANET } from "../../src/content/planet";
import { TEST_WORDS } from "../../src/content/test-games";
import { embark, type Game, newGame } from "../../src/sim/game";
import { parseSave, SAVE_VERSION, SaveError, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { control } from "../helpers/hub";
import { FakeStorage, stableSave } from "../helpers/storage";

/** What the page used when it kept only one game. */
const OLD = "sea-farer:save";
const OLD_OWNER = "sea-farer:owner";

let storage: FakeStorage;
beforeEach(() => {
  storage = new FakeStorage();
  vi.stubGlobal("localStorage", storage);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const planets = new Map<string, Game>();
/** A game on this planet, some days in. */
function game(seed: string, days = 0): Game {
  if (!planets.has(seed)) planets.set(seed, newGame(seed));
  return { ...structuredClone(planets.get(seed) as Game), tick: ticksIn(days) };
}
/** Start playing in a place, as the page does. */
function playIn(place: number, g: Game): Keeper {
  const keeper = new Keeper(place);
  expect(keeper.keep(g)).toBe("saved");
  return keeper;
}
const seedIn = (place: number) => {
  const found = lookAt(place);
  return found.is === "game" ? found.about.seed : found.is;
};

describe("several games on the planet everybody plays on", () => {
  const about = (place: number) => {
    const found = lookAt(place);
    if (found.is !== "game") throw new Error(`nothing in place ${place}`);
    return found.about;
  };

  it("are called by what the planet is called now, and told apart by their seeds", () => {
    for (const place of [1, 2, 3]) playIn(place, embark(`luck ${place}`));
    playIn(4, game("Brim Major"));
    expect([1, 2, 3, 4].map((place) => about(place).planet)).toEqual([
      ...Array(3).fill(PLANET.name),
      "Brim Major",
    ]);
    expect(new Set([1, 2, 3].map((place) => about(place).seed)).size).toBe(3);
  });

  it("are not taken for each other when one takes the place of another", () => {
    const keeper = playIn(1, embark("one"));
    playIn(1, embark("two"));
    expect(keeper.keep(embark("one"))).toBe("replaced");
  });
});

it("leaves a refused last game in place when listing, continuing and autosaving", () => {
  const text = stableSave(game("stable"));
  storage.setItem(OLD, text);
  storage.setItem("sea-farer:last", "1");
  const before = [...storage.kept];
  expect(ALL_PLACES.map(lookAt)[0]).toEqual({
    is: "bad",
    why: expect.stringMatching(/before the disc was redrawn/),
  });
  expect(lastPlayed()).toBeNull();
  expect(() => openPlace(1)).toThrow(SaveError);
  expect(firstEmpty()).toBe(2);
  expect([...storage.kept]).toEqual(before);
  storage.setItem("sea-farer:save:3", writeSave(game("current"), 5));
  expect(lastPlayed()).toBe(3);
  expect(openPlace(3).seed).toBe("current");
  const keeper = new Keeper(firstEmpty());
  expect(keeper.keep(game("fresh"))).toBe("saved");
  expect(keeper.keep(game("fresh", 1))).toBe("saved");
  expect(lastPlayed()).toBe(2);
  expect(() => copyPlace(2, 1)).toThrow(/taken/);
  storage.setItem("sea-farer:save:4", text);
  storage.setItem("sea-farer:save:5", text);
  expect(firstEmpty()).toBeNull();
  expect(storage.getItem(OLD)).toBe(text);
});

it("requires explicit replacement if stable filled the place before autosaving began", () => {
  const place = firstEmpty();
  const text = stableSave(game("stable"));
  storage.setItem(OLD, text);
  expect(new Keeper(place).keep(game("fresh"))).toBe("elsewhere");
  expect([...storage.kept]).toEqual([[OLD, text]]);
  expect(new Keeper(place, "replace").keep(game("fresh"))).toBe("saved");
  expect(openPlace(1).seed).toBe("fresh");
});

it("does not claim a place changed before the first save", () => {
  const waiting = new Keeper(1);
  const other = playIn(1, game("other"));
  expect(waiting.keep(game("first"))).toBe("replaced");
  expect(other.keep(game("other", 1))).toBe("saved");
});

it("won't overwrite a stable import between claiming an empty place and writing there", () => {
  const text = stableSave(game("stable"));
  const keeper = new Keeper(firstEmpty());
  storage.onChange = () => {
    storage.onChange = () => {};
    storage.setItem(OLD, text);
  };
  expect(keeper.keep(game("fresh"))).toBe("elsewhere");
  expect(keeper.keep(game("fresh", 1))).toBe("elsewhere");
  expect(storage.getItem(OLD)).toBe(text);
});

it("stops autosaving if the text changes even when the owner key hasn't changed", () => {
  const keeper = playIn(1, game("fresh"));
  const text = stableSave(game("stable"));
  storage.setItem(OLD, text);
  expect(keeper.keep(game("fresh", 1))).toBe("elsewhere");
  expect(storage.getItem(OLD)).toBe(text);
});

describe("the game under the original storage key", () => {
  it("is in the first place, without a byte of storage having been touched", () => {
    const text = writeSave(game("first"));
    storage.kept.set(OLD, text);
    storage.room = 0;
    expect(seedIn(1)).toBe(parseSave(text).seed);
    expect(lastPlayed()).toBe(1);
    expect(firstEmpty()).toBe(2);
    expect([...storage.kept]).toEqual([[OLD, text]]);
  });

  it("is still there after others have been begun", () => {
    storage.kept.set(OLD, writeSave(game("old")));
    const text = storage.getItem(OLD);
    for (const place of [2, 3, 4, 5]) playIn(place, game(`new ${place}`));
    expect(storage.getItem(OLD)).toBe(text);
    expect(firstEmpty()).toBeNull();
  });

  /** What the old page does to save, word for word. */
  const oldSave = (owner: string, g: Game) => {
    if (storage.getItem(OLD_OWNER) !== owner) return false;
    storage.setItem(OLD, writeSave(g));
    return true;
  };

  it("isn't overwritten by an old tab, once it is played here", () => {
    storage.setItem(OLD_OWNER, "0.5");
    expect(oldSave("0.5", game("old", 1))).toBe(true);
    playIn(1, game("old", 2));
    expect(oldSave("0.5", game("old", 1.5))).toBe(false);
    expect(lookAt(1)).toMatchObject({ about: { day: 3 } });
  });

  it("isn't overwritten here, once an old tab has it", () => {
    const keeper = playIn(1, game("old", 1));
    storage.setItem(OLD_OWNER, "0.5");
    oldSave("0.5", game("old", 4));
    expect(keeper.keep(game("old", 2))).toBe("elsewhere");
    expect(lookAt(1)).toMatchObject({ about: { day: 5, played: null } });
  });

  it("isn't brought back by an old tab after it is deleted", () => {
    storage.setItem(OLD_OWNER, "0.5");
    oldSave("0.5", game("old"));
    emptyPlace(1);
    expect(oldSave("0.5", game("old"))).toBe(false);
    expect(lookAt(1).is).toBe("empty");
  });
});

describe("what is said about a game", () => {
  it("is how far it has got", () => {
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    const g = game("rich", 40);
    control(g, 2);
    g.ship.kind = "brig";
    g.called = "Second Opinion";
    playIn(3, g);
    const about = {
      seed: "rich",
      planet: "rich",
      day: 41,
      regions: 2,
      islands: g.holdings.length,
      hull: "brig",
      called: "Second Opinion",
      settled: false,
      played: 1_800_000_000_000,
    };
    expect(lookAt(3)).toEqual({ is: "game", about });
    Object.assign(g.hub, { stage: "settled", answer: "keep", settled: g.tick, cleared: true });
    playIn(3, g);
    expect(lookAt(3)).toMatchObject({ about: { settled: true } });
  });

  it("is only worked out again when it is saved again", () => {
    for (const place of ALL_PLACES) playIn(place, game("one"));
    const first = ALL_PLACES.map(lookAt);
    for (const [i, place] of ALL_PLACES.entries()) expect(lookAt(place)).toBe(first[i]);
    playIn(2, game("one", 7));
    expect(lookAt(2)).toMatchObject({ about: { day: 8 } });
    expect(lookAt(3)).toBe(first[2]);
  });

  it("doesn't take the word of a planet's name for when it was played", () => {
    storage.kept.set(OLD, writeSave(game('{"app":"x","version":9,"played":77,')));
    expect(lookAt(1)).toMatchObject({ about: { played: null } });
  });

  it.each([
    ["cut short", (t: string) => t.slice(0, 5000), /isn't a Sea Farer save/],
    ["nonsense", (t: string) => t.replace('"hull":', '"hulk":'), /damaged/],
    ["empty text", () => "", /isn't a Sea Farer save/],
    [
      "newer",
      (t: string) => t.replace(`"version":${SAVE_VERSION}`, '"version":999'),
      /newer version/,
    ],
  ])("is why it won't open, and it stays, if it is %s", (_, spoil, why) => {
    const text = spoil(writeSave(game("bad")));
    storage.kept.set(OLD, text);
    playIn(2, game("good"));
    expect(lookAt(1)).toEqual({ is: "bad", why: expect.stringMatching(why) });
    expect(lastPlayed()).toBe(2);
    expect(firstEmpty()).toBe(3);
    expect(() => openPlace(1)).toThrow(SaveError);
    expect(storage.getItem(OLD)).toBe(text);
  });
});

describe("the last game played", () => {
  it("is whichever was saved last, not the latest begun", () => {
    const one = playIn(1, game("one"));
    playIn(2, game("two"));
    expect(lastPlayed()).toBe(2);
    one.keep(game("one"));
    expect(lastPlayed()).toBe(1);
  });

  it("is that even if the clock has been put back since", () => {
    vi.useFakeTimers({ now: 5000 });
    playIn(1, game("one"));
    vi.setSystemTime(1000);
    playIn(2, game("two"));
    expect(lastPlayed()).toBe(2);
  });

  it("goes by the times if that one has gone, and is none if they all have", () => {
    vi.useFakeTimers({ now: 5000 });
    playIn(4, game("later"));
    vi.setSystemTime(1000);
    playIn(2, game("earlier"));
    playIn(5, game("gone"));
    emptyPlace(5);
    expect(lastPlayed()).toBe(4);
    emptyPlace(4);
    emptyPlace(2);
    expect(lastPlayed()).toBeNull();
  });
});

describe("a copy", () => {
  it("is another game from then on", () => {
    playIn(1, game("one", 3));
    copyPlace(1, 3);
    playIn(3, game("one", 9));
    expect(lookAt(1)).toMatchObject({ about: { day: 4 } });
    expect(lookAt(3)).toMatchObject({ about: { day: 10 } });
  });

  it("never goes on top of another", () => {
    playIn(1, game("one"));
    playIn(2, game("two"));
    expect(() => copyPlace(1, 2)).toThrow(/taken/);
    expect(seedIn(2)).toBe("two");
  });
});

describe("two tabs", () => {
  it("play different games side by side", () => {
    const one = playIn(1, game("one"));
    const two = playIn(2, game("two"));
    expect(one.keep(game("one", 1))).toBe("saved");
    expect(two.keep(game("two", 1))).toBe("saved");
  });

  it("can't both play the same one: the older stops", () => {
    const older = playIn(2, game("one", 1));
    const newer = playIn(2, game("one", 1));
    newer.keep(game("one", 5));
    expect(older.keep(game("one", 2))).toBe("elsewhere");
    expect(lookAt(2)).toMatchObject({ about: { day: 6 } });
    expect(newer.keep(game("one", 7))).toBe("saved");
  });

  it("don't bring back what the other deleted, not even in the middle of it", () => {
    const keeper = playIn(2, game("one"));
    storage.onChange = () => {
      storage.onChange = () => {};
      expect(keeper.keep(game("one", 1))).not.toBe("saved");
    };
    emptyPlace(2);
    expect(keeper.keep(game("one", 1))).toBe("deleted");
    expect(lookAt(2).is).toBe("empty");
  });

  it("say so when another game is in its place", () => {
    const keeper = playIn(2, game("one"));
    playIn(2, game("two"));
    expect(keeper.keep(game("one", 1))).toBe("replaced");
    expect(seedIn(2)).toBe("two");
  });
});

describe("storage that is full", () => {
  it("refuses, and leaves everything as it was", () => {
    playIn(1, game("one"));
    const before = [...storage.kept];
    storage.room = before.reduce((n, [k, v]) => n + k.length + v.length, 100);
    let refusal: unknown;
    try {
      new Keeper(2).keep(game("two"));
    } catch (error) {
      refusal = error;
    }
    expect(isFull(refusal)).toBe(true);
    expect(isFull(new DOMException("blocked", "SecurityError"))).toBe(false);
    expect(() => copyPlace(1, 3)).toThrow();
    expect(lookAt(2).is).toBe("empty");
    expect(lookAt(3).is).toBe("empty");
    expect(storage.getItem(OLD)).toBe(before.find(([k]) => k === OLD)?.[1]);
  });

  it("saves as soon as there is room again", () => {
    const keeper = new Keeper(2);
    storage.room = 0;
    expect(() => keeper.keep(game("two"))).toThrow();
    storage.room = Number.POSITIVE_INFINITY;
    expect(keeper.keep(game("two"))).toBe("saved");
  });

  it("doesn't take the place back from whoever used it meanwhile", () => {
    const keeper = new Keeper(2);
    storage.room = 0;
    expect(() => keeper.keep(game("unsaved"))).toThrow();
    storage.room = Number.POSITIVE_INFINITY;
    playIn(2, game("other"));
    expect(keeper.keep(game("unsaved"))).toBe("replaced");
    expect(seedIn(2)).toBe("other");
  });

  it("still saves when only the note of what was played last won't fit", () => {
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === "sea-farer:last") throw new DOMException("full", "QuotaExceededError");
      set(key, value);
    };
    playIn(2, game("two"));
    expect(lastPlayed()).toBe(2);
  });
});

it("a game with nowhere to go refuses to be saved", () => {
  expect(() => new Keeper(null).keep(game("one"))).toThrow();
  expect(storage.kept.size).toBe(0);
});

describe("the test game", () => {
  const TEST = "sea-farer:test:save";
  const testGame = (seed: string, days = 0): Game => ({ ...game(seed, days), testing: true });
  const keys = () => [...storage.kept.keys()].sort();

  it("leaves a refused test game alone until its replacement is confirmed", () => {
    const text = stableSave(testGame("stable"));
    storage.setItem(TEST, text);
    expect(lookAt(TEST_PLACE)).toMatchObject({ is: "bad", why: expect.stringMatching(/redrawn/) });
    expect(() => openPlace(TEST_PLACE)).toThrow(SaveError);
    expect(new Keeper(TEST_PLACE).keep(testGame("trial"))).toBe("elsewhere");
    expect([...storage.kept]).toEqual([[TEST, text]]);
    expect(new Keeper(TEST_PLACE, "replace").keep(testGame("trial"))).toBe("saved");
    expect(openPlace(TEST_PLACE).seed).toBe("trial");
  });

  it("is kept under a name of its own, apart from every place", () => {
    const keeper = new Keeper(TEST_PLACE);
    expect(keeper.keep(testGame("trial", 2))).toBe("saved");
    expect(keys()).toEqual(["sea-farer:test:owner", TEST]);
    expect(lookAt(TEST_PLACE)).toMatchObject({ is: "game", about: { seed: "trial", day: 3 } });
    expect(openPlace(TEST_PLACE)).toMatchObject({ seed: "trial", testing: true });
    // No place has it, it isn't the game to go on with, and it takes no room from the others.
    for (const place of ALL_PLACES) expect(lookAt(place).is).toBe("empty");
    expect(lastPlayed()).toBeNull();
    expect(firstEmpty()).toBe(1);
  });

  it("is never written over a real game, nor a real game over it, whatever is played", () => {
    playIn(1, game("one", 1));
    const test = new Keeper(TEST_PLACE);
    test.keep(testGame("trial", 1));
    const [real, trial] = [storage.getItem(OLD), storage.getItem(TEST)];
    // Each goes on being saved where it is, and the other isn't touched.
    test.keep(testGame("trial", 5));
    expect(storage.getItem(OLD)).toBe(real);
    expect(lastPlayed()).toBe(1);
    playIn(2, game("two"));
    playIn(1, game("one", 3));
    expect(storage.getItem(TEST)).not.toBe(trial);
    expect(lookAt(TEST_PLACE)).toMatchObject({ about: { seed: "trial", day: 6 } });
    emptyPlace(1);
    expect(lookAt(TEST_PLACE).is).toBe("game");
    emptyPlace(TEST_PLACE);
    expect(lookAt(TEST_PLACE).is).toBe("empty");
    expect(seedIn(2)).toBe("two");
  });

  it("can't be saved in a place, and no other game can be saved in its", () => {
    playIn(1, game("one"));
    const before = [...storage.kept];
    expect(() => new Keeper(1).keep(testGame("trial"))).toThrow(/test game/);
    expect(() => new Keeper(3).keep(testGame("trial"))).toThrow(/test game/);
    expect(() => new Keeper(TEST_PLACE).keep(game("one"))).toThrow(/test game/);
    expect([...storage.kept]).toEqual(before);
  });

  it("won't open from a place, nor a real game from where the test game is kept", () => {
    const trial = writeSave(testGame("trial"));
    const real = writeSave(game("one"));
    storage.kept.set("sea-farer:save:2", trial);
    storage.kept.set(TEST, real);
    expect(lookAt(2)).toEqual({ is: "bad", why: expect.stringMatching(/test game/) });
    expect(() => openPlace(2)).toThrow(SaveError);
    expect(lookAt(TEST_PLACE)).toEqual({ is: "bad", why: expect.stringMatching(/test game/) });
    expect(() => openPlace(TEST_PLACE)).toThrow(SaveError);
    // Neither is the game to go on with, and both stay as they are.
    expect(lastPlayed()).toBeNull();
    expect([storage.getItem("sea-farer:save:2"), storage.getItem(TEST)]).toEqual([trial, real]);
  });

  it("is deleted from where it is kept and nowhere else, and isn't put back by a tab playing it", () => {
    for (const place of ALL_PLACES) playIn(place, game(`real ${place}`, place));
    storage.setItem("sea-farer:settings", "{}");
    const playing = new Keeper(TEST_PLACE);
    playing.keep(testGame("trial", 2));
    const before = [...storage.kept].filter(([key]) => !key.startsWith("sea-farer:test:"));
    expect(before).toHaveLength(ALL_PLACES.length * 2 + 2);
    emptyPlace(TEST_PLACE);
    // Everything else is there to the letter: five games, their claims, the last played, the settings.
    expect([...storage.kept]).toEqual(before);
    expect(lookAt(TEST_PLACE)).toEqual({ is: "empty" });
    expect(lastPlayed()).toBe(ALL_PLACES.at(-1));
    expect(playing.keep(testGame("trial", 3))).toBe("deleted");
    expect(lookAt(TEST_PLACE)).toEqual({ is: "empty" });
  });

  it("can't be opened from a file anywhere, and the refusal says that and no more", () => {
    const file = writeSave(testGame("trial"));
    expect(() => parseSave(file)).toThrow(TEST_WORDS.isTest);
    expect(TEST_WORDS.isTest).toMatch(/can't be opened/);
    // There is nowhere that opens one, so the words don't send anybody looking.
    expect(TEST_WORDS.isTest).not.toMatch(/opens only|offered|where/i);
  });

  it("is played in one tab at a time, like any other", () => {
    const older = new Keeper(TEST_PLACE);
    older.keep(testGame("trial", 1));
    const newer = new Keeper(TEST_PLACE);
    newer.keep(testGame("trial", 4));
    expect(older.keep(testGame("trial", 2))).toBe("elsewhere");
    // A new one takes the old one's place, and whoever was playing that is told.
    new Keeper(TEST_PLACE).keep(testGame("other"));
    expect(newer.keep(testGame("trial", 5))).toBe("replaced");
    expect(lookAt(TEST_PLACE)).toMatchObject({ about: { seed: "other" } });
  });
});

describe("a game saved to a file", () => {
  /** What the page hands the browser to keep: the name of the file, and what is in it. */
  async function saved(act: () => void): Promise<{ name: string; text: string }> {
    const link = { href: "", download: "", click: vi.fn() };
    vi.stubGlobal("document", { createElement: () => link });
    const made: Blob[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      made.push(blob as Blob);
      return "blob:made";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    act();
    expect(link.click).toHaveBeenCalledOnce();
    expect(made).toHaveLength(1);
    return { name: link.download, text: await (made[0] as Blob).text() };
  }

  it("says that it is a test game, in its name and in itself, if it is one", async () => {
    const trial = { ...game("Gasket Proper", 2), called: "Second Opinion", testing: true };
    const { name, text } = await saved(() => downloadSave(trial));
    expect(TEST_WORDS.fileMark).toBe("test-");
    expect(name).toBe(`sea-farer-${TEST_WORDS.fileMark}Gasket-Proper-Second-Opinion-day-3.json`);
    expect(JSON.parse(text).game).toMatchObject({ seed: "Gasket Proper", testing: true });
    // So nothing opens it as a real game, whatever the file is called by then.
    expect(() => parseSave(text)).toThrow(TEST_WORDS.isTest);
    expect(parseSave(text, true)).toMatchObject({ seed: "Gasket Proper", testing: true });
  });

  it("is as it is found when it can't be read, under the number of its place", async () => {
    playIn(3, game("Gasket Proper", 2));
    const [key = ""] = [...storage.kept].find(([, text]) => text.includes("Gasket Proper")) ?? [];
    const broken = storage.getItem(key)?.replace('"hull":', '"hulk":') as string;
    storage.setItem(key, broken);
    const { name, text } = await saved(() => downloadPlace(3));
    expect(name).toBe("sea-farer-place-3.json");
    expect(text).toBe(broken);
  });

  it("says neither if it isn't", async () => {
    const { name, text } = await saved(() =>
      downloadSave({ ...game("Gasket Proper", 2), called: "Second Opinion" }),
    );
    expect(name).toBe("sea-farer-Gasket-Proper-Second-Opinion-day-3.json");
    expect(name).not.toContain(TEST_WORDS.fileMark);
    expect(JSON.parse(text).game.testing).toBe(false);
    expect(parseSave(text).seed).toBe("Gasket Proper");
  });
});

describe("being told what another tab has done", () => {
  const TEST = "sea-farer:test:save";
  /** A window that keeps whoever listens for storage, and tells them of a change as a browser does. */
  function listened(): (key: string | null) => void {
    const all = new Set<(e: { key: string | null }) => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, hear: (e: { key: string | null }) => void) =>
        type === "storage" && all.add(hear),
      removeEventListener: (_: string, hear: (e: { key: string | null }) => void) =>
        all.delete(hear),
    });
    return (key) => {
      for (const hear of all) hear({ key });
    };
  }

  it("covers the test game along with every place, for whoever asks about all of them", () => {
    const change = listened();
    const tell = vi.fn();
    const stop = onMoved(tell);
    change(TEST);
    expect(tell).toHaveBeenCalledTimes(1);
    for (const key of [OLD, "sea-farer:save:2", "sea-farer:save:5"]) change(key);
    expect(tell).toHaveBeenCalledTimes(4);
    // Everything cleared at once has no key.
    change(null);
    expect(tell).toHaveBeenCalledTimes(5);
    // What isn't a game is nobody's business here: claims, settings, which was played last.
    for (const key of ["sea-farer:test:owner", OLD_OWNER, "sea-farer:settings", "sea-farer:last"])
      change(key);
    expect(tell).toHaveBeenCalledTimes(5);
    stop();
    change(TEST);
    expect(tell).toHaveBeenCalledTimes(5);
  });

  it("is about the one game, for whoever is playing it", () => {
    const change = listened();
    const [test, first] = [vi.fn(), vi.fn()];
    onMoved(test, TEST_PLACE);
    onMoved(first, 1);
    change(TEST);
    change(TEST);
    change(OLD);
    expect([test.mock.calls.length, first.mock.calls.length]).toEqual([2, 1]);
  });
});
