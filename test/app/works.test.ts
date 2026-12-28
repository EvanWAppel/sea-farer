import { describe, expect, it } from "vitest";
import { briefly, goesWithLast, joinedNotes, passTurn } from "../../src/app/company";
import { logLines } from "../../src/app/log";
import { lookAround, ordersFor, placesIn, planLines, reachNow } from "../../src/app/orders";
import { type Scene, type Shown, sceneOf } from "../../src/app/replay";
import { Session } from "../../src/app/session";
import { sentLine } from "../../src/app/talking";
import { worksIn } from "../../src/app/works";
import { FOUGHT } from "../../src/content/fight-words";
import { AT_WORKS, WARDENS } from "../../src/content/hub-words";
import { hexDistance } from "../../src/sim/hex";
import { goDown } from "../../src/sim/hub";
import type { Battle, BattleAct, Game, GameEvent } from "../../src/sim/state";
import { crowd } from "../helpers/company";
import { ofType } from "../helpers/game";
import { below, hubGame, MIDDLE } from "../helpers/hub";

const BESIDE = { at: { q: 0, r: -2 }, facing: 0 } as const;
const OFF = { at: { q: 0, r: -4 }, facing: 0 } as const;
const one = (mine: object = {}, rest: Partial<Battle> = {}) =>
  below([{ fighter: { at: { q: 0, r: 3 } } }], [], { fighter: { ...BESIDE, ...mine } }, rest);
const two = (rest: Partial<Battle> = {}) =>
  below(
    [{ fighter: { at: { q: 0, r: 3 } } }],
    [{ fighter: { at: { q: 3, r: -3 } } }],
    { fighter: BESIDE },
    rest,
  );
const orderIn = (game: Game, id: string) => ordersFor(game, sceneOf(game)).find((o) => o.id === id);
const texts = (scene: Scene) => logLines(scene).map((l) => l.text);
const act = (session: Session, what: BattleAct) => session.order({ type: "battle", act: what });

describe("the order to work on the machine", () => {
  it("is there beside it, with a key nothing else has, and says how far along that would be", () => {
    const game = one();
    const order = orderIn(game, "tend");
    expect(order).toMatchObject({ can: true, act: { do: "tend" }, says: AT_WORKS.tendDoes(1, 6) });
    const keys = ordersFor(game, sceneOf(game)).map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("says that the last of it is the last", () => {
    const game = one();
    Object.assign(game.battle?.works ?? {}, { done: 5 });
    expect(orderIn(game, "tend")?.says).toContain("settles it");
  });

  it("can't be given from farther off, or twice a turn, and says why", () => {
    expect(orderIn(one(OFF), "tend")).toMatchObject({ can: false, says: AT_WORKS.apart });
    expect(orderIn(one({ acted: true }), "tend")).toMatchObject({
      can: false,
      says: "One action a turn",
    });
  });

  it("is for a captain's ship as well", () => {
    const game = two({ turn: 2 });
    expect(orderIn(game, "tend")).toMatchObject({ can: false, says: AT_WORKS.apart });
    Object.assign(game.battle?.fighters[2] ?? {}, { at: { q: 2, r: -2 } });
    expect(orderIn(game, "tend")?.can).toBe(true);
  });

  it("is in no other fight", () => {
    const game = crowd([{}], [{}]);
    expect(orderIn(game, "tend")).toBeUndefined();
    expect(worksIn(sceneOf(game))).toBeNull();
    expect(lookAround(sceneOf(game))).not.toContain("machine");
  });
});

describe("a warden, to whoever is aiming at it", () => {
  it("has nobody aboard to fire at or board, and says so", () => {
    const game = one({ at: { q: 0, r: 4 } });
    expect(orderIn(game, "crew")).toMatchObject({ can: false, says: AT_WORKS.noCrew });
    expect(orderIn(game, "board")).toMatchObject({ can: false, says: AT_WORKS.noCrew });
    expect(orderIn(game, "rig")?.can).toBe(true);
    const ship = sceneOf(game).fighters[1] as Shown;
    expect(briefly(ship)).toContain("nobody aboard");
  });
});

describe("what the machine is about to do", () => {
  it("says when it next moves everybody, and who would go where", () => {
    const scene = sceneOf(one({}, { round: 2 }));
    const works = worksIn(scene);
    expect(works).toMatchObject({ isSoon: true, done: 0, needs: 6 });
    expect(works?.pushes).toContain("as this round ends");
    expect(works?.moves).toHaveLength(2);
    for (const { from, to } of works?.moves ?? [])
      expect(hexDistance(to, MIDDLE)).toBe(hexDistance(from, MIDDLE) + 1);
    const next = worksIn(sceneOf(one({}, { round: 1 })));
    expect(next).toMatchObject({ isSoon: false });
    expect(next?.pushes).toContain("as the next round ends");
  });

  it("reckons with where a ship is thinking of going", () => {
    const scene = sceneOf(one());
    const at = { q: 0, r: -5 };
    const mine = worksIn(scene, { who: 0, at })?.moves.find((m) => m.who === 0);
    expect(mine).toEqual({ who: 0, from: at, to: { q: 0, r: -6 } });
    expect(scene.fighters[0]?.at).toEqual(BESIDE.at);
  });

  it("is all told in words, for whoever can't see the map", () => {
    const said = lookAround(sceneOf(one({}, { round: 2 })));
    expect(said).toContain(AT_WORKS.around.beside);
    expect(said).toContain("0 of 6 done");
    expect(said).toMatch(/as this round ends: you go [a-z-]+ and the .+ goes [a-z-]+\./);
    const company = lookAround(sceneOf(two()), 2);
    expect(company).toContain("The machine is 2 lengths away to the");
  });

  it("is no reason to say that somebody will go who can't", () => {
    const game = one({ at: { q: 0, r: -8 } });
    expect(worksIn(sceneOf(game))?.moves.map((m) => m.who)).toEqual([1]);
  });
});

describe("thinking of sailing somewhere", () => {
  it("says when that is beside the machine, unless there is nothing left to do there", () => {
    const game = one({ at: { q: 0, r: -3 }, facing: 1, moves: 3, most: 3 });
    const beside = placesIn(reachNow(game)).find((p) => hexDistance(p.at, MIDDLE) === 2);
    const away = placesIn(reachNow(game)).find((p) => hexDistance(p.at, MIDDLE) > 2);
    if (!beside || !away) throw new Error("nowhere to go");
    const lines = (place: typeof beside) => {
      const [way] = place.ways;
      if (!way) throw new Error("no way there");
      return planLines(game, sceneOf(game), { place, way, pinned: false });
    };
    expect(lines(beside)).toContain(AT_WORKS.beside);
    expect(lines(away)).not.toContain(AT_WORKS.beside);
    Object.assign(game.battle?.fighters[0] ?? {}, { acted: true });
    expect(lines(beside)).not.toContain(AT_WORKS.beside);
  });
});

describe("playing it back", () => {
  it("shows the work as it is done, and the ships as they are moved", () => {
    const session = new Session(one({}, { round: 2 }));
    act(session, { do: "tend" });
    session.showRest();
    expect(session.scene?.works?.done).toBe(1);
    expect(texts(session.scene as Scene)).toContain("You work on the machine: 1 of 6.");
    act(session, { do: "end" });
    // The picture is behind: nobody has been moved yet, on the page.
    expect(session.scene?.fighters[0]?.at).toEqual(BESIDE.at);
    session.showRest();
    expect(session.scene?.fighters[0]?.at).toEqual({ q: 0, r: -3 });
    expect(texts(session.scene as Scene)).toContain("The machine moves you along.");
  });

  it("keeps the picture's machine apart from the real one", () => {
    const game = one();
    const scene = sceneOf(game);
    Object.assign(game.battle?.works ?? {}, { done: 3 });
    expect(scene.works?.done).toBe(0);
  });

  it("moves everybody at once in company, and says it once", () => {
    const scene = sceneOf(two());
    const push = (who: number) => ({
      what: "pushed" as const,
      who,
      from: { q: 0, r: 0 },
      to: { q: 0, r: 1 },
    });
    scene.log = [push(0)] as Scene["log"];
    expect(goesWithLast(scene, push(1) as Scene["log"][number])).toBe(true);
    scene.log.push(push(1) as Scene["log"][number], push(2) as Scene["log"][number]);
    expect(texts(scene)).toHaveLength(1);
  });

  it("gives the turn to a captain who does some of the work", () => {
    const scene = sceneOf(two());
    passTurn(scene, [{ what: "tended", who: 2, done: 1, needs: 7 }]);
    expect(scene.turn).toBe(2);
  });

  it("ends when the work does, and says so", () => {
    const game = one();
    Object.assign(game.battle?.works ?? {}, { done: 5 });
    const session = new Session(game);
    act(session, { do: "tend" });
    session.showRest();
    expect(session.ended).toBe("tended");
    expect(session.game.hub.stage).toBe("asking");
    // It has nobody left to move along.
    expect(worksIn(session.scene as Scene)).toMatchObject({ done: 6, pushes: null, moves: [] });
  });
});

describe("with every warden out of it", () => {
  it("has nothing more to say of what is left to do, or of moving anybody", () => {
    const game = one();
    Object.assign(game.battle?.fighters[1] ?? {}, { out: "sunk" });
    expect(worksIn(sceneOf(game))).toMatchObject({
      progress: AT_WORKS.settled,
      pushes: null,
      isSoon: false,
      moves: [],
    });
  });

  it("nobody aboard them ducks", () => {
    const scene = sceneOf(one());
    scene.log.push({ what: "braced", who: 1 } as never);
    expect(texts(scene).at(-1)).toBe(FOUGHT.braced.built(scene.fighters[1]?.name as string));
  });
});

describe("going down, on the page", () => {
  const joined = (game: Game) => {
    const events: GameEvent[] = goDown(game);
    const [first] = ofType(events, "battle-joined");
    if (!first) throw new Error("no fight");
    return first;
  };

  it("says whose ships they are, though it is the player who starts it", () => {
    const game = hubGame();
    expect(sentLine(game, joined(game))).toMatch(/has sent its best/);
  });

  it("introduces what keeps the machine, and says why there is more than one", () => {
    const game = hubGame(2, { cleared: true });
    const line = sentLine(game, joined(game));
    expect(line).toBe(AT_WORKS.met);
    const notes = joinedNotes(game, sceneOf(game), []);
    expect(JSON.stringify(notes[0])).toContain(AT_WORKS.another(WARDENS[1]));
  });
});
