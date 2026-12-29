import { describe, expect, it } from "vitest";
import { FIELD } from "../../src/content/battle";
import { GADGET_IDS } from "../../src/content/fittings";
import type { Gear } from "../../src/content/goods";
import { ANSWER_IDS, ANSWERS, CONTEST, WIN } from "../../src/content/hub";
import { HULLS } from "../../src/content/hulls";
import { POWER_IDS, type PowerId, TREATY } from "../../src/content/powers";
import { findFault } from "../../src/sim/faults";
import { fieldBelow } from "../../src/sim/field";
import { type Game, obey, step } from "../../src/sim/game";
import { hubIsland, passHub, regionsHeld, whoWaits } from "../../src/sim/hub";
import { powerOf } from "../../src/sim/powers";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Fighter, type GameEvent, ticksIn } from "../../src/sim/state";
import { strengthNow, strengthOf } from "../../src/sim/strength";
import { agreed, atWar, foes, neighbours, viewOf } from "../helpers/dealings";
import { addBoat } from "../helpers/fight";
import { anchorBy, ofType, run } from "../helpers/game";
import { control, farFrom, hubGame, settleBy } from "../helpers/hub";

const [BUREAU, COMPANY, UNMOORED, ATTENDANTS] = POWER_IDS as unknown as [
  PowerId,
  PowerId,
  PowerId,
  PowerId,
];
const why = (events: GameEvent[]) => ofType(events, "refused").map((e) => e.why);
const goDown = (game: Game) => obey(game, { type: "go-down" });
const flags = (game: Game) =>
  (game.battle?.fighters ?? [])
    .filter((f) => f.side === "them")
    .map((f) => game.boats.find((b) => b.id === f.boat)?.flag);
const kinds = (game: Game) =>
  (game.battle?.fighters ?? [])
    .filter((f) => f.side === "them")
    .map((f) => game.boats.find((b) => b.id === f.boat)?.kind);

/** To the next time slow things are worked out. */
const tick = (game: Game) => run(game, 15);

describe("the hub opens", () => {
  it("and the game knows when, until somebody has been down", () => {
    const game = neighbours();
    control(game, WIN.regions);
    tick(game);
    expect(game.hub).toMatchObject({ stage: "open", ready: game.tick, tries: 0 });
    expect(findFault(JSON.parse(JSON.stringify(game)))).toBeNull();
  });

  it("once the player controls enough regions, and not one sooner", () => {
    const game = neighbours();
    control(game, WIN.regions - 1);
    expect(regionsHeld(game)).toBe(WIN.regions - 1);
    expect(ofType(tick(game), "hub-open")).toEqual([]);
    expect(game.hub.stage).toBe("sealed");
    control(game, WIN.regions);
    expect(ofType(tick(game), "hub-open")).toHaveLength(1);
    expect(game.hub.stage).toBe("open");
  });

  it("for good, and says so once", () => {
    const game = neighbours();
    control(game, WIN.regions);
    tick(game);
    game.holdings = [];
    expect(ofType(tick(game), "hub-open")).toEqual([]);
    expect(game.hub.stage).toBe("open");
  });

  it("to the alarm of everybody still about who has no pact with the player", () => {
    const game = neighbours();
    control(game, WIN.regions);
    agreed(game, BUREAU, { kind: "pact" });
    atWar(game, UNMOORED);
    game.domains = game.domains.filter((d) => d.by !== ATTENDANTS);
    // Being at war with one of the alarmed makes nobody think better of the player.
    foes(game, COMPANY, BUREAU);
    game.powers.forEach((p) => {
      p.view = 50;
    });
    const [event] = ofType(tick(game), "hub-open");
    expect(event?.alarmed).toEqual([COMPANY, UNMOORED]);
    const changed = POWER_IDS.map((id) => Math.round(viewOf(game, id)));
    expect(changed).toEqual([50, 50 + CONTEST.alarm, 50 + CONTEST.alarm, 50]);
  });
});

describe("going down", () => {
  it("takes a hub that is open, a ship at anchor beside it, a weapon, and some patience", () => {
    const refused = (change: (game: Game) => void) => {
      const game = hubGame();
      change(game);
      const events = goDown(game);
      expect(game.battle).toBeNull();
      expect(game.hub.tries).toBe(0);
      return why(events);
    };
    expect(refused((g) => Object.assign(g.hub, { stage: "sealed" }))).toEqual(["sealed"]);
    expect(refused((g) => Object.assign(g.hub, { ready: g.tick + 1 }))).toEqual(["too-soon"]);
    expect(refused((g) => Object.assign(g.ship, { anchored: false }))).toEqual(["too-far"]);
    expect(refused((g) => Object.assign(g.ship, { x: g.ship.x + 400 }))).toEqual(["too-far"]);
    expect(refused((g) => Object.assign(g.ship, { gear: [] }))).toEqual(["unarmed"]);
    const answered = { stage: "settled", answer: "keep", settled: 0 };
    expect(refused((g) => Object.assign(g.hub, answered))).toEqual(["not-now"]);
    const game = hubGame();
    game.hub.ready = game.tick;
    goDown(game);
    expect(game.battle).not.toBeNull();
  });

  it("is stopped first by the strongest power that is about and has no pact", () => {
    const game = hubGame();
    const strong = (by: PowerId, strength: number) => {
      for (const d of game.domains) if (d.by === by) d.strength = strength;
    };
    strong(BUREAU, 50);
    strong(COMPANY, 40);
    strong(UNMOORED, 30);
    agreed(game, BUREAU, { kind: "pact" });
    expect(whoWaits(game)).toMatchObject({ what: "rivals", power: COMPANY });
    // One that is gone sends nobody, whatever it still has at sea.
    game.domains = game.domains.filter((d) => d.by !== COMPANY);
    expect(whoWaits(game).power).toBe(UNMOORED);
    goDown(game);
    expect(flags(game)).toEqual([UNMOORED]);
    expect(kinds(game)).toEqual(["patrol"]);
    expect(game.hub).toMatchObject({ fight: "rivals", tries: 1 });
    expect(game.battle?.works).toBeUndefined();
    expect(findFault(game)).toBeNull();
  });

  it("is stopped by nobody, if every power has a pact or is gone", () => {
    const game = hubGame();
    for (const id of [BUREAU, COMPANY]) agreed(game, id, { kind: "pact" });
    game.domains = game.domains.filter((d) => d.by === BUREAU || d.by === COMPANY);
    expect(whoWaits(game)).toMatchObject({ what: "machine", power: null });
    goDown(game);
    expect(kinds(game)).toEqual(["warden"]);
    expect(game.hub.fight).toBe("machine");
  });

  it.each([0, 1, 2])("brings out one for each ship of the player's, with %i captains", (n) => {
    const game = hubGame(n);
    const waiting = whoWaits(game);
    expect(waiting.ships).toHaveLength(n + 1);
    const power = waiting.power as PowerId;
    // One that happens to be passing, near enough to join in, stays out of it.
    const passing = addBoat(game, "patrol", { gear: ["muskets"] }, { flag: power });
    goDown(game);
    const { fighters } = game.battle as NonNullable<Game["battle"]>;
    expect(fighters.map((f) => f.side)).toEqual([
      "you",
      ...Array(n + 1).fill("them"),
      ...Array(n).fill("you"),
    ]);
    expect(flags(game)).toEqual(Array(n + 1).fill(power));
    expect(fighters.some((f) => f.boat === passing.id)).toBe(false);
    const strengths = fighters
      .filter((f) => f.side === "them")
      .map((f) => strengthOf(game.boats.find((b) => b.id === f.boat)?.ship as Game["ship"]));
    // Those who were looked at are those who came, each a match for one of the player's.
    expect(strengths).toEqual(waiting.ships.map((s) => strengthOf(s)));
    waiting.yours.forEach((mine, i) => {
      const [least, most] = CONTEST.rivals;
      expect(strengths[i]).toBeGreaterThan(mine * least * 0.95);
      expect(strengths[i]).toBeLessThan(mine * most * 1.05);
    });
    expect(waiting.yours[0]).toBe(strengthNow(game));
    expect(findFault(game)).toBeNull();
  });

  it("a truce only means they are polite about it: they come all the same", () => {
    const game = hubGame();
    for (const id of POWER_IDS) agreed(game, id, { kind: "truce" });
    expect(whoWaits(game).what).toBe("rivals");
  });

  it("meets somebody else each time, and the same ones however often you look", () => {
    const game = hubGame(2);
    const look = (tries: number) => {
      game.hub.tries = tries;
      return JSON.stringify(whoWaits(game).ships);
    };
    expect(look(0)).toBe(look(0));
    expect(new Set([0, 1, 2, 3].map(look)).size).toBeGreaterThan(1);
  });

  it.each([0, 1, 2])("brings out wardens to match all of them, with %i captains", (n) => {
    const { many, each } = CONTEST.wardens[n] as (typeof CONTEST.wardens)[number];
    for (let tries = 0; tries < 12; tries++) {
      const { ships, yours } = whoWaits(hubGame(n, { cleared: true, tries }));
      const all = yours.reduce((a, b) => a + b, 0);
      expect(ships).toHaveLength(many);
      expect(yours).toHaveLength(n + 1);
      for (const ship of ships) {
        expect(strengthOf(ship)).toBeGreaterThan(all * each[0] * 0.9);
        expect(strengthOf(ship)).toBeLessThan(all * each[1] * 1.1);
        // They have never been anywhere to pick up anything odd.
        expect(ship.gear.some((g) => GADGET_IDS.some((id) => id === g))).toBe(false);
      }
    }
  });

  it("starts on the side of it where the player anchored, with room before the wardens", () => {
    const starts = [0, 1, 2, 3].map((quarter) => {
      const game = hubGame(0, { cleared: true });
      const far = Math.hypot(game.ship.x, game.ship.y);
      const way = (quarter * Math.PI) / 2;
      const { places } = fieldBelow(
        { ...game, ship: { ...game.ship, x: far * Math.cos(way), y: far * Math.sin(way) } },
        1,
      );
      const [you, them] = places as [Fighter["at"], Fighter["at"]];
      expect(farFrom(them)).toBe(CONTEST.start);
      expect(farFrom(you)).toBe(CONTEST.start + FIELD.apart);
      return JSON.stringify(you);
    });
    expect(new Set(starts).size).toBe(4);
  });

  it("isn't worth it for what they have aboard", () => {
    const game = hubGame(1);
    goDown(game);
    for (const f of game.battle?.fighters.slice(1, 3) ?? []) {
      const boat = game.boats.find((b) => b.id === f.boat);
      expect(boat?.coin).toBe(0);
      expect(Object.values(boat?.ship.hold ?? { none: 1 }).every((n) => n === 0)).toBe(true);
    }
  });

  it("once they are beaten, they are beaten, whatever becomes of the rest", () => {
    const game = hubGame();
    goDown(game);
    const events = settleBy(game, "won");
    expect(ofType(events, "hub-cleared")).toHaveLength(1);
    expect(game.hub).toMatchObject({ stage: "open", cleared: true, fight: null, ready: 0 });
    // There is no need to wait, only to anchor again.
    anchorBy(game, hubIsland(game));
    goDown(game);
    expect(game.hub.fight).toBe("machine");
    expect(kinds(game)).toEqual(["warden"]);
    settleBy(game, "fled");
    game.hub.ready = 0;
    anchorBy(game, hubIsland(game));
    goDown(game);
    expect(game.hub.fight).toBe("machine");
  });

  it("brings out wardens for the ship and not only for who is in it", () => {
    const against = (ship: Partial<Game["ship"]>) => {
      const game = hubGame(0, { cleared: true });
      Object.assign(game.ship, { kind: "frigate", gear: ["muskets", "guns"], ...ship });
      return whoWaits(game).yours[0] as number;
    };
    const most = HULLS.frigate.maxHands;
    // Leaving people on the beach doesn't make it any easier, but bringing them all is still noticed.
    expect(against({ hands: 16 })).toBeCloseTo(against({ hands: most * CONTEST.crewed }));
    expect(against({ hands: most })).toBeGreaterThan(against({ hands: 16 }));
    // Nor does plate go unnoticed.
    const plated: Gear[] = ["muskets", "guns", "strakes"];
    expect(against({ hands: most, gear: plated })).toBeGreaterThan(against({ hands: most }) * 1.1);
  });

  it("counts how good a captain's crew is, to a power and to the machine", () => {
    const yours = (cleared: boolean, xp: number) => {
      const game = hubGame(1, { cleared });
      if (!cleared) atWar(game, BUREAU);
      for (const boat of game.boats) if (boat.captain !== undefined) boat.ship.xp = xp;
      const { what, yours } = whoWaits(game);
      return { what, me: yours[0] as number, captain: yours[1] as number };
    };
    for (const [cleared, what] of [
      [false, "rivals"],
      [true, "machine"],
    ] as const) {
      const [green, old] = [yours(cleared, 0), yours(cleared, 800)];
      expect(green.what).toBe(what);
      expect(old.me).toBe(green.me);
      expect(old.captain).toBeGreaterThan(green.captain * 1.1);
    }
  });

  it("puts the machine in the middle, the wardens before it, and everybody else before them", () => {
    const game = hubGame(2, { cleared: true });
    goDown(game);
    const { works, land, fighters, drift } = game.battle as NonNullable<Game["battle"]>;
    expect(works).toEqual({ at: { q: 0, r: 0 }, done: 0, needs: CONTEST.needs[2] });
    expect(land).toHaveLength(7);
    expect(drift).toBeNull();
    const far = ({ at }: Fighter) => farFrom(at);
    const [you, ...rest] = fighters as [Fighter, ...Fighter[]];
    const wardens = rest.filter((f) => f.side === "them");
    for (const w of wardens) expect(far(w)).toBeLessThan(far(you));
    expect(far(you)).toBeLessThan(FIELD.radius);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });
});

describe("coming back up", () => {
  it.each(["lost", "fled"] as const)("having %s, it is shut for some days", (how) => {
    const game = hubGame(0, { cleared: true });
    goDown(game);
    const events = settleBy(game, how);
    expect(ofType(events, "hub-shut")).toEqual([{ type: "hub-shut", days: CONTEST.reseals }]);
    expect(game.hub).toMatchObject({ stage: "open", cleared: true, fight: null });
    expect(game.hub.ready).toBe(game.tick + ticksIn(CONTEST.reseals));
    expect(game.losses).toBe(how === "lost" ? 1 : 0);
    // They are never seen anywhere else.
    expect(game.boats.some((b) => b.kind === "warden")).toBe(false);
    expect(findFault(game)).toBeNull();
  });

  it("having settled it, there is a question, and time waits for the answer", () => {
    const game = hubGame(1, { cleared: true });
    goDown(game);
    const events = settleBy(game, "tended");
    expect(ofType(events, "hub-asks")).toHaveLength(1);
    expect(game.hub).toMatchObject({ stage: "asking", answer: null, fight: null });
    expect(game.boats.some((b) => b.kind === "warden")).toBe(false);
    const { tick: now } = game;
    step(game, []);
    expect(game.tick).toBe(now);
    expect(why(obey(game, { type: "anchor", down: false }))).toEqual(["engaged"]);
    expect(findFault(game)).toBeNull();
  });
});

describe("the answer", () => {
  const asked = (change: (game: Game) => void = () => {}) => {
    const game = hubGame();
    game.hub.stage = "asking";
    game.hub.cleared = true;
    change(game);
    return game;
  };

  it.each(ANSWER_IDS)("%s ends it, and play goes on, and it is never asked again", (answer) => {
    const game = asked();
    const events = obey(game, { type: "answer-machine", answer });
    expect(events.at(-1)).toEqual({ type: "won", answer });
    expect(game.hub).toMatchObject({ stage: "settled", answer, settled: game.tick });
    expect(findFault(game)).toBeNull();
    const { tick: now } = game;
    step(game, []);
    expect(game.tick).toBe(now + 1);
    for (const other of ANSWER_IDS)
      expect(why(obey(game, { type: "answer-machine", answer: other }))).toEqual(["not-now"]);
    expect(why(goDown(game))).toEqual(["not-now"]);
    expect(game.hub.answer).toBe(answer);
  });

  it("can't be given before there is a question", () => {
    const game = hubGame();
    expect(why(obey(game, { type: "answer-machine", answer: "keep" }))).toEqual(["not-now"]);
    expect(game.hub.answer).toBeNull();
  });

  it.each(ANSWER_IDS)("%s: pays what it says, as each day comes round", (answer) => {
    const game = asked();
    game.tick += 7;
    obey(game, { type: "answer-machine", answer });
    const settled = game.hub.settled as number;
    // One tick at a time, so that nothing else has the time to cost anything.
    const paid = [0.5, 1, 1.5, 2, 3].map((days) => {
      game.tick = Math.ceil((settled + ticksIn(days)) / 15) * 15 - 1;
      const { coin } = game;
      step(game, []);
      return game.coin - coin;
    });
    const each = answer === "keep" ? ANSWERS.keep.coin : 0;
    expect(paid).toEqual([0, each, 0, each, each]);
  });

  it("carry on: comes to the same however often anybody looks", () => {
    const game = asked();
    game.tick = 100_003;
    obey(game, { type: "answer-machine", answer: "keep" });
    game.holdings = [];
    const before = game.coin;
    for (let i = 0; i < 480 * 3 + 5; i++) {
      game.tick += 15;
      passHub(game, 15 / ticksIn(1));
    }
    expect(game.coin - before).toBe(3 * ANSWERS.keep.coin);
  });

  it("slow down: the sea runs at that share of its speed from then on", () => {
    const game = asked();
    expect(game.world.slack).toBe(1);
    obey(game, { type: "answer-machine", answer: "slow" });
    expect(game.world.slack).toBe(ANSWERS.slow.current);
    expect(parseSave(writeSave(game)).world.slack).toBe(ANSWERS.slow.current);
  });

  it("ask the others: every war is over, and everybody thinks better of the player", () => {
    const game = asked((g) => {
      for (const p of g.powers) p.view = -30;
      atWar(g, BUREAU);
      agreed(g, UNMOORED, { kind: "pact" });
      foes(g, COMPANY, ATTENDANTS);
      foes(g, BUREAU, COMPANY);
    });
    powerOf(game, UNMOORED).toward[BUREAU] = 40;
    const events = obey(game, { type: "answer-machine", answer: "share" });
    // Whoever hated somebody has let it go, or they would be at war again tomorrow. Friends stay friends.
    for (const p of game.powers)
      for (const id of POWER_IDS.filter((other) => other !== p.id))
        expect(p.toward[id]).toBeGreaterThanOrEqual(0);
    expect(powerOf(game, UNMOORED).toward[BUREAU]).toBe(40);
    expect(ofType(events, "powers-peace")).toHaveLength(2);
    expect(game.powers.flatMap((p) => p.wars)).toEqual([]);
    const until = game.tick + ticksIn(TREATY.truce);
    for (const id of [BUREAU, COMPANY, ATTENDANTS])
      expect(powerOf(game, id).terms).toMatchObject({ kind: "truce", until });
    // A pact is worth more than a truce.
    expect(powerOf(game, UNMOORED).terms.kind).toBe("pact");
    expect(POWER_IDS.map((id) => viewOf(game, id))).toEqual(
      Array(4).fill(-30 + ANSWERS.share.view),
    );
    expect(findFault(game)).toBeNull();
  });
});
