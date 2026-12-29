import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALL_PLACES,
  copyPlace,
  emptyPlace,
  firstEmpty,
  isFull,
  Keeper,
  lastPlayed,
  lookAt,
  openPlace,
} from "../../src/app/storage";
import { PLANET } from "../../src/content/planet";
import { embark, type Game, newGame } from "../../src/sim/game";
import { parseSave, SAVE_VERSION, SaveError, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { control } from "../helpers/hub";
import { FakeStorage } from "../helpers/storage";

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

describe("the game from when there was only one", () => {
  it("is in the first place, without a byte of storage having been touched", () => {
    const text = readFileSync("test/fixtures/save-v8.json", "utf8");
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
