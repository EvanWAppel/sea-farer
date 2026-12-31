import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DISC } from "../../src/content/tuning";
import { UNDER } from "../../src/content/weather-art";
import { viewFor } from "../../src/render/camera";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { type Coast, drawWeather, frontsIn } from "../../src/render/weather";
import { type Game, secondsOf } from "../../src/sim/game";
import { aheadOf, nowAt, type Weather } from "../../src/sim/sky";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { gameAt } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const USUAL = 0.62;
/** The two views there are: the sea round the ship, and the whole disc. */
const VIEWS = [
  ["local", 0],
  ["world", 1],
] as const;

const cameraFor = (game: Game, open = 0, zoom = USUAL) => viewFor(game.ship, zoom, open, 1280, 800);

/** What is drawn of the weather, in order, at this moment for whatever moves for show. */
function drawing(game: Game, open = 0, time = secondsOf(game), coasts: Coast[] = []): string[] {
  const { ctx, log } = fakeCanvas();
  const camera = cameraFor(game, open);
  drawWeather(ctx, { camera, game, dpr: 1 }, coasts, time, 1 / camera.zoom);
  return log;
}

const under = (some: Partial<Weather> = {}): Game => {
  const game = gameAt({ x: 4000, y: 0 });
  addWeather(game, some);
  return game;
};

const strokes = (log: string[]) => log.filter((l) => l.startsWith("stroke("));
/** Rain is all there is close in that is nothing but separate straight lines. How many of those there are. */
const isRain = (stroke: string) => /^stroke\((M[-.\d ]+L[-.\d ]+)+\)$/.test(stroke);
const drops = (log: string[]) =>
  strokes(log)
    .filter(isRain)
    .reduce((n, stroke) => n + stroke.split("M").length - 1, 0);
/** The shapes that a drawing is made of. */
const shapes = (log: string[]) => new Set(strokes(log));

describe("the weather on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());
  beforeEach(() => setLook(USUAL_LOOK));

  it("draws nothing under a clear sky, or of a storm that is out of view", () => {
    expect(drawing(gameAt({ x: 4000, y: 0 }))).toEqual([]);
    expect(drawing(under({ x: 9000, reach: 1500 }))).toEqual([]);
    // All of them are in view from far enough away.
    expect(drawing(under({ x: 9000, reach: 1500 }), 1)).not.toEqual([]);
  });

  it("draws no more of a storm than is on the screen", () => {
    const all = drawing(under({ reach: 2000, strength: 3 }));
    const wider = drawing(under({ reach: 4000, strength: 3 }));
    expect(drops(all)).toBeGreaterThan(300);
    expect(drops(wider)).toBeLessThan(drops(all) * 1.1);
    // Its bank is a long way off, where this one's is on the screen.
    expect(wider.length).toBeLessThan(drawing(under({ reach: 900, strength: 3 })).length);
  });

  it("draws it where it is this very tick, and not where it was last moved to", () => {
    const game = under({ x: 4300 });
    const [storm] = game.sky.systems as [Weather];
    const moves = [1, 2, 3].map((tick) => {
      game.tick = tick;
      const [front] = frontsIn(game, cameraFor(game));
      expect(front).toMatchObject(nowAt(game, storm));
      return front?.y;
    });
    expect(new Set(moves).size).toBe(3);
  });

  it("puts the worst on top, and cloud under all of it", () => {
    const game = under({ strength: 3 });
    addWeather(game, { kind: "cloud", strength: 1 });
    addWeather(game, { strength: 1 });
    expect(frontsIn(game, cameraFor(game)).map((f) => f.strength)).toEqual([0, 1, 3]);
  });

  it.each([
    ["smaller than the screen", 500],
    ["larger than the screen", 700],
  ])("has the bank all the way round it from the first frame, for one %s", (_, reach) => {
    const places = drawing(under({ reach })).flatMap((l) => {
      const at = l.startsWith("setTransform(") ? l.slice(13, -1).split(",").map(Number) : [];
      // Rain is as large at any zoom, and the clouds aren't.
      return at[0] === USUAL ? [{ x: (at[4] ?? 0) - 640, y: (at[5] ?? 0) - 400 }] : [];
    });
    const bank = places.filter(({ x, y }) => Math.hypot(x, y) > 1);
    expect(bank.length).toBeGreaterThan(12);
    for (const { x, y } of bank) {
      expect(Math.hypot(x, y)).toBeGreaterThan(reach * USUAL * 0.7);
      expect(Math.hypot(x, y)).toBeLessThan(reach * USUAL);
    }
  });

  it("leaves out one that has yet to gather", () => {
    const game = under();
    game.tick = 5000;
    Object.assign(game.sky.systems[0] as Weather, { since: 5000, until: 50_000 });
    expect(drawing(game)).toEqual([]);
  });

  it.each(VIEWS)("tells the strengths apart by shape alone (%s)", (_, open) => {
    const [cloud, ...storms] = [
      under({ kind: "cloud", strength: 1 }),
      ...[1, 2, 3].map((strength) => under({ strength })),
    ].map((game) => shapes(drawing(game, open)));
    for (const [i, one] of storms.entries())
      for (const other of [cloud, ...storms.filter((_, k) => k !== i)])
        expect([...one].some((shape) => !other?.has(shape))).toBe(true);
  });

  it("has more rain in a stronger storm, and none in cloud", () => {
    const [none, ...rain] = [
      under({ kind: "cloud", strength: 1 }),
      ...[1, 2, 3].map((strength) => under({ strength })),
    ].map((game) => drops(drawing(game))) as [number, number, number, number];
    expect(none).toBe(0);
    expect(rain[0]).toBeGreaterThan(30);
    expect(rain[1]).toBeGreaterThan(rain[0] * 1.3);
    expect(rain[2]).toBeGreaterThan(rain[1] * 1.2);
  });

  it.each(VIEWS)("points an arrow the way it is going (%s)", (_, open) => {
    const game = under();
    const { to } = aheadOf(game, game.sky.systems[0] as Weather);
    const turns = drawing(game, open).flatMap((l) =>
      l.startsWith("rotate(") ? [Number(l.slice(7, -1))] : [],
    );
    expect(turns.length).toBeGreaterThan(0);
    // As near as anybody can see.
    for (const turn of turns) expect(Math.abs(turn - to)).toBeLessThan((2 * Math.PI) / 180);
  });

  it("has the arrow of one on the whole chart in front of it, past its edge", () => {
    const log = drawing(under({ reach: 1000 }), 1);
    const turned = log.findIndex((l) => l.startsWith("rotate("));
    const [ahead, aside] = (log[turned + 1]?.slice("translate(".length, -1) ?? "").split(",");
    expect(Number(ahead)).toBeGreaterThan(1000);
    expect(Number(aside)).toBe(0);
  });

  it("moves by the game's own time, and not at all for show with motion off", () => {
    const game = under({ strength: 3 });
    expect(drawing(game, 0, 10)).toEqual(drawing(game, 0, 10));
    expect(drawing(game, 0, 10)).not.toEqual(drawing(game, 0, 10.5));
    setLook({ still: true });
    expect(drawing(game, 0, 10)).toEqual(drawing(game, 0, 10.5));
    // It is all still there.
    expect(drops(drawing(game))).toBeGreaterThan(100);
  });

  it("rains and flashes no faster at a faster speed", () => {
    const game = under({ strength: 3 });
    const { ctx, log } = fakeCanvas();
    const camera = cameraFor(game);
    drawWeather(ctx, { camera, game, dpr: 1, speed: 16 }, [], 160, 1 / camera.zoom);
    expect(log).toEqual(drawing(game, 0, 10));
  });

  it("only moves as fast on the whole chart as the weather does", () => {
    const game = under({ strength: 3 });
    expect(drawing(game, 1, 10)).toEqual(drawing(game, 1, 10.5));
  });

  it("has lightning in the worst only, now and then, and never over the whole screen", () => {
    const lit = (strength: number) => {
      const game = under({ strength, reach: 600 });
      const fills = (time: number) =>
        drawing(game, 0, time).filter((l) => l.startsWith("fill(")).length;
      const usual = fills(0);
      let count = 0;
      for (let t = 0; t < 28; t += 0.25) {
        const log = drawing(game, 0, t);
        const isLit = strokes(log).some((l) => l.includes("M0.02 -0.5"));
        count += Number(isLit);
        // Nothing is filled that isn't filled the rest of the time.
        if (isLit) expect(fills(t)).toBe(usual);
      }
      return count / 112;
    };
    expect(lit(2)).toBe(0);
    const share = lit(3);
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan((UNDER.bolts.lasts / UNDER.bolts.every) * 1.5);
  });

  it.each(VIEWS)(
    "has every line heavier with stronger patterns, and leaves out none (%s)",
    (_, open) => {
      const game = under({ strength: 2 });
      const usual = drawing(game, open);
      setLook({ strong: true });
      const strong = drawing(game, open);
      const pens = (log: string[]) =>
        log.flatMap((l) => (l.startsWith("lineWidth=") ? [Number(l.slice(10))] : []));
      expect(strokes(strong)).toEqual(strokes(usual));
      const heavier = pens(strong).map((wide, i) => wide > (pens(usual)[i] as number));
      expect(heavier.length).toBeGreaterThan(2);
      expect(heavier.every(Boolean)).toBe(true);
    },
  );

  it("draws a coast again over the bank of a storm, so that nobody runs aground for a cloud", () => {
    const shows = (game: Game, open: number, off: number) => {
      const island = { x: 4000 + off, y: 0, reach: 100 };
      const coasts = [{ island, coast: new Path2D("a coast") }];
      return drawing(game, open, 0, coasts).includes("stroke(a coast)");
    };
    const storm = { reach: 900 };
    expect(shows(under(storm), 0, 800)).toBe(true);
    // Nothing is in its way in the middle, or on the whole chart, or under a cloud with gaps in it.
    expect(shows(under(storm), 0, 200)).toBe(false);
    expect(shows(under(storm), 1, 800)).toBe(false);
    expect(shows(under({ ...storm, kind: "cloud", strength: 1 }), 0, 800)).toBe(false);
  });

  it("stops at the edge of the disc, and only then takes the time to", () => {
    const clips = (x: number) => {
      const game = gameAt({ x, y: 0 });
      addWeather(game);
      return drawing(game).includes("clip()");
    };
    expect(clips(4000)).toBe(false);
    expect(clips(DISC.radius - 600)).toBe(true);
  });

  describe("kept as pictures", () => {
    let made = 0;
    /** What each of them has had done to it, in turn. */
    let done: string[][] = [];
    beforeEach(() => {
      made = 0;
      done = [];
      class Picture {
        constructor() {
          made++;
        }
        getContext() {
          const { ctx, log } = fakeCanvas();
          done.push(log);
          return ctx;
        }
      }
      vi.stubGlobal("OffscreenCanvas", Picture);
    });

    /** Draw so many frames on one canvas, each a tick on, and say how many pictures each made. */
    function frames(game: Game, zooms: number[]): number[] {
      const { ctx } = fakeCanvas();
      return zooms.map((zoom) => {
        const before = made;
        const camera = cameraFor(game, 0, zoom);
        drawWeather(ctx, { camera, game, dpr: 1 }, [], secondsOf(game), 1 / zoom);
        game.tick++;
        return made - before;
      });
    }

    it("makes them once what is drawn has come twice, and then hardly ever", () => {
      const [first, second, ...rest] = frames(under({ strength: 3 }), Array(40).fill(USUAL));
      expect(first).toBe(0);
      expect(second).toBeGreaterThan(5);
      expect(rest.slice(10).every((n) => n === 0)).toBe(true);
    });

    it("makes none while the zoom changes, but stretches them, and new ones once it has stopped", () => {
      const steady = Array(10).fill(0.3);
      const zooming = Array.from({ length: 10 }, (_, i) => 0.3 + (i + 1) / 100);
      const each = frames(under({ strength: 2 }), [...steady, ...zooming, 0.4, 0.4]);
      expect(each.slice(5, 20)).toEqual(Array(15).fill(0));
      expect(each[20]).toBeGreaterThan(0);
      expect(each[21]).toBe(0);
    });

    /** Everything painted in so many frames of one moment, on the canvas or in a picture. */
    function still(game: Game, open: number) {
      const { ctx, log } = fakeCanvas();
      const camera = cameraFor(game, open);
      const at = (time: number, speed = 1) =>
        drawWeather(ctx, { camera, game, dpr: 1, speed }, [], time, 1 / camera.zoom);
      const painted = (frames: number): string[] => {
        log.length = done.length = 0;
        for (let i = 0; i < frames; i++) at(500);
        return strokes([log, ...done].flat());
      };
      return { log, at, painted };
    }

    it.each([
      ["on the whole chart", 1, 1000],
      ["smaller than the screen", 0, 500],
      ["larger than the screen", 0, 900],
    ])("makes them again when it is any other storm to look at: %s", (_, open, reach) => {
      const game = under({ strength: 2, reach });
      const [storm] = game.sky.systems as [Weather];
      const { painted } = still(game, open);
      const whole = painted(10);
      expect(whole.length).toBeGreaterThan(0);
      expect(painted(10)).toEqual([]);
      for (const change of [
        // As one that is gathering does.
        () => Object.assign(storm, { reach: reach * 1.1 }),
        () => Object.assign(storm, { strength: 1 }),
        () => Object.assign(storm, { kind: "cloud" }),
        () => setLook({ strong: true }),
      ]) {
        change();
        const again = painted(10);
        // Its own edge or its bank, and not only a drop of rain.
        expect(again.filter((l) => !isRain(l)).length, String(change)).toBeGreaterThan(0);
        expect(painted(10)).toEqual([]);
      }
    });

    it("lets go of them once a storm has been out of sight for a while", () => {
      const game = under({ strength: 1 });
      const { systems } = game.sky;
      // There is always this one, or nothing at all is done about the weather.
      addWeather(game, { strength: 2 });
      const { painted } = still(game, 1);
      painted(10);
      const [gone] = systems.splice(0, 1) as [Weather];
      painted(20);
      systems.push(gone);
      expect(painted(10)).toEqual([]);
      systems.splice(systems.indexOf(gone), 1);
      painted(100);
      systems.push(gone);
      expect(painted(10).length).toBeGreaterThan(0);
    });

    it("goes on from where the rain was when the game changes speed", () => {
      const { log, at, painted } = still(under({ strength: 3 }), 0);
      const drops = (time: number, speed: number) => {
        log.length = 0;
        at(time, speed);
        return log.filter((l) => l.startsWith("drawImage("));
      };
      painted(10);
      const now = drops(500, 1);
      expect(now.length).toBeGreaterThan(50);
      // No time has gone by, however fast it is about to.
      expect(drops(500, 4)).toEqual(now);
      // And then it falls as it always does.
      const later = drops(502, 4);
      expect(later).not.toEqual(now);
      expect(drops(502.5, 1)).not.toEqual(later);
      const other = still(under({ strength: 3 }), 0);
      other.painted(10);
      other.log.length = 0;
      other.at(500.5, 1);
      expect(other.log.filter((l) => l.startsWith("drawImage("))).toEqual(later);
    });
  });
});
