import { deepStrictEqual } from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { walkOn } from "../../src/bot/bot";
import { EVENT_IDS, EVENTS, type Happening } from "../../src/content/events";
import { GOOD_IDS } from "../../src/content/goods";
import { STABILITY } from "../../src/content/holdings";
import {
  LANDMARK_IDS,
  MARKS,
  type MarkId,
  type Outcome,
  TALE_LEAVES,
  TALES,
  type Tale,
  type TaleChoice,
} from "../../src/content/tales";
import { HULL, RIG, UNEASE } from "../../src/content/tuning";
import { capacity, cargoWeight } from "../../src/sim/cargo";
import { type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { next } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import type { TaleId } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { command } from "../helpers/captains";
import { goTo } from "../helpers/events";
import { fresh } from "../helpers/fresh";
import { anchorBy, ofType, run } from "../helpers/game";
import { emptyIslands, hold } from "../helpers/holdings";
import { luckyRng } from "../helpers/rng";
import { richGame } from "../helpers/saves";

/** Put this landmark on an island nobody has, with the ship at anchor beside it. */
function beside<T extends Game>(game: T, id: MarkId): T {
  const island = emptyIslands(game).at(-3);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
  Object.assign(game, { region: island.region, work: null });
  game.world.landmarks = [{ id, island: island.id, told: false }];
  return game;
}

const isLandmark = (id: TaleId): id is MarkId => id in MARKS;

/** The same with its card up, or that of something that happens, with whoever it is about aboard. */
function reading<T extends Game>(game: T, id: TaleId): T {
  if (isLandmark(id)) beside(game, id);
  else {
    const { at, when }: Happening = EVENTS[id];
    if (at[0] === "port" || at[0] === "island") goTo(game, at[0]);
    if (when?.captains && game.captains.length === 0) command(game);
    if (when?.role) game.people = [{ name: "Ada Pell", role: when.role, trait: "hums", owed: 0 }];
  }
  game.tale = { id };
  return game;
}

/** With luck so that a chance comes off, or doesn't. */
function withLuck(game: Game, chance: number, other: boolean): Game {
  game.rng = luckyRng((rng) => next(rng) < chance === other);
  return game;
}

/** Plenty of everything, in a ship with room for it. */
const rich = fresh((): Game => {
  const game = richGame();
  game.coin = 500;
  const all = Object.values(TALES).flatMap((t) => t.choices as readonly TaleChoice[]);
  for (const good of GOOD_IDS)
    game.ship.hold[good] = Math.max(...all.map((c) => c.costs?.goods?.[good] ?? 0));
  return game;
});

/** A skiff with one hand, no coin, nothing in the hold and hardly any boat left. */
const poor = fresh((): Game => {
  const game = newGame("poor");
  Object.assign(game, { coin: 0 });
  Object.assign(game.ship, { hands: 1, hull: 3, rig: 2 });
  for (const good of GOOD_IDS) game.ship.hold[good] = 0;
  return game;
});

const every = [...LANDMARK_IDS, ...EVENT_IDS].flatMap((id) =>
  (TALES[id] as Tale).choices.flatMap((choice, at) =>
    (choice.or ? [false, true] : [false]).map((other) => ({
      name: `${id}, ${choice.says}${other ? ", the other way" : ""}`,
      id,
      at,
      choice,
      other,
    })),
  ),
);

describe("a landmark's card", () => {
  const come = () => beside(newGame("cards"), "stairs");

  it("comes up once the ship is at anchor there, and stops the clock", () => {
    const game = come();
    game.ship.anchored = false;
    expect(ofType(run(game, 60), "tale")).toEqual([]);
    game.ship.anchored = true;
    expect(ofType(run(game, 60), "tale")).toEqual([{ type: "tale", id: "stairs" }]);
    expect(game.tale).toEqual({ id: "stairs" });
    const { tick } = game;
    run(game, 60);
    expect(game.tick).toBe(tick);
  });

  it("isn't for a ship at anchor somewhere else", () => {
    const game = come();
    const other = emptyIslands(game).at(-6);
    if (!other) throw new Error("no other island");
    anchorBy(game, other);
    expect(ofType(run(game, 60), "tale")).toEqual([]);
  });

  it("is answered once, and doesn't come back", () => {
    const game = come();
    run(game, 60);
    const events = obey(game, { type: "choose", choice: 0 });
    expect(ofType(events, "told")).toMatchObject([{ id: "stairs", choice: 0, other: false }]);
    expect(game.tale).toBeNull();
    expect(game.world.landmarks[0]?.told).toBe(true);
    expect(ofType(run(game, 120), "tale")).toEqual([]);
    expect(obey(game, { type: "choose", choice: 0 })).toEqual([
      { type: "refused", why: "not-now" },
    ]);
  });

  it("waits while there is a meeting, a fight, or a choice that isn't on it", () => {
    const game = come();
    game.meeting = { boat: 1, by: "you", toll: null, talked: false, demanded: false };
    game.boats = [];
    expect(ofType(step(game, []), "tale")).toEqual([]);
    game.meeting = null;
    run(game, 60);
    for (const choice of [-1, 3, 0.5, Number.NaN]) {
      expect(obey(game, { type: "choose", choice })).toEqual([{ type: "refused", why: "not-now" }]);
      expect(game.tale).toEqual({ id: "stairs" });
    }
  });

  it("is something the bots can get past", () => {
    const start = newGame("cards");
    for (const id of [...LANDMARK_IDS, ...EVENT_IDS]) {
      const game = reading(structuredClone(start), id);
      expect(ofType(obey(game, walkOn(id)), "told")).toHaveLength(1);
    }
  });
});

describe("every choice", () => {
  const sound = (game: Game) => deepStrictEqual(parseSave(writeSave(game)), game);

  it.each(every)("from a rich ship: $name", ({ id, at, choice, other }) => {
    const game = withLuck(reading(rich(), id), choice.or?.chance ?? 0, other);
    sound(game);
    const told = ofType(obey(game, { type: "choose", choice: at }), "told");
    expect(told).toMatchObject([{ id, choice: at, other }]);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(capacity(game));
    sound(game);
    run(game, 60);
    sound(game);
  });

  it.each(every)("from a poor ship: $name", ({ id, at, choice, other }) => {
    const game = withLuck(reading(poor(), id), choice.or?.chance ?? 0, other);
    const before = structuredClone(game);
    const [first] = obey(game, { type: "choose", choice: at });
    if (choice.costs) {
      expect(first).toMatchObject({ type: "refused" });
      deepStrictEqual(game, before);
      return;
    }
    expect(first).toMatchObject({ type: "told", other });
    expect(game.ship.hands).toBeGreaterThanOrEqual(1);
    expect(game.ship.hull).toBeGreaterThanOrEqual(3);
    expect(game.ship.rig).toBeGreaterThanOrEqual(2);
    expect(game.coin).toBeGreaterThanOrEqual(0);
    sound(game);
  });
});

describe("what a choice does", () => {
  /** Answer a card that gives just this, in a game set up like this. */
  function get(gives: Outcome, set: (game: Game) => void = () => {}, make = rich) {
    const game = reading(make(), "stairs");
    set(game);
    const before = structuredClone(game);
    const { choices } = TALES.stairs;
    const real = choices[0] as TaleChoice;
    const kept = real.gives;
    let events: GameEvent[];
    try {
      Object.assign(real, { gives });
      events = obey(game, { type: "choose", choice: 0 });
    } finally {
      Object.assign(real, { gives: kept });
    }
    const [told] = ofType(events, "told");
    if (!told) throw new Error("nothing came of it");
    return { game, before, events, came: told.came };
  }

  it("is paid for first, in goods from the stores and coin", () => {
    const game = reading(newGame("pays"), "bridge");
    game.coin = 29;
    expect(obey(game, { type: "choose", choice: 0 })).toEqual([
      { type: "refused", why: "no-coin" },
    ]);
    game.ship.hold.planks = 7;
    expect(obey(game, { type: "choose", choice: 1 })).toEqual([{ type: "refused", why: "short" }]);
    game.ship.hold.planks = 8;
    obey(game, { type: "choose", choice: 1 });
    expect([game.ship.hold.planks, game.coin, game.ship.hold.glow]).toEqual([0, 29, 9]);
  });

  it("uses the game's own luck only where there is a chance", () => {
    const game = reading(newGame("luck"), "stairs");
    const { s } = game.rng;
    obey(game, { type: "choose", choice: 0 });
    expect(game.rng.s).toBe(s);
    const risky = reading(newGame("luck"), "stairs");
    obey(risky, { type: "choose", choice: 1 });
    expect(risky.rng.s).not.toBe(s);
  });

  it("leaves behind what there is no room for, and says so", () => {
    const { game, came } = get({ goods: { glow: 5, metal: 9 } }, (g) => {
      for (const good of GOOD_IDS) g.ship.hold[good] = 0;
      g.ship.hold.provisions = capacity(g) + 18 - 6;
    });
    expect(came.goods.metal ?? 0).toBeLessThan(9);
    for (const good of ["glow", "metal"] as const)
      expect((came.goods[good] ?? 0) + (came.left[good] ?? 0)).toBe(good === "glow" ? 5 : 9);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(capacity(game));
  });

  it("never takes more than there is", () => {
    const { game, came } = get(
      { goods: { ore: -5 }, coin: -90, hands: -9, hull: -90, rig: -90 },
      (g) => {
        g.ship.hold.ore = 2;
        g.coin = 40;
      },
    );
    expect([game.ship.hold.ore, game.coin]).toEqual([0, 0]);
    // Two of the nine aboard have names.
    expect(game.ship.hands).toBe(2);
    expect([game.ship.hull, game.ship.rig]).toEqual([TALE_LEAVES.hull, TALE_LEAVES.rig]);
    expect(came).toMatchObject({ goods: { ore: -2 }, coin: -40, hands: -7 });
  });

  it("takes what the hands it takes knew with them, and brings nobody who knows anything", () => {
    const seasoned = (g: Game) => {
      Object.assign(g.ship, { hands: 8, xp: 400 });
    };
    // Half of a quarter of them.
    expect(get({ hands: -2 }, seasoned).game.ship.xp).toBe(350);
    expect(get({ hands: 1 }, seasoned).game.ship.xp).toBe(400);
  });

  it("doesn't mend a wreck by damaging it", () => {
    const { game, came } = get({ hull: -20, rig: -20, hands: -1 }, () => {}, poor);
    expect(game.ship).toMatchObject({ hull: 3, rig: 2, hands: 1 });
    expect(came).toMatchObject({ hull: 0, rig: 0, hands: 0 });
  });

  it("stops at a sound ship, and at the last berth", () => {
    const { game, came } = get({ hull: 90, rig: 90, hands: 50 });
    expect([game.ship.hull, game.ship.rig]).toEqual([HULL.max, RIG.max]);
    expect(came.hands + came.unberthed).toBe(50);
    expect(came.unberthed).toBeGreaterThan(0);
  });

  it("changes what powers think, one by one or all of them, but not the fallen", () => {
    const view = (g: Game, id: string) => g.powers.find((p) => p.id === id)?.view ?? Number.NaN;
    const introduced = (game: Game) => {
      for (const power of game.powers) power.terms.kind = "neutral";
    };
    const one = get({ view: { bureau: -3 } }, introduced);
    expect(view(one.game, "bureau")).toBe(view(one.before, "bureau") - 3);
    expect(view(one.game, "salvage")).toBe(view(one.before, "salvage"));
    const all = get({ view: { all: 2 } }, introduced);
    for (const { id } of all.game.powers) expect(view(all.game, id)).toBe(view(all.before, id) + 2);
    const gone = get({ view: { bureau: 3 } }, (g) => {
      introduced(g);
      g.domains = g.domains.filter((d) => d.by !== "bureau");
    });
    expect(gone.came.view).toEqual({});
    expect(view(gone.game, "bureau")).toBe(view(gone.before, "bureau"));
  });

  it("goes round the captains, if there are any", () => {
    const { game, before, came } = get({ loyalty: 10 });
    expect(game.captains.map((c) => c.loyalty)).toEqual(before.captains.map((c) => c.loyalty + 10));
    expect(came.loyalty).toBe(10);
    expect(get({ loyalty: 10 }, () => {}, poor).came.loyalty).toBe(0);
    // Nobody leaves over a card, which they would at nothing.
    expect(TALE_LEAVES.loyalty).toBeGreaterThan(0);
    expect(get({ loyalty: -500 }).game.captains.map((c) => c.loyalty)).toEqual(
      before.captains.map(() => TALE_LEAVES.loyalty),
    );
  });

  it("saddles the player with a trade, but not twice, nor with more than anybody could bear", () => {
    const fresh = get({ trade: "extra" }, (g) => {
      g.trades = [];
    });
    expect(fresh.game.trades.map((t) => t.id)).toEqual(["extra"]);
    expect(ofType(fresh.events, "trade")).toHaveLength(1);
    const twice = get({ trade: "extra" }, (g) => {
      g.trades = structuredClone(fresh.game.trades);
    });
    expect([twice.came.trade, twice.game.trades.length]).toEqual([null, 1]);
    const full = get({ trade: "extra" });
    expect(full.before.trades).toHaveLength(UNEASE.most);
    expect([full.came.trade, full.game.trades]).toEqual([null, full.before.trades]);
  });

  it("finds machinery, until there is none left to find", () => {
    const found = get({ gadget: true });
    expect(found.came.gadget).toEqual(expect.any(String));
    expect([...found.game.locker, ...found.game.ship.gear]).toContain(found.came.gadget);
    let { game } = found;
    for (let i = 0; i < 20; i++) {
      const again = structuredClone(game);
      const more = get(
        { gadget: true },
        () => {},
        () => again,
      );
      if (more.came.gadget === null) return expect(more.events.length).toBe(1);
      game = more.game;
    }
    throw new Error("there is no end to it");
  });

  it("puts the region it is in on the chart, and nothing beyond", () => {
    const { game, before, came } = get({ charts: true });
    const seen = (g: Game) => g.world.islands.filter((i) => i.seen).length;
    expect(came.charts).toBe(seen(game) - seen(before));
    expect(came.charts).toBeGreaterThan(0);
    const { region } = islandById(game.world, game.world.landmarks[0]?.island ?? -1);
    for (const i of game.world.islands)
      expect(i.seen).toBe(i.region === region || before.world.islands[i.id]?.seen);
    // All but an island that is only there for the day.
    const passing = game.beasts.map((b) => b.site);
    expect(passing.some((site) => site !== null)).toBe(true);
    for (const s of game.world.sites)
      if (s.region === region) expect(s.known).toBe(!passing.includes(s.id));
  });
});

// What a power thinks stays on its scale however often it is told.
it("keeps every view within bounds", () => {
  const game = reading(rich(), "overdue");
  for (const p of game.powers) p.view = 99;
  obey(game, { type: "choose", choice: 0 });
  for (const p of game.powers) expect(p.view).toBeLessThanOrEqual(100);
});

describe("where the ship is", () => {
  /** Answer something that gives this, in a game set up like this. */
  function get(
    place: "port" | "island" | "sea",
    gives: Outcome,
    set: (g: Game) => void = () => {},
  ) {
    const game = goTo(newGame("places"), place);
    set(game);
    game.tale = { id: "bottle" };
    const real = TALES.bottle.choices[1] as TaleChoice;
    const kept = real.gives;
    try {
      Object.assign(real, { gives });
      const [told] = ofType(obey(game, { type: "choose", choice: 1 }), "told");
      return { game, came: told?.came };
    } finally {
      Object.assign(real, { gives: kept });
    }
  }
  const [port, island] = ["port", "island"] as const;

  it("is a port that thinks better or worse of the player", () => {
    const { game, came } = get(port, { goodwill: 7 });
    expect(came?.goodwill).toBe(7);
    expect(game.world.ports.filter((p) => p.goodwill === 17)).toHaveLength(1);
    expect(game.world.ports.filter((p) => p.goodwill !== 10)).toHaveLength(1);
    expect(get(port, { goodwill: -3 }).came?.goodwill).toBe(-3);
    expect(get("sea", { goodwill: 7 }).came?.goodwill).toBe(0);
  });

  it("is an island that is steadier or less so, but no card starts a revolt", () => {
    const at = (stability: number) => (g: Game) => {
      for (const h of g.holdings) h.stability = stability;
      hold(g, emptyIslands(g).at(-1)?.id ?? -1, { stability });
    };
    const { game, came } = get(island, { stability: 9 }, at(50));
    expect(came?.stability).toBe(9);
    expect(game.holdings.map((h) => h.stability)).toEqual([59, 50]);
    expect(get(island, { stability: 9 }, at(96)).came?.stability).toBe(STABILITY.max - 96);
    expect(get(island, { stability: -9 }, at(45)).game.holdings[0]?.stability).toBe(
      TALE_LEAVES.stability,
    );
    expect(get(island, { stability: -9 }, at(12)).came?.stability).toBe(0);
    expect(TALE_LEAVES.stability).toBeGreaterThan(STABILITY.falls.raids);
  });
});

describe("events", () => {
  it("are answered like anything else, and it is written down when", () => {
    const game = richGame();
    game.tale = { id: "bottle" };
    expect(parseSave(writeSave(game))).toEqual(game);
    const salvage = game.ship.hold.salvage;
    const [told] = ofType(obey(game, { type: "choose", choice: 1 }), "told");
    expect(told).toMatchObject({ id: "bottle", came: { goods: { salvage: 1 } } });
    expect(game.ship.hold.salvage).toBe(salvage + 1);
    expect([game.tale, game.told.bottle]).toEqual([null, { at: game.tick }]);
    // It is about nowhere in particular.
    expect(game.world.landmarks.some((l) => l.told)).toBe(false);
  });

  it("has a lesson learnt once, even while a card is up", () => {
    const game = newGame("green");
    game.tale = { id: "bottle" };
    for (let i = 0; i < 2; i++) expect(obey(game, { type: "learn", lesson: "sail" })).toEqual([]);
    expect(game.taught).toEqual(["sail"]);
  });
});
