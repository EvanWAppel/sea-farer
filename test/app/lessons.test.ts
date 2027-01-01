import { describe, expect, it } from "vitest";
import {
  ALL_KEYS,
  chaptersOf,
  known,
  lessonDue,
  type Screen,
  Teacher,
} from "../../src/app/lessons";
import { CLAIM, COMFORT } from "../../src/content/holdings";
import {
  LESSON_IDS,
  LESSONS,
  type Lesson,
  type LessonId,
  TEACHING,
} from "../../src/content/lessons";
import { ACTIONS } from "../../src/content/settings-words";
import { DISC } from "../../src/content/tuning";
import { xpFor } from "../../src/sim/experience";
import { embark, type Game, newGame } from "../../src/sim/game";
import { windOver } from "../../src/sim/handling";
import { powerOf } from "../../src/sim/powers";
import { controls, regionOf } from "../../src/sim/regions";
import { islandById } from "../../src/sim/world";
import { hex, meetAtSea, setBattle } from "../helpers/battle";
import { pastEdge } from "../helpers/deeps";
import { addBeast, addHazard, addRelic, outThere } from "../helpers/edge";
import { addBoat } from "../helpers/fight";
import { anchorAt, anchorBy, anchorHome, calmWind, gameAt, openSea, siteOf } from "../helpers/game";
import { emptyIslands, gameAtHolding, gameByEmptyIsland, hold } from "../helpers/holdings";
import { below, hubGame } from "../helpers/hub";
import { region } from "../helpers/offices";
import { gameInPort } from "../helpers/ports";
import { addWeather } from "../helpers/weather";

const SEA: Screen = {
  ...{ fight: false, turn: false, chart: false },
  ...{ envoy: false, speed: 1, alarm: false },
};
const FIGHT: Screen = { ...SEA, fight: true, turn: true };
const CHART: Screen = { ...SEA, chart: true };

/** What is due once everything else has been given. */
function dueAlone(game: Game, id: LessonId, screen: Screen = SEA): LessonId | null {
  return lessonDue({ ...game, taught: LESSON_IDS.filter((l) => l !== id) }, screen);
}

/** Open water, a steady wind blowing east, and nobody about. Pointing east, it is behind the ship. */
function under(heading = 0): Game {
  const game = calmWind(openSea(gameAt({ x: 0, y: -2000 }, heading)));
  game.ship.sail = 2;
  return game;
}

// Head back across the shelf, so there is no depth warning ahead of the lesson.
function acrossShelf(game: Game) {
  const sea = game.world.regions[game.region];
  if (!sea) throw Error("no home sea");
  game.ship.heading = Math.atan2(sea.y - game.ship.y, sea.x - game.ship.x);
}

const armed = (game: Game): Game => {
  game.ship.gear = ["muskets"];
  return game;
};

/** For each, a game it is due in, and the least that has to change for it not to be. */
const CASES: [LessonId, Game, (game: Game) => void][] = [
  ["goal", under(), (g) => (g.ship.sail = 0)],
  ["wind", under(Math.PI), (g) => (g.ship.heading = 0)],
  ["wind", under(Math.PI), (g) => (g.ship.drive = "steam")],
  ["sail", under(), (g) => (g.ship.drive = "steam")],
  ["engine", steaming(9), (g) => (g.ship.drive = "sail")],
  ["fuel", steaming(3), (g) => (g.ship.hold.coal = 9)],
  ["battery", solar(0.5), (g) => (g.ship.charge = 0.9)],
  ["cloud", clouded(), (g) => (g.sky.systems = [])],
  ["cloud", clouded(), (g) => (g.ship.drive = "steam")],
  ["chart", under(), (g) => Object.assign(islandById(g.world, g.home), { x: 0, y: -2600 })],
  ["time", under(), (g) => Object.assign(islandById(g.world, g.home), { x: 0, y: -4000 })],
  ["anchor", atSite(false), (g) => (g.ship.anchored = true)],
  ["sites", atSite(true), (g) => (g.ship.anchored = false)],
  ["hold", loaded(), (g) => (g.ship.hold.timber = 3)],
  ["home", atHomeWith(6), (g) => (g.ship.hold.timber = 0)],
  ["food", fed(1), (g) => (g.ship.hold.provisions = 20)],
  ["ports", gameInPort().game, (g) => (g.ship.anchored = false)],
  ["damage", hulled(60), (g) => (g.ship.hull = 90)],
  ["boats", withBoat("trader"), (g) => (g.boats = [])],
  ["pirates", armed(withBoat("pirate")), (g) => (g.boats = [])],
  ["pirates", armed(withBoat("pirate")), (g) => (g.ship.gear = [])],
  ["crew", armed(gameInPort().game), (g) => (g.ship.gear = [])],
  ["claim", armed(under()), (g) => (g.ship.gear = [])],
  ["claim", withOutpost(), (g) => (g.ship.hold.planks = 0)],
  ["regions", armed(under()), (g) => (g.ship.gear = [])],
  ["holding", gameAtHolding().game, (g) => (g.holdings = [])],
  ["regions", gameAtHolding().game, (g) => (g.holdings = [])],
  ["guards", gameAtHolding().game, (g) => Object.assign(g.holdings[0] ?? {}, { garrison: 9 })],
  ["unrest", gameAtHolding({ stage: "grumbling" }).game, (g) => calmed(g)],
  ["comfort", islands(COMFORT.islands + COMFORT.perLevel + 1), (g) => g.holdings.pop()],
  ["choices", levelled(), (g) => g.perks.push("hands")],
  ["choices", levelled(), (g) => (g.xp = xpFor(2) - 1)],
  ["raids", gameAtHolding({ raid: { lands: 9, strength: 1 } }).game, (g) => calmed(g)],
  ["powers", withBoat("patrol", true), (g) => (g.boats = [])],
  ["captains", islands(3), (g) => g.holdings.pop()],
  ["ship", armed(islands(2)), (g) => (g.ship.kind = "sloop")],
  ["depths", pastEdge(-700), (g) => (g.ship.kind = "sloop")],
  ["depths", pastEdge(-700), (g) => (g.ship.heading += Math.PI)],
  ["edge", gameAt({ x: 0, y: -DISC.radius + 2600 }), (g) => (g.ship.y += 4000)],
  ["creatures", withBeast(), (g) => (g.beasts = [])],
  ["machinery", withRelic(), (g) => (g.world.relics = [])],
  ["hazards", withHazard(), (g) => (g.world.hazards = [])],
  ["hub", hubGame(), (g) => (g.hub.stage = "sealed")],
];

it("teaches the edge on approach in every rim sea, including home", () => {
  const g = outThere();
  for (const sea of g.world.regions.filter((r) => r.ring === "rim")) {
    g.region = sea.id;
    Object.assign(g.ship, { x: sea.x, y: sea.y });
    expect(dueAlone(g, "edge")).toBeNull();
    const scale = (DISC.radius - 2600) / Math.hypot(sea.x, sea.y);
    Object.assign(g.ship, { x: sea.x * scale, y: sea.y * scale });
    expect(dueAlone(g, "edge")).toBe("edge");
  }
});

function steaming(coal: number): Game {
  const game = under();
  Object.assign(game.ship, { drive: "steam", fire: 0 });
  Object.assign(game.ship.hold, { coal, timber: 0 });
  return game;
}
function solar(charge: number): Game {
  const game = under();
  Object.assign(game.ship, { drive: "solar", charge });
  return game;
}
function clouded(): Game {
  const game = solar(1);
  addWeather(game, { kind: "cloud", strength: 1 });
  return game;
}
function atSite(anchored: boolean): Game {
  const game = newGame("green");
  anchorAt(game, siteOf(game, "timber"));
  game.ship.anchored = anchored;
  return game;
}
function loaded(): Game {
  const game = under();
  game.ship.hold.timber = 14;
  return game;
}
function atHomeWith(timber: number): Game {
  const game = newGame("green");
  anchorHome(game);
  game.ship.hold.timber = timber;
  return game;
}
function fed(provisions: number): Game {
  const game = under();
  game.ship.hold.provisions = provisions;
  return game;
}
function withOutpost(): Game {
  const { game } = gameByEmptyIsland();
  Object.assign(game.ship.hold, CLAIM.outpost);
  return game;
}
function hulled(hull: number): Game {
  const game = under();
  game.ship.hull = hull;
  return game;
}
function withBoat(kind: "gatherer" | "trader" | "pirate" | "patrol", flag = false): Game {
  const game = under();
  addBoat(game, kind, {}, flag ? { flag: "attendants" } : {});
  return game;
}
function levelled(): Game {
  const game = under();
  game.xp = xpFor(2);
  return game;
}
function islands(count: number): Game {
  const game = under();
  const all = newGame("test");
  game.world = all.world;
  for (const { id } of emptyIslands(all).slice(0, count)) hold(game, id);
  return game;
}
function calmed(game: Game): void {
  for (const holding of game.holdings) Object.assign(holding, { stage: "calm", raid: null });
}
function withBeast(): Game {
  const game = outThere();
  addBeast(game, "hush", 200);
  return game;
}
function withRelic(): Game {
  const game = outThere();
  addRelic(game, "ear");
  return game;
}
function withHazard(): Game {
  const game = outThere();
  addHazard(game, "wave");
  return game;
}

describe("which lesson is due at sea", () => {
  it("saves the wind lesson for a headwind outside home, even in an armed cutter", () => {
    const game = armed(embark("first headwind"));
    Object.assign(game.ship, { kind: "cutter", anchored: false, sail: 2 });
    expect(known(game, SEA)).not.toContain("wind");
    expect(dueAlone(game, "wind")).toBeNull();
    const start = { x: game.ship.x, y: game.ship.y, region: game.region };
    const next = game.world.regions.find((r) => r.difficulty === 1);
    if (!next) throw Error("missing next sea");
    game.region = next.id;
    Object.assign(game.ship, { x: next.x, y: next.y });
    game.ship.heading = windOver(game, game.ship).to + Math.PI;
    expect(dueAlone(game, "wind")).toBe("wind");
    const teacher = new Teacher(0);
    const first = TEACHING.first * 1000;
    game.taught = LESSON_IDS.filter((id) => id !== "wind");
    expect(teacher.look(game, SEA, first)).toBe("wind");
    game.ship.heading -= Math.PI;
    expect(dueAlone(game, "wind")).toBeNull();
    Object.assign(game.ship, { x: start.x, y: start.y });
    game.region = start.region;
    expect(teacher.look(game, SEA, first + 1000)).toBeNull();
  });

  it("begins with sailing, whatever else there is", () => {
    expect(lessonDue(newGame("green"), SEA)).toBe("sail");
  });

  it("is what to do, once the ship is under way", () => {
    const game = newGame("green");
    acrossShelf(game);
    game.taught = ["sail"];
    expect(lessonDue(game, SEA)).toBeNull();
    Object.assign(game.ship, { anchored: false, sail: 1 });
    expect(lessonDue(game, SEA)).toBe("goal");
  });

  it("says that talking is free beside a trader, and not beside a pirate", () => {
    expect(dueAlone(withBoat("trader"), "boats")).toBe("boats");
    expect(dueAlone(withBoat("pirate"), "boats")).toBeNull();
  });

  it("doesn't offer free talk to a Gatherer or warn of damage in dust", () => {
    expect(dueAlone(withBoat("gatherer"), "boats")).toBeNull();
    const g = embark("dust");
    const sea = g.world.regions.find((r) => r.name === "Ur-Gamesh");
    if (!sea) throw Error("missing sea");
    Object.assign(g.ship, { x: sea.x, y: sea.y });
    g.sky.systems = [];
    const storm = addWeather(g, { dust: true });
    expect(dueAlone(g, "storms")).toBeNull();
    delete storm.dust;
    expect(dueAlone(g, "storms")).toBe("storms");
  });

  it("is what to do before anything about the wind, however little of it there is", () => {
    const game = under(Math.PI);
    expect(dueAlone(game, "wind")).toBe("wind");
    game.taught = ["sail"];
    expect(lessonDue(game, SEA)).toBe("goal");
  });

  it.each(CASES)("is %s when it is about to matter, and not otherwise", (id, game, change) => {
    expect(dueAlone(game, id)).toBe(id);
    const other = structuredClone(game);
    change(other);
    expect(dueAlone(other, id)).toBeNull();
  });

  it("explains the offices the moment a region is won, before anything slower", () => {
    const { game } = region();
    const home = regionOf(game, game.holdings[0]?.island ?? -1);
    game.region = home;
    for (const h of game.holdings) h.buildings = [];
    expect(controls(game, home)).toBe(true);
    expect(dueAlone(game, "offices")).toBe("offices");
    game.holdings.pop();
    expect(dueAlone(game, "offices")).toBeNull();
  });

  it("is about landmarks beside one, or once the whole chart is open with one on it to find", () => {
    const game = newGame("green");
    const [landmark] = game.world.landmarks;
    if (!landmark) throw new Error("no landmarks");
    expect(dueAlone(game, "landmarks", CHART)).toBe("landmarks");
    const island = islandById(game.world, landmark.island);
    anchorBy(game, island);
    for (const l of game.world.landmarks) l.told = false;
    island.seen = false;
    expect(dueAlone(game, "landmarks")).toBeNull();
    island.seen = true;
    expect(dueAlone(game, "landmarks")).toBe("landmarks");
    // One that can be seen from home can wait.
    const { home } = game;
    game.home = island.id;
    expect(dueAlone(game, "landmarks")).toBeNull();
    game.home = home;
    for (const l of game.world.landmarks) l.told = true;
    expect(dueAlone(game, "landmarks")).toBeNull();
    expect(dueAlone(game, "landmarks", CHART)).toBeNull();
  });

  it("is about envoys while one is up, and about the powers at war or well thought of", () => {
    const game = under();
    expect(dueAlone(game, "envoys")).toBeNull();
    expect(dueAlone(game, "envoys", { ...SEA, envoy: true })).toBe("envoys");
    for (const power of game.powers) power.view = 0;
    expect(dueAlone(game, "powers")).toBeNull();
    powerOf(game, "attendants").terms.kind = "neutral";
    powerOf(game, "attendants").view = TEACHING.due.view;
    expect(dueAlone(game, "powers")).toBe("powers");
  });

  it("is nothing that has been given, and nothing plainly known already", () => {
    const game = under();
    expect(dueAlone(game, "chart")).toBe("chart");
    expect(dueAlone(game, "chart", CHART)).toBeNull();
    expect(dueAlone(game, "time")).toBe("time");
    expect(dueAlone(game, "time", { ...SEA, speed: 4 })).toBeNull();
    expect(dueAlone(armed(game), "goal")).toBeNull();
    expect(lessonDue({ ...game, taught: LESSON_IDS }, SEA)).toBeNull();
  });

  it("is nothing while something urgent is being said", () => {
    expect(lessonDue(newGame("green"), { ...SEA, alarm: true })).toBeNull();
  });
});

describe("which lesson is due in a fight", () => {
  const apart = (far: number) => {
    const game = meetAtSea();
    setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(far, 0), facing: 1 });
    return game;
  };

  it("waits for the player's turn, and then says how a fight goes", () => {
    expect(lessonDue(apart(4), { ...FIGHT, turn: false })).toBeNull();
    expect(lessonDue(apart(4), FIGHT)).toBe("fight");
  });

  it("is firing once something bears, and boarding once they are alongside", () => {
    expect(dueAlone(apart(4), "firing", FIGHT)).toBe("firing");
    expect(dueAlone(apart(6), "firing", FIGHT)).toBeNull();
    const guns = apart(6);
    Object.assign(guns.ship, { kind: "cutter", gear: ["guns"] });
    expect(dueAlone(guns, "firing", FIGHT)).toBe("firing");
    expect(dueAlone(apart(1), "boarding", FIGHT)).toBe("boarding");
    expect(dueAlone(apart(3), "boarding", FIGHT)).toBeNull();
    const fresh = apart(1);
    fresh.taught = ["fight"];
    expect(lessonDue(fresh, FIGHT)).toBe("boarding");
    fresh.taught = ["fight", "boarding"];
    expect(lessonDue(fresh, FIGHT)).toBe("moving");
  });

  it("is getting away once it goes badly, or with nothing to fight with", () => {
    const game = apart(4);
    expect(dueAlone(game, "running", FIGHT)).toBeNull();
    const [mine] = game.battle?.fighters ?? [];
    if (mine) mine.began = game.ship.hands * 2;
    expect(dueAlone(game, "running", FIGHT)).toBe("running");
    if (mine) mine.began = game.ship.hands;
    game.ship.hull = 40;
    expect(dueAlone(game, "running", FIGHT)).toBe("running");
    Object.assign(game.ship, { hull: 100, gear: [] });
    expect(dueAlone(game, "running", FIGHT)).toBe("running");
  });

  it("is the machine, in the fight about that", () => {
    expect(dueAlone(below([{}]), "machine", FIGHT)).toBe("machine");
    expect(dueAlone(apart(4), "machine", FIGHT)).toBeNull();
  });

  it("says nothing about the sea there, nor about fights at sea", () => {
    const game = apart(4);
    expect(dueAlone(game, "sail", FIGHT)).toBeNull();
    expect(dueAlone(under(), "fight")).toBeNull();
  });
});

describe("giving them", () => {
  const S = 1000;
  const first = TEACHING.first * S;
  const rest = TEACHING.rest * S;

  it("leaves the pirate warning outside the Reasonable Sea even with the pirate in sight", () => {
    const game = armed(embark("border"));
    const home = game.world.regions[game.region];
    const next = game.world.regions.find((r) => r.difficulty === 1);
    if (!home || !next) throw Error("missing neighbours");
    const border = { x: (home.x + next.x) / 2, y: (home.y + next.y) / 2 };
    addBoat(game, "pirate", { ...border, y: border.y + 100 });
    game.taught = LESSON_IDS.filter((id) => id !== "pirates");
    const teacher = new Teacher(0);
    Object.assign(game.ship, border, { y: border.y - 10 });
    expect(teacher.look(game, SEA, first)).toBeNull();
    game.ship.y += 20;
    game.region = next.id;
    expect(teacher.look(game, SEA, first + S)).toBe("pirates");
    game.ship.y -= 20;
    game.region = home.id;
    expect(teacher.look(game, SEA, first + 2 * S)).toBeNull();
    expect(game.taught).not.toContain("pirates");
  });

  it("waits a moment, shows one, and keeps it up until it is put away", () => {
    const game = newGame("green");
    const teacher = new Teacher(0);
    expect(teacher.look(game, SEA, first - 1)).toBeNull();
    expect(teacher.look(game, SEA, first)).toBe("sail");
    Object.assign(game.ship, { anchored: false, sail: 1 });
    expect(teacher.look(game, SEA, first + 10 * rest)).toBe("sail");
  });

  it("gives no more than one every half minute", () => {
    expect(rest).toBeGreaterThanOrEqual(30 * S);
    const game = newGame("green");
    Object.assign(game.ship, { anchored: false, sail: 1 });
    acrossShelf(game);
    const teacher = new Teacher(0);
    teacher.look(game, SEA, first);
    game.taught = ["sail"];
    teacher.putAway(20 * S);
    expect(teacher.look(game, SEA, 20 * S + rest - 1)).toBeNull();
    expect(teacher.look(game, SEA, 20 * S + rest)).toBe("goal");
  });

  it("makes way for an alarm, and comes back after it", () => {
    const game = newGame("green");
    const teacher = new Teacher(0);
    teacher.look(game, SEA, first);
    expect(teacher.look(game, { ...SEA, alarm: true }, first + 1)).toBeNull();
    expect(teacher.look(game, SEA, first + 2)).toBe("sail");
  });

  it("doesn't come back after an alarm if what it is about is no longer so", () => {
    const game = under();
    game.taught = LESSON_IDS.filter((id) => id !== "goal");
    const teacher = new Teacher(0);
    expect(teacher.look(game, SEA, first)).toBe("goal");
    // It is no matter while it is being read.
    game.ship.sail = 0;
    expect(teacher.look(game, SEA, first + S)).toBe("goal");
    expect(teacher.look(game, { ...SEA, alarm: true }, first + 2 * S)).toBeNull();
    expect(teacher.look(game, SEA, first + 3 * S)).toBeNull();
    expect(game.taught).not.toContain("goal");
    game.ship.sail = 2;
    expect(teacher.look(game, SEA, first + rest - 1)).toBeNull();
    expect(teacher.look(game, SEA, first + rest)).toBe("goal");
  });

  it.each<[LessonId, Game, (game: Game) => void]>([
    ["sites", atSite(true), (g) => (g.ship.anchored = false)],
    ["boats", withBoat("trader"), (g) => (g.boats = [])],
    ["creatures", withBeast(), (g) => (g.beasts = [])],
  ])("goes when what is alongside does, and isn't counted as given: %s", (id, game, leave) => {
    game.taught = LESSON_IDS.filter((l) => l !== id);
    const teacher = new Teacher(0);
    expect(teacher.look(game, SEA, first)).toBe(id);
    leave(game);
    expect(teacher.look(game, SEA, first + S)).toBeNull();
    expect(game.taught).not.toContain(id);
  });

  it("goes when an envoy has had an answer", () => {
    const game = under();
    game.taught = LESSON_IDS.filter((l) => l !== "envoys");
    const teacher = new Teacher(0);
    expect(teacher.look(game, { ...SEA, envoy: true }, first)).toBe("envoys");
    expect(teacher.look(game, SEA, first + S)).toBeNull();
  });

  it("doesn't keep a fight waiting for something said at sea, and is quicker in one", () => {
    const game = meetAtSea({ gear: [] });
    const teacher = new Teacher(0);
    teacher.look(game, SEA, first);
    teacher.putAway(10 * S);
    setBattle(game, { at: hex(0, 0), facing: 0 }, { at: hex(4, 0), facing: 0 });
    const begins = 11 * S;
    expect(teacher.look(game, FIGHT, begins)).toBeNull();
    expect(teacher.look(game, FIGHT, begins + first)).toBe("fight");
    game.taught = ["fight"];
    teacher.putAway(20 * S);
    const next = 20 * S + TEACHING.restInFight * S;
    expect(teacher.look(game, FIGHT, next - 1)).toBeNull();
    expect(teacher.look(game, FIGHT, next)).toBe("running");
  });

  it("gives up one about the sea when a fight begins, without counting it as given", () => {
    const game = meetAtSea({ gear: [] });
    const teacher = new Teacher(0);
    expect(teacher.look(game, SEA, first)).toBe("sail");
    setBattle(game, { at: hex(0, 0), facing: 0 }, { at: hex(4, 0), facing: 0 });
    expect(teacher.look(game, FIGHT, first + 5 * S)).toBeNull();
    expect(teacher.look(game, FIGHT, 2 * first + 5 * S)).toBe("fight");
    // Theirs is no time to take it away again.
    expect(teacher.look(game, { ...FIGHT, turn: false }, first + rest + 1)).toBe("fight");
    expect(game.taught).toEqual([]);
  });
});

describe("the page of help", () => {
  it("has every lesson under a heading, in one place", () => {
    const listed = chaptersOf(LESSON_IDS).flatMap((c) => c.lessons.map((l) => l.id));
    expect([...listed].sort()).toEqual([...LESSON_IDS].sort());
    expect(chaptersOf(["sail", "hub"]).map((c) => c.lessons.length)).toEqual([1, 1]);
  });

  it("has every key, at sea and in a fight", () => {
    const [sea, fight] = ALL_KEYS.map(({ keys }) => keys.map(([key]) => key));
    expect(sea).toEqual(expect.arrayContaining(["W / S", "M", "L", "Esc"]));
    expect(fight).toEqual(expect.arrayContaining(["Q / E", "T", "0", "L"]));
  });
});

describe("the keys in a lesson", () => {
  it("are ones that do something where the lesson is given, and that can be moved", () => {
    for (const { lessons } of chaptersOf(LESSON_IDS))
      for (const { text, set, id } of lessons)
        for (const [, key = ""] of text.matchAll(/\(([A-Z\d])\)/g)) {
          const code = /\d/.test(key) ? `Digit${key}` : `Key${key}`;
          expect(Object.keys(ACTIONS[set]), `${id} (${key})`).toContain(code);
        }
  });
});

describe("the lessons themselves", () => {
  it("puts the first crossing and the dangers beyond home in Help", () => {
    expect(LESSONS.depths.text).toMatch(/cutter.*skiff.*engine/i);
    expect(LESSONS.guards.text).not.toMatch(/near the middle|at the rim/);
    for (const id of ["goal", "boarding", "storms"] as const)
      expect(LESSONS[id].text).toMatch(/voyage|away from home|beyond|outside/i);
  });

  it.each(LESSON_IDS)("%s is a title and one to three sentences", (id) => {
    const { title, text }: Lesson = LESSONS[id];
    expect(title.length).toBeLessThan(32);
    expect(text.match(/[.?!](?= |$)/g)?.length).toBeLessThanOrEqual(3);
    expect(text.length).toBeLessThan(330);
    expect(text).not.toMatch(/undefined|NaN/);
  });

  it("says where the workshop's parts are without a left or a right, which they haven't when stacked", () => {
    expect(LESSONS.home.text).toMatch(/stores are at the top/);
    expect(LESSONS.home.text).not.toMatch(/\b(left|right)\b/);
  });

  it("says all three goals before anything is won", () => {
    expect(LESSONS.goal.text).toMatch(/muskets.*islands.*planet/s);
  });
});
