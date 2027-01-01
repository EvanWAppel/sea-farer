import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import {
  bedOf,
  type Cue,
  changes,
  choose,
  cuesFor,
  type Happening,
  isStill,
  type Look,
  lookAt,
  moodOf,
  ofNote,
  workNow,
} from "../../src/app/sounds";
import { DESK, SOUNDS, type SoundId } from "../../src/content/sounds";
import { DISC, HULL } from "../../src/content/tuning";
import type { Command, Game, GameEvent } from "../../src/sim/game";
import type { BattleNote } from "../../src/sim/state";
import { hex, meetAtSea, setBattle } from "../helpers/battle";
import { addHazard, outThere } from "../helpers/edge";
import { anchorAt, anchorHome, gameAt, openSea, siteOf } from "../helpers/game";

beforeEach(() => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const atSea = () => openSea(gameAt({ x: 3000, y: 0 }));
const names = (cues: readonly Cue[]): SoundId[] => cues.map((c) => c.sound);
const event = (e: GameEvent, session = new Session(atSea())) =>
  names(cuesFor({ what: "event", event: e }, session));

/** What the page would play for something done to a session. */
function heard(session: Session, act: () => void): SoundId[] {
  const all: Happening[] = [];
  const was = lookAt(session);
  session.hear = (h) => all.push(h);
  act();
  session.hear = null;
  const cues = all.flatMap((h) => cuesFor(h, session));
  return names(choose([...cues, ...changes(was, lookAt(session))]));
}
const ordered = (game: Game, ...commands: Command[]) => {
  const session = new Session(game);
  return heard(session, () => {
    for (const c of commands) session.order(c);
  });
};

/** A fight with the player to move and somebody right alongside. */
function fight(): Session {
  const game = meetAtSea({ hands: 6 });
  setBattle(game, { at: hex(0, 0), facing: 0 }, { at: hex(1, 0), facing: 3 });
  return new Session(game);
}

describe("what is heard of an order", () => {
  it("sails and anchor, which is one sound and not two", () => {
    expect(ordered(atSea(), { type: "sail", set: 2 })).toEqual(["sail-up"]);
    const under = atSea();
    under.ship.sail = 2;
    expect(ordered(under, { type: "sail", set: 1 })).toEqual(["sail-down"]);
    under.ship.sail = 1;
    expect(ordered(under, { type: "anchor", down: true })).toEqual(["anchor-down"]);
    const down = atSea();
    down.ship.anchored = true;
    expect(ordered(down, { type: "anchor", down: false })).toEqual(["anchor-up"]);
  });

  it("nothing, if nothing came of it", () => {
    expect(ordered(atSea(), { type: "sail", set: 0 })).toEqual([]);
    expect(ordered(atSea(), { type: "rudder", to: 1 })).toEqual([]);
  });

  it("a refusal, without the sound of the notice that says why", () => {
    expect(ordered(atSea(), { type: "work", on: true })).toEqual(["refused"]);
  });

  it("goods put ashore", () => {
    const game = gameAt({ x: 0, y: 0 });
    anchorHome(game);
    game.ship.hold.timber = 5;
    const session = new Session(game);
    session.held = true;
    const store = () => session.order({ type: "store", good: "timber", amount: 3 });
    expect(heard(session, store)).toEqual(["goods"]);
  });

  it("somebody alongside", () => {
    const game = meetAtSea();
    const id = game.boats[0]?.id ?? -1;
    expect(ordered(game, { type: "hail", boat: id })).toEqual(["meeting"]);
  });
});

describe("what is heard to have changed", () => {
  const usual = lookAt(new Session(atSea()));
  const turned = (some: Partial<Look>, was: Partial<Look> = {}) =>
    names(changes({ ...usual, ...was }, { ...usual, ...was, ...some }));

  it.each<[string, Partial<Look>, Partial<Look>, SoundId[]]>([
    ["nothing", {}, {}, []],
    ["a fight", { fighting: true }, {}, ["battle"]],
    ["the end of one", { fighting: false }, { fighting: true }, []],
    ["a card", { card: "bottle" }, {}, ["card"]],
    ["its answer, on the same card", { card: "bottle" }, { card: "bottle" }, []],
    ["the hub opening", { page: "opening" }, {}, ["hub-opens"]],
    ["the machine's question", { page: "question" }, {}, ["hub-asks"]],
    ["the end", { page: "epilogue" }, {}, ["won"]],
    ["an envoy", { waiting: "bureau 40" }, {}, ["envoy"]],
    ["an envoy who has gone", { waiting: null }, { waiting: "bureau 40" }, []],
    ["something more on the queue", { jobs: 2 }, { jobs: 1 }, ["hammer"]],
    ["something off it", { jobs: 1 }, { jobs: 2 }, []],
    ["a patch", { hull: 60 }, { hull: 40 }, ["hammer"]],
    ["mending by itself, a little at a time", { hull: 40.2 }, { hull: 40 }, []],
    ["coin coming in", { coin: 40 }, { coin: 30 }, ["coin"]],
    ["wages going out", { coin: 20 }, { coin: 30 }, []],
    ["coin spent", { coin: 20, dealing: true }, { coin: 30, dealing: true }, ["coin"]],
    ["part of a coin", { coin: 30.6 }, { coin: 30.2 }, []],
    ["a load aboard", { hold: 6 }, { hold: 5 }, ["goods"]],
    ["dinner", { hold: 4 }, { hold: 5 }, []],
  ])("%s", (_, now, was, sounds) => {
    expect(turned(now, was)).toEqual(sounds);
  });
});

describe("what is heard of news", () => {
  it("an ordinary notice and an alarming one, plainly different", () => {
    const session = new Session(atSea());
    expect(heard(session, () => session.notify("Something."))).toEqual(["notice"]);
    const bad = () => session.notify("Something bad.", 1000, { urgent: true });
    expect(heard(session, bad)).toEqual(["alarm"]);
  });

  it.each<[GameEvent, SoundId[]]>([
    [{ type: "aground", island: 0, damage: 0 }, ["bump"]],
    [{ type: "aground", island: 0, damage: 20 }, ["aground"]],
    [{ type: "site-mood", site: 0, mood: 0 }, []],
    [{ type: "site-mood", site: 0, mood: 1 }, ["noticed"]],
    [{ type: "site-mood", site: 0, mood: 2 }, ["uneasy"]],
    [{ type: "beast-seen", beast: "hush" }, ["hush"]],
    [{ type: "beast-seen", beast: "follower" }, ["follower"]],
    [{ type: "beast-seen", beast: "visitor" }, ["visitor"]],
    [{ type: "terms", power: "bureau", kind: "war", by: "them" }, ["war"]],
    [{ type: "terms", power: "bureau", kind: "truce", by: "them" }, ["agreed"]],
    [{ type: "answered", power: "bureau", to: "truce", yes: false }, ["refused"]],
    [{ type: "spoils", choose: "sink", boat: 1 }, ["sinking"]],
    [{ type: "job-done", recipe: "planks" }, ["done"]],
    [{ type: "level", level: 2 }, ["level"]],
  ])("%j", (e, sounds) => expect(event(e)).toEqual(sounds));

  it("each hazard has its own", () => {
    const game = outThere();
    addHazard(game, "wave");
    addHazard(game, "light");
    addHazard(game, "engine");
    const session = new Session(game);
    const seen = [0, 1, 2].flatMap((hazard) => event({ type: "hazard-seen", hazard }, session));
    expect(seen).toEqual(["wave", "scorch", "tide"]);
  });

  it("waits for the fight to be over, like the words", () => {
    const found: GameEvent = { type: "found-gadget", gear: "engine" };
    expect(event(found)).toEqual(["find"]);
    expect(event(found, fight())).toEqual([]);
    const terms: GameEvent = { type: "terms", power: "bureau", kind: "war", by: "them" };
    expect(event(terms)).toEqual(["war"]);
    expect(event(terms, fight())).toEqual([]);
  });

  it.each<[GameEvent, SoundId]>([
    [{ type: "raid-coming", island: 3, days: 1, strength: 4 }, "raid-coming"],
    [{ type: "raid", island: 3, held: true, hands: 0, lost: {} }, "raid"],
    [{ type: "claimed", island: 3, how: "outpost" }, "claimed"],
    [{ type: "holding-lost", island: 3, why: "revolt" }, "island-lost"],
    [{ type: "region-won", region: 1 }, "region-won"],
    [{ type: "region-lost", region: 1 }, "region-lost"],
    [{ type: "built", island: 3, building: "fort" }, "done"],
    [{ type: "holding-lost", island: 3, why: null }, "notice"],
    [{ type: "holding-hungry", island: 3 }, "alarm"],
  ])("news of the islands with its notice, and not before: %j", (e, sound) => {
    expect(event(e)).toEqual([]);
    const news = { kind: "x", events: [e] } as never;
    const notice = { id: 1, text: "", left: 1, news, urgent: true };
    const urgent = sound !== "notice";
    const session = new Session(atSea());
    expect(names(cuesFor({ what: "notice", notice: { ...notice, urgent } }, session))).toEqual([
      sound,
    ]);
  });
});

describe("what is heard of a fight", () => {
  const { scene } = fight();
  if (!scene) throw new Error("no fight");
  const fired = { what: "fired", who: 0, at: 1, aim: "hull", shots: 3, hits: 1, lost: 4 } as const;
  const [from, to] = [hex(0, 0), hex(1, 0)];

  it.each<[BattleNote, SoundId[]]>([
    [{ ...fired, by: "guns" }, ["guns", "hit-hull"]],
    [{ ...fired, by: "chaser", aim: "rig" }, ["chaser", "hit-rig"]],
    [{ ...fired, aim: "crew" }, ["musket", "hit-crew"]],
    [{ ...fired, hits: 0, lost: 0 }, ["musket", "miss"]],
    [{ what: "boarded", who: 0, at: 1, won: true, lost: 1, felled: 2 }, ["boarding"]],
    [{ what: "mended", who: 0, part: "hull", by: 5 }, ["hammer"]],
    [{ what: "braced", who: 1 }, ["brace"]],
    [{ what: "sank", who: 1 }, ["sinking"]],
    [{ what: "struck", who: 1 }, ["struck"]],
    [{ what: "struck", who: 0 }, ["beaten"]],
    [{ what: "fled", who: 1 }, ["fled"]],
    [{ what: "moved", who: 1, from, to, facing: 0 }, ["way"]],
    [{ what: "tended", who: 0, done: 1, needs: 4 }, ["machine"]],
    [{ what: "tended", who: 0, done: 4, needs: 4 }, ["machine-done"]],
    [{ what: "pushed", who: 0, from, to }, ["machine-push"]],
    [{ what: "round", round: 3 }, []],
  ])("%j", (note, sounds) => expect(names(ofNote(note, scene))).toEqual(sounds));

  it("a shot is heard before it lands", () => {
    const [shot, hit] = ofNote(fired, scene);
    expect(hit?.after ?? 0).toBeGreaterThan(shot?.after ?? 0);
  });

  it("their turn is heard a note at a time, as it is shown", () => {
    const session = fight();
    const first = heard(session, () => session.order({ type: "battle", act: { do: "end" } }));
    expect(session.pending.length).toBeGreaterThan(0);
    expect(first).toContain("musket");
    const all: SoundId[] = [];
    while (session.pending.length > 0) {
      const [next] = session.pending;
      const sounds = heard(session, () => session.showNext());
      if (next && session.scene) expect(sounds).toEqual(names(choose(ofNote(next, session.scene))));
      all.push(...sounds);
    }
    expect(all.length).toBeGreaterThan(0);
  });

  it("your own shot is heard at once", () => {
    const session = fight();
    const fire = () => session.order({ type: "battle", act: { do: "fire", at: 1, aim: "crew" } });
    expect(heard(session, fire)).toContain("musket");
  });
});

describe("with a lot going on", () => {
  const all = (...sounds: SoundId[]) => names(choose(sounds.map((sound) => ({ sound }))));

  it("the few things that matter most are heard, in the order they came", () => {
    const sounds = all("way", "musket", "goods", "guns", "coin", "hit-hull");
    expect(sounds).toEqual(["musket", "guns", "hit-hull"]);
    expect(sounds.length).toBeLessThanOrEqual(DESK.together);
  });
  it("once each, and one after another", () => {
    expect(all("musket", "musket")).toEqual(["musket"]);
    // The card about a level says as much as the notice does.
    expect(all("level", "notice")).toEqual(["level"]);
    const [a, b] = choose([{ sound: "musket" }, { sound: "miss" }]);
    expect(b?.after).toBeGreaterThan(a?.after ?? 0);
  });
  it("a notice is not heard as well as what it is about", () => {
    expect(all("find", "notice")).toEqual(["find"]);
    expect(all("notice", "alarm")).toEqual(["alarm"]);
    expect(all("aground", "alarm")).toEqual(["aground"]);
    expect(all("coin", "notice")).toEqual(["coin", "notice"]);
    // Something small doesn't hide that something is wrong.
    expect(all("goods", "alarm")).toEqual(["goods", "alarm"]);
    expect(all("find", "alarm")).toEqual(["find", "alarm"]);
  });
  it("nobody hears the small change while a ship goes down", () => {
    expect(all("coin", "anchor-down", "sinking")).toEqual(["sinking"]);
  });
  it("everything there is a sound for that says something is wrong outranks a notice", () => {
    for (const id of ["alarm", "raid-coming", "uneasy", "war", "aground"] as const)
      expect(SOUNDS[id].rank).toBeGreaterThan(SOUNDS.notice.rank);
  });
});

describe("the sea", () => {
  const bed = (game: Game) => bedOf(new Session(game));

  it("is louder in a wind, and quieter at anchor and in port", () => {
    const game = gameAt({ x: 0, y: 0 });
    anchorHome(game);
    const port = bed(game);
    game.ship.anchored = false;
    const open = bed(game);
    expect(port.sea.level).toBeLessThan(open.sea.level * 0.7);
    expect(port.quay.level).toBeGreaterThan(0.5);
    expect(open.quay.level).toBe(0);
  });

  it("has more wind in it with the sails up, and water going by with the ship's speed", () => {
    const game = atSea();
    const still = bed(game);
    Object.assign(game.ship, { sail: 2, speed: 90 });
    const under = bed(game);
    expect(under.wind.level).toBeGreaterThan(still.wind.level);
    expect(still.hull.level).toBe(0);
    expect(under.hull.level).toBeGreaterThan(0.4);
  });

  it("roars more the nearer the rim is", () => {
    const at = (share: number) =>
      bed(openSea(gameAt({ x: 0, y: DISC.radius - 16800 * (1 - share) }))).rim.level;
    expect(at(0.3)).toBe(0);
    expect(at(0.7)).toBeLessThan(0.05);
    expect(at(0.88)).toBeGreaterThan(at(0.75));
    expect(at(0.93)).toBeGreaterThan(at(0.88));
    expect(at(0.99)).toBeGreaterThan(0.8);
  });

  it.each(["wave", "light", "engine"] as const)("a %s is heard within its reach", (kind) => {
    const level = (off: number) => {
      const game = outThere();
      addHazard(game, kind, off, 0, { phase: 0.25 });
      return bed(game)[kind].level;
    };
    expect(level(2000)).toBe(0);
    expect(level(500)).toBeGreaterThan(0);
    expect(level(200)).toBeGreaterThan(level(700));
  });

  it("in a fight, has the fight's wind", () => {
    const session = fight();
    const strong = bedOf(session).wind.level;
    if (session.scene) session.scene.wind.strength = 0.2;
    expect(bedOf(session).wind.level).toBeLessThan(strong);
  });
});

describe("time standing still", () => {
  it("with the game paused, or something open", () => {
    const session = new Session(atSea());
    expect(isStill(session)).toBe(false);
    session.paused = true;
    expect(isStill(session)).toBe(true);
    session.paused = false;
    session.held = true;
    expect(isStill(session)).toBe(true);
  });

  it("not in a fight, unless the menu is over it", () => {
    const session = fight();
    session.paused = true;
    expect(isStill(session)).toBe(false);
    session.held = true;
    expect(isStill(session)).toBe(true);
  });

  it("nobody is heard at work then", () => {
    const game = gameAt({ x: 0, y: 0 });
    const site = siteOf(game, "ore");
    anchorAt(game, site);
    game.work = { site: site.id, progress: 0 };
    const session = new Session(game);
    expect(workNow(session)).toBe("ore");
    session.paused = true;
    expect(workNow(session)).toBeNull();
  });
});

describe("the mood of the music", () => {
  const mood = (game: Game) => moodOf(new Session(game));

  it("goes by the ring and the time of day", () => {
    expect(mood(outThere("easy"))).toEqual({ mode: "easy", temper: "day" });
    const night = outThere("hard");
    night.tick = 7200 * 0.8;
    expect(mood(night)).toEqual({ mode: "hard", temper: "night" });
  });

  it("knows danger: the rim, a holed ship, somebody in pursuit", () => {
    const game = atSea();
    game.ship.hull = HULL.holed - 1;
    expect(mood(game).temper).toBe("danger");
    const chased = meetAtSea();
    for (const boat of chased.boats) boat.mood = "chasing";
    expect(mood(chased).temper).toBe("danger");
    const near = new Session(atSea());
    near.adrift = "The rim is close.";
    expect(moodOf(near).temper).toBe("danger");
  });

  it("and a fight before anything else", () => expect(moodOf(fight()).temper).toBe("fight"));
});
