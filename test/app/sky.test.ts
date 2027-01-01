import { beforeEach, describe, expect, it } from "vitest";
import { wayWords } from "../../src/app/edge";
import { Session } from "../../src/app/session";
import { stormOver } from "../../src/app/sky-news";
import { cuesFor } from "../../src/app/sounds";
import { DRIVE_IDS, DRIVES } from "../../src/content/drives";
import { NOTICE } from "../../src/content/text";
import { HULL } from "../../src/content/tuning";
import { SKY_LINE, SKY_WORDS, WAIT } from "../../src/content/weather";
import { type Game, newGame } from "../../src/sim/game";
import { aheadOf, type Weather } from "../../src/sim/sky";
import { regionAt } from "../../src/sim/world";
import { pastEdge } from "../helpers/deeps";
import { anchorBy, calmWind, gameAt, openSea } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const FRAME = 1000 / 60;
const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(FRAME);
};
/** Put the ship at anchor on another planet, in water that is too deep for it, and the storm with it. */
function deepen(game: Game): void {
  const { world, home, ship } = pastEdge(400);
  Object.assign(ship, { x: 7000, y: 0 });
  Object.assign(game, { world, home, region: regionAt(world, ship).id });
  Object.assign(game.ship, { x: ship.x, y: ship.y });
  for (const storm of game.sky.systems) Object.assign(storm, { x: ship.x, y: ship.y });
}
const texts = (s: Session) => s.notices.map((n) => n.text);

let game: Game;
let s: Session;
let storm: Weather;

/** At anchor out at sea with food aboard, and a middling storm over the ship. */
beforeEach(() => {
  game = calmWind(openSea(gameAt({ x: 0, y: 2000 })));
  Object.assign(game.ship, { anchored: true });
  game.ship.hold.provisions = 20;
  const region = regionAt(game.world, game.ship).id;
  Object.assign(game, { nextEvent: 1e9, quiet: 1e9, region });
  storm = addWeather(game);
  s = new Session(game);
  s.notices = [];
});

/** Put the storm there was a warning of so far upwind of the ship, or down. Returns which way that is. */
function upwind(far: number): string {
  const { to } = aheadOf(game, game.ship);
  Object.assign(storm, {
    x: game.ship.x - Math.cos(to) * far,
    y: game.ship.y - Math.sin(to) * far,
  });
  storm.told = true;
  return wayWords(Math.atan2(storm.y - game.ship.y, storm.x - game.ship.x));
}

describe("the line about the weather", () => {
  it("isn't there without a storm", () => {
    game.sky.systems = [];
    expect(s.sky).toBeNull();
    addWeather(game, { kind: "cloud", strength: 1 });
    expect(s.sky).toBeNull();
  });

  it("offers to wait at anchor, and says to anchor otherwise", () => {
    expect(s.sky).toEqual({ text: SKY_LINE.overAnchored(2, null), urgent: false, canWait: true });
    game.ship.anchored = false;
    expect(s.sky).toEqual({
      text: SKY_LINE.over(2, SKY_LINE.does.sail),
      urgent: true,
      canWait: false,
    });
    storm.strength = 3;
    expect(s.sky?.text).toBe(SKY_LINE.overWorst(3, SKY_LINE.does.sail));
  });

  it.each(DRIVE_IDS)("says what it is doing to a ship that goes by that: %s", (drive) => {
    Object.assign(game.ship, { anchored: false, drive });
    for (const strength of [2, 3]) {
      storm.strength = strength;
      expect(s.sky?.text).toContain(SKY_LINE.does[drive]);
      expect(s.sky?.text.includes("sails")).toBe(drive === "sail");
      expect(s.sky?.text.includes("hull")).toBe(strength === 3);
      expect(s.sky?.text.includes("fuel")).toBe(drive !== "horse" && DRIVES[drive].burns !== null);
    }
  });

  it.each([
    ["with a hole in the hull", "leaking", () => (game.ship.hull = HULL.holed - 1)],
    ["in water too deep for the ship", "too-deep", () => deepen(game)],
  ] as const)("never says an anchor is enough %s, nor offers to wait", (_, why, make) => {
    make();
    const line = SKY_LINE.overAnchored(2, why);
    expect(s.sky).toEqual({ text: line, urgent: true, canWait: false });
    const from = upwind(1800);
    expect(s.sky?.text).toBe(SKY_LINE.comingAnchored(2, from, why));
    for (const text of [line, s.sky?.text]) expect(text).not.toContain("can't hurt you");
  });

  it("keeps its line at anchor when it will miss, and doesn't say there isn't one", () => {
    const from = upwind(-1800);
    const line = { text: SKY_LINE.by(2, from), urgent: false, canWait: false };
    expect(s.sky).toEqual(line);
    s.waitOut();
    expect([s.isWaiting, texts(s)]).toEqual([false, [SKY_WORDS.goingBy]]);
    play(s, 2);
    expect(s.sky).toEqual(line);
    // Under way, and after it.
    Object.assign(game.ship, { anchored: false, sail: 2, speed: 100 });
    game.ship.heading = Math.atan2(storm.y - game.ship.y, storm.x - game.ship.x);
    expect(s.sky?.text).toBe(SKY_LINE.coming(2, from));
  });

  it("says where one on its way is coming from", () => {
    const from = upwind(1800);
    expect(s.sky?.text).toBe(SKY_LINE.comingAnchored(2, from, null));
    game.ship.anchored = false;
    expect(s.sky).toEqual({
      text: SKY_LINE.coming(2, from),
      urgent: true,
      canWait: false,
    });
  });
});

describe("a storm under way", () => {
  it("slows the clock when it is seen coming, but not for somebody at anchor", () => {
    for (const anchored of [true, false]) {
      Object.assign(storm, { x: game.ship.x - 1500, y: game.ship.y, told: false });
      game.ship.anchored = anchored;
      s.speed = 4;
      play(s, 2);
      expect([storm.told, s.speed]).toEqual([true, anchored ? 4 : 1]);
    }
  });

  it("is told of when it starts on the sails, and on the hull", () => {
    Object.assign(game.ship, { anchored: false });
    storm.strength = 3;
    s.speed = 4;
    play(s, 1);
    expect(s.speed).toBe(1);
    // Both at once, so it is said once.
    expect(texts(s)).toEqual([SKY_WORDS.both]);
    for (const word of ["sails", "hull", "(E)", "take", "lose less"])
      expect(SKY_WORDS.both).toContain(word);
  });

  it("is told of by itself if it is only on one of them, or on the other later", () => {
    Object.assign(game.ship, { anchored: false });
    play(s, 1);
    expect(texts(s)).toEqual([SKY_WORDS.rips]);
    storm.strength = 3;
    play(s, 1);
    expect(texts(s)).toEqual([SKY_WORDS.both]);
    s.notices = [];
    Object.assign(game.ship, { drive: "diesel", anchored: false });
    game.ship.hold.oil = 20;
    game.sky.took = null;
    play(s, 1);
    expect(texts(s)).toEqual([SKY_WORDS.hurts]);
  });

  it("is told of when it has gone, if it took something or was waited for", () => {
    const over = (rig: number, hull = 0) => ({ type: "storm-over", rig, hull }) as const;
    expect(stormOver(over(0), false)).toBeNull();
    expect(stormOver(over(0), true)).toBe(SKY_WORDS.over[3][1]);
    expect(stormOver(over(5), false)).toBe(SKY_WORDS.over[2][1]);
    expect(stormOver(over(20, 21), false)).toBe(SKY_WORDS.over[0][1]);
  });

  it("is heard coming, though not by somebody at anchor", () => {
    const event = { type: "storm-coming", strength: 2, from: 0 } as const;
    expect(cuesFor({ what: "event", event }, s)).toEqual([]);
    game.ship.anchored = false;
    expect(cuesFor({ what: "event", event }, s)).toEqual([{ sound: "alarm" }]);
  });
});

describe("waiting it out", () => {
  it("runs the clock until the storm has passed, and then says so", () => {
    s.waitOut();
    expect(s.isWaiting).toBe(true);
    expect(s.sky?.text).toBe(SKY_LINE.waiting);
    play(s, 0.5);
    expect(game.tick).toBeGreaterThan(0.5 * 30 * (WAIT.speed - 2));
    play(s, 3);
    expect([s.isWaiting, s.speed, s.sky]).toEqual([false, 1, null]);
    expect(texts(s)).toContain(SKY_WORDS.over[3][1]);
    expect(game.ship.rig).toBe(100);
  });

  it("begins before the storm is there, and goes on through it", () => {
    Object.assign(storm, { x: game.ship.x - 1500, told: true });
    s.waitOut();
    play(s, 1.5);
    expect([s.isWaiting, game.sky.took]).toEqual([true, { rig: 0, hull: 0 }]);
    play(s, 12);
    expect([s.isWaiting, game.sky.took]).toEqual([false, null]);
  });

  it("is only for somebody at anchor, with a storm to wait for", () => {
    game.ship.anchored = false;
    s.waitOut();
    expect(texts(s)).toEqual([SKY_WORDS.notAnchored]);
    game.ship.anchored = true;
    game.sky.systems = [];
    s.waitOut();
    expect(texts(s)).toEqual([SKY_WORDS.noStorm]);
    expect(s.isWaiting).toBe(false);
  });

  it.each([
    ["leaking", () => (game.ship.hull = HULL.holed - 1)],
    ["too-deep", () => deepen(game)],
  ] as const)("can't begin while the hull would go meanwhile: %s", (why, make) => {
    make();
    s.waitOut();
    expect([s.isWaiting, texts(s)]).toEqual([false, [SKY_WORDS.unsafe[why]]]);
  });

  it("can begin with a hole in the hull in port, where nothing comes in", () => {
    const home = newGame("in port");
    const port = home.world.islands.find(
      (i) =>
        home.world.regions[i.region]?.difficulty === 1 &&
        home.world.ports.some((p) => p.island === i.id),
    );
    if (!port) throw Error("no port");
    anchorBy(home, port);
    home.region = port.region;
    Object.assign(home.ship, { anchored: true, hull: HULL.holed - 1 });
    addWeather(home);
    const there = new Session(home);
    expect(there.sky?.text).toBe(SKY_LINE.overAnchored(2, null));
    there.waitOut();
    expect(there.isWaiting).toBe(true);
  });

  it("never sinks a ship that a storm has worn down to the leak", () => {
    Object.assign(game.ship, { anchored: false, sail: 2, hull: HULL.holed + 3 });
    storm.strength = 3;
    const follow = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        Object.assign(storm, { x: game.ship.x, y: game.ship.y, until: game.tick + 90_000 });
        game.boats = [];
        s.frame(FRAME);
      }
    };
    follow(8);
    expect(texts(s)).toContain(NOTICE.holed);
    s.toggleAnchor();
    s.waitOut();
    follow(12);
    expect([s.speed, game.losses]).toEqual([1, 0]);
    expect(game.ship.hull).toBeGreaterThan(20);
  });

  it("starts the clock if it was paused, and is over at the second asking", () => {
    s.paused = true;
    s.waitOut();
    expect([s.isWaiting, s.paused]).toEqual([true, false]);
    s.waitOut();
    expect(s.speed).toBe(1);
  });

  it("is over as soon as the player does anything", () => {
    for (const act of [
      () => s.order({ type: "sail", set: 0 }),
      () => s.toggleAnchor(),
      () => s.setSpeed(2),
      () => s.stopWaiting(),
    ]) {
      game.ship.anchored = true;
      s.waitOut();
      expect(s.isWaiting).toBe(true);
      act();
      expect(s.isWaiting).toBe(false);
    }
  });

  const heron = (kind: "pirate" | "trader", mood: "chasing" | "sailing", off: number) => {
    const ship = { ...structuredClone(game.ship), x: game.ship.x + off, sail: 0 as const };
    game.boats = [
      { id: game.nextBoat++, kind, ship, mood, name: "Late Heron", coin: 9, bound: null, shy: 0 },
    ];
  };

  /** Things that end it: how it was before, what happens then, and what is to be seen of it. */
  const ENDS: [string, () => void, () => void, () => boolean][] = [
    [
      "a hole in the hull",
      () => {},
      () => (game.ship.hull = HULL.holed - 1),
      () => texts(s).includes(NOTICE.holed),
    ],
    [
      "water too deep for the ship",
      () => {},
      () => deepen(game),
      () => texts(s).includes(SKY_WORDS.unsafe["too-deep"]),
    ],
    [
      "food running low",
      () => {},
      () => (game.ship.hold.provisions = 2),
      () => texts(s).includes(SKY_WORDS.lowFood),
    ],
    [
      "food running out",
      () => Object.assign(game.ship, { meal: 0.99, hold: { ...game.ship.hold, provisions: 0 } }),
      () => {},
      () => texts(s).includes(NOTICE.hungry),
    ],
    [
      "somebody giving chase",
      () => {},
      () => heron("pirate", "chasing", 900),
      () => texts(s).includes(NOTICE.chased("Late Heron")),
    ],
    [
      "a card",
      () => (game.ship.hold.provisions = 36),
      () => (game.nextEvent = 0),
      () => s.card !== null,
    ],
  ];
  it.each(ENDS)("ends for %s, with the storm still there", (_, before, happens, isSeen) => {
    before();
    s.waitOut();
    s.frame(FRAME);
    expect(s.isWaiting).toBe(true);
    happens();
    for (let i = 0; s.isWaiting && i < 4000; i++) {
      Object.assign(storm, { x: game.ship.x, y: game.ship.y, until: game.tick + 9000 });
      // Nobody else happens along.
      game.boats = game.boats.filter((b) => b.name === "Late Heron");
      s.frame(100);
    }
    expect([s.isWaiting, isSeen()]).toEqual([false, true]);
  });

  it("ends for a boat that comes alongside, and not for one that was", () => {
    heron("trader", "sailing", 150);
    s.waitOut();
    for (let i = 0; i < 6; i++) s.frame(FRAME);
    expect(s.isWaiting).toBe(true);
    s.stopWaiting();
    game.boats = [];
    s.waitOut();
    s.frame(FRAME);
    heron("trader", "sailing", 150);
    for (let i = 0; i < 6; i++) s.frame(FRAME);
    expect(s.isWaiting).toBe(false);
    expect(texts(s)).toEqual([SKY_WORDS.alongside("Late Heron")]);
  });

  it("ends for one that was there, went, and is back", () => {
    heron("trader", "sailing", 150);
    s.waitOut();
    for (let i = 0; i < 6; i++) s.frame(FRAME);
    const { boats } = game;
    game.boats = [];
    for (let i = 0; i < 6; i++) s.frame(FRAME);
    expect(s.isWaiting).toBe(true);
    game.boats = boats;
    Object.assign(boats[0]?.ship ?? {}, { x: game.ship.x + 150, y: game.ship.y });
    for (let i = 0; i < 6; i++) s.frame(FRAME);
    expect([s.isWaiting, texts(s)]).toEqual([false, [SKY_WORDS.alongside("Late Heron")]]);
  });

  it("lets nothing be sailed past in the frame that ends it", () => {
    s.waitOut();
    s.frame(FRAME);
    const { tick } = game;
    game.sky.systems = [];
    // A slow frame, that has a good many ticks in it.
    s.frame(100);
    expect(s.isWaiting).toBe(false);
    expect(game.tick - tick).toBeLessThanOrEqual(2);
  });
});
