import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUNS } from "../../src/content/battle";
import { BOAT_ART } from "../../src/content/boat-art";
import { DRIVE_IDS, type DriveId } from "../../src/content/drives";
import type { Gear } from "../../src/content/goods";
import { HULL_IDS, type HullId } from "../../src/content/hulls";
import { drawShip } from "../../src/render/boats";
import { wearOf } from "../../src/render/engines";
import { HULL_ART } from "../../src/render/hulls";
import { INK, RED, setLook, USUAL_LOOK } from "../../src/render/ink";
import { drawVessel } from "../../src/render/paint";
import { trimOf } from "../../src/render/rigging";
import { boundsOf, box, disc, halfAt, line } from "../../src/render/strokes";
import { hurtOf, loadOf, marksOf, toneOf, type Vessel } from "../../src/render/vessels";
import { windAt } from "../../src/sim/fields";
import { newGame, secondsOf } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";

/** Close enough in for everything. */
const NEAR = 5;
const FAR = BOAT_ART.from.hurt / 2;
const TRIM = trimOf(0, 1, 40, 0);

const sound = (kind: HullId, some: Partial<Vessel> = {}): Vessel => ({
  kind,
  livery: "player",
  hull: 100,
  rig: 100,
  sail: 2,
  gear: [],
  laden: 0,
  ...some,
});
const stillOf = (vessel: Vessel, perUnit = NEAR) => marksOf(vessel, TRIM, 0, perUnit).still.flat();
const movingOf = (vessel: Vessel, time = 0, windTo = 1) =>
  marksOf(vessel, trimOf(0, windTo, 40, time), time, NEAR).moving;

describe("a hull from above", () => {
  it("has a deck of its own in each class", () => {
    const decks = HULL_IDS.map((kind) => JSON.stringify(HULL_ART[kind].deck));
    expect(new Set(decks).size).toBe(HULL_IDS.length);
  });

  it("shows a hull that falls apart a hole or a patch at a time", () => {
    expect([100, 80, 60, 40, 20, 5].map(hurtOf)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const kind of HULL_IDS) {
      const { length } = HULL_ART[kind].wounds;
      expect(length).toBe(BOAT_ART.hurt.length);
      const marks = [100, 80, 60, 40, 20, 5].map((hull) => stillOf(sound(kind, { hull })).length);
      expect(marks).toEqual([...new Set(marks)].sort((a, b) => a - b));
    }
  });

  it("piles up more on deck the fuller the hold is, and nothing for an empty one", () => {
    expect([0, 0.01, 0.5, 1, 1.3].map(loadOf)).toEqual([0, 1, 2, 4, 4]);
    for (const drive of DRIVE_IDS)
      for (const kind of HULL_IDS) {
        const marks = [0, 0.2, 1].map((laden) => stillOf(sound(kind, { laden, drive })).length);
        const [none, some, most] = marks as [number, number, number];
        expect(none, `${kind} ${drive}`).toBeLessThan(some);
        expect(some, `${kind} ${drive}`).toBeLessThan(most);
      }
  });

  it("runs out as many guns on each side as it has", () => {
    const barrels = (gear: Gear[]) =>
      stillOf(sound("frigate", { gear }))
        .filter((m) => m.stroke === "ink" && m.wide)
        .map((m) => m.d.split("M").length - 1);
    const bare = barrels([]);
    expect(barrels(["guns"])).toEqual([...bare, 2 * GUNS.side]);
    expect(barrels(["guns", "guns", "guns"])).toEqual([...bare, 6 * GUNS.side]);
    expect(barrels(["guns", "chaser"])).toEqual([...bare, 2 * GUNS.side, 1]);
  });

  it.each(["muskets", "grapnels", "chaser", "guns"] as const)("shows %s at the rail", (id) => {
    for (const kind of HULL_IDS)
      expect(stillOf(sound(kind, { gear: [id] })).length).toBeGreaterThan(
        stillOf(sound(kind)).length,
      );
  });

  it("is an outline, a deck and a sail from far off, whatever has happened to it", () => {
    for (const kind of HULL_IDS) {
      const spent = sound(kind, { hull: 10, laden: 1, gear: ["guns", "muskets"] });
      expect(stillOf(spent, FAR)).toEqual(stillOf(sound(kind), FAR));
      expect(stillOf(spent, FAR).length).toBeLessThanOrEqual(5);
      expect(marksOf(spent, TRIM, 0, FAR).moving.length).toBeGreaterThan(0);
    }
  });

  it("is the player's or a pirate's in red, and anybody else's in ink", () => {
    expect(["player", "honest", "pirate"].map((by) => toneOf("hull", by as "player"))).toEqual([
      RED,
      INK,
      RED,
    ]);
    expect(toneOf("cloth", "pirate")).not.toBe(toneOf("cloth", "player"));
    const flags = (some: Partial<Vessel>) =>
      movingOf(sound("skiff", some)).length - movingOf(sound("skiff")).length;
    expect(flags({ livery: "pirate" })).toBe(1);
    expect(flags({ livery: "pirate", struck: true })).toBe(0);
  });
});

describe("a boat on the battle map", () => {
  it("still shows its holes and its guns, however little room there is for its deck", () => {
    for (const kind of HULL_IDS) {
      const marks = (some: Partial<Vessel> = {}) =>
        stillOf(sound(kind, some), BOAT_ART.battle).length;
      expect(marks({ hull: 30 })).toBeGreaterThan(marks());
      expect(marks({ gear: ["guns"] })).toBeGreaterThan(marks());
    }
    const deck = stillOf(sound("leviathan"), BOAT_ART.battle).length;
    expect(deck).toBeLessThan(stillOf(sound("leviathan")).length);
  });
});

describe("what drives a boat", () => {
  it("is sail unless it is told otherwise", () => {
    expect(marksOf(sound("brig"), TRIM, 0, NEAR)).toEqual(
      marksOf(sound("brig", { drive: "sail" }), TRIM, 0, NEAR),
    );
  });

  it("looks different for each, near and far, and only one of them has cloth", () => {
    for (const kind of HULL_IDS)
      for (const perUnit of [NEAR, FAR]) {
        const looks = DRIVE_IDS.map((drive) =>
          JSON.stringify(marksOf(sound(kind, { drive }), TRIM, 0, perUnit)),
        );
        expect(new Set(looks).size).toBe(DRIVE_IDS.length);
        expect(looks.map((l) => l.includes('"cloth"'))).toEqual(DRIVE_IDS.map((d) => d === "sail"));
      }
  });

  it("smokes downwind if it burns anything, and moves with the time", () => {
    const smoke = (drive: DriveId, time = 0, windTo = 1) =>
      movingOf(sound("cutter", { drive }), time, windTo);
    expect(DRIVE_IDS.filter((d) => d !== "sail" && smoke(d).length > 0)).toEqual([
      "steam",
      "diesel",
    ]);
    for (const drive of ["steam", "diesel"] as const) {
      expect(smoke(drive, 1)).not.toEqual(smoke(drive, 0));
      const [, up] = boundsOf(smoke(drive, 1, -Math.PI / 2));
      const [, , , down] = boundsOf(smoke(drive, 1, Math.PI / 2));
      expect(up).toBeLessThan(-8);
      expect(down).toBeGreaterThan(8);
    }
  });

  it("doesn't smoke with nothing left to burn, at sea or in a fight", () => {
    const moving = (spent: boolean) => movingOf(sound("cutter", { drive: "steam", spent }), 0, 1);
    expect([moving(false).length > 0, moving(true)]).toEqual([true, []]);
  });

  it("cracks its panels as the rig falls, as it has no cloth to tear", () => {
    const panels = (rig: number) =>
      JSON.stringify(stillOf(sound("sloop", { drive: "solar", rig })));
    expect(panels(30)).not.toBe(panels(100));
  });

  it.each(["steam", "diesel", "nuclear"] as const)(
    "breaks up a hit at a time as the rig falls: %s",
    (drive) => {
      expect([1, 0.74, 0.49, 0.24, 0].map(wearOf)).toEqual([0, 1, 2, 3, 3]);
      for (const kind of HULL_IDS)
        for (const perUnit of [NEAR, BOAT_ART.battle]) {
          const at = [100, 70, 45, 10].map((rig) => stillOf(sound(kind, { drive, rig }), perUnit));
          const marks = at.map((m) => m.length);
          expect(marks, kind).toEqual([...new Set(marks)].sort((a, b) => a - b));
          // The picture that is kept of it goes by its key.
          const keys = [100, 70, 45, 10, 5].map(
            (rig) => marksOf(sound(kind, { drive, rig }), TRIM, 0, perUnit).key,
          );
          expect(new Set(keys).size).toBe(4);
        }
    },
  );

  it("has nothing drawn on it that a sound one hasn't, until it is hurt", () => {
    for (const drive of ["steam", "diesel", "nuclear"] as const)
      expect(stillOf(sound("brig", { drive, rig: 80 }))).toEqual(stillOf(sound("brig", { drive })));
  });
});

describe("drawing a boat", () => {
  beforeEach(() => vi.stubGlobal("Path2D", FakePath));
  afterEach(() => {
    vi.unstubAllGlobals();
    setLook(USUAL_LOOK);
  });

  it("stands still with motion off, smoke and all", () => {
    const game = newGame("smoke");
    const { wind } = game.world;
    /** Everything drawn at a tick, with the wind held where it is. */
    const at = (tick: number) => {
      game.tick = tick;
      wind.heading += 1 - windAt(wind, game.ship, secondsOf(game)).to;
      const { ctx, log } = fakeCanvas();
      drawShip(ctx, { ...game.ship, sail: 2 }, game, 1, "steam");
      return log;
    };
    const start = at(0);
    expect(at(100)).not.toEqual(start);
    setLook({ still: true });
    const still = at(0);
    expect(at(100)).toEqual(still);
    expect(at(1000)).toEqual(still);
  });

  it("lets the player's fire go out, and nobody else's", () => {
    const game = newGame("smoke", "steam");
    const drawn = () => {
      const { ctx, log } = fakeCanvas();
      drawShip(ctx, { ...game.ship, sail: 2 }, game, 1, "steam");
      return log.length;
    };
    const lit = drawn();
    Object.assign(game.ship, { fire: 0, hold: { ...game.ship.hold, coal: 0, timber: 0 } });
    expect(drawn()).toBeLessThan(lit);
  });

  it("keeps a picture of a hull that is the same twice, until something happens to it", () => {
    const made = vi.fn();
    class FakeOffscreen {
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
        made(width, height);
      }
      getContext = () => fakeCanvas().ctx;
    }
    vi.stubGlobal("OffscreenCanvas", FakeOffscreen);
    const { ctx, log } = fakeCanvas();
    let scale = 2;
    const canvas = new Proxy(ctx, {
      get: (to, name) =>
        name === "getTransform" ? () => ({ a: scale, b: 0 }) : Reflect.get(to, name),
    });
    /** Whether the hull was drawn, or a picture of it. */
    const draw = (some: Partial<Vessel> = {}) => {
      log.length = 0;
      drawVessel(canvas, sound("brig", some), TRIM, 0, 2);
      const drawn = log.includes(`fill(${HULL_ART.brig.path})`);
      const picture = log.some((l) => l.startsWith("drawImage("));
      expect(picture).toBe(!drawn);
      return picture;
    };
    expect([draw(), draw(), draw()]).toEqual([false, true, true]);
    expect(made).toHaveBeenCalledTimes(1);
    expect([draw({ hull: 50 }), draw({ hull: 50 }), draw()]).toEqual([false, true, true]);
    // Another palette has another red.
    setLook({ palette: "clear" });
    expect(draw()).toBe(false);
    expect(made).toHaveBeenCalledTimes(2);
    setLook(USUAL_LOOK);
    // Honest boats are in ink, and pirates in red as the player is.
    expect([draw(), draw({ livery: "honest" }), draw({ livery: "honest" })]).toEqual([
      true,
      false,
      true,
    ]);
    expect(made).toHaveBeenCalledTimes(3);
    // On a sharper screen the same boat is as large and has more pixels, so its picture is made again.
    scale = 4;
    expect([draw(), draw()]).toEqual([true, true]);
    expect(made).toHaveBeenCalledTimes(4);
    const [first, , , last] = made.mock.calls as [number, number][];
    expect(last?.[0]).toBeGreaterThan(first?.[0] ?? 0);
  });
});

describe("strokes", () => {
  it("know how far they reach, arcs and thick lines too", () => {
    expect(boundsOf([{ d: box(1, 2, 4, 6) }])).toEqual([-1, -1, 3, 5]);
    expect(boundsOf([{ d: disc(0, 0, 3) }])).toEqual([-6, -3, 6, 3]);
    expect(boundsOf([{ d: line([0, 0], [5, 0]), wide: 2 }])).toEqual([-1, -1, 6, 1]);
  });

  it("give a hull no width past its ends, and its stations' in between", () => {
    const of = [
      [-10, 3],
      [0, 5],
      [10, 0],
    ] as const;
    expect([-11, -10, 0, 10, 11].map((x) => halfAt(of, x))).toEqual([0, 3, 5, 0, 0]);
    expect(halfAt(of, -5)).toBeGreaterThan(3);
  });
});
