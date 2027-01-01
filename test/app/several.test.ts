import { describe, expect, it } from "vitest";
import {
  chasesOf,
  companyLine,
  fatesOf,
  goesWithLast,
  isCompany,
  isHeld,
  joinedNotes,
  joinersAgainst,
  lenderOf,
  paceOf,
  passTurn,
  ruleIn,
  scatter,
  statesOf,
} from "../../src/app/company";
import { logLines } from "../../src/app/log";
import {
  armsFor,
  endDoes,
  endSays,
  firstTarget,
  lookAround,
  nextTarget,
  ordersFor,
  reachNow,
} from "../../src/app/orders";
import { type Scene, type SceneNote, type Shown, sceneOf } from "../../src/app/replay";
import { Session } from "../../src/app/session";
import { lenderFor } from "../../src/app/ships";
import { COMPANY } from "../../src/content/company";
import { TELLING, TOGETHER } from "../../src/content/company-words";
import { BATTLE, SPOILS_WORDS } from "../../src/content/fight-words";
import { obey } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Battle, BattleAct, Game } from "../../src/sim/state";
import { alongside, command } from "../helpers/captains";
import { crowd, type Entry } from "../helpers/company";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { gameAt, openSea } from "../helpers/game";

/** Ships in a crowd: 0 is the player, then theirs, then the captains. */
const two = (theirs: Entry[] = [{}, {}], ours: Entry[] = [{}], mine: Entry = {}) =>
  crowd(theirs, ours, mine);
const three = (theirs: Entry[] = [{}, {}, {}], ours: Entry[] = [{}, {}]) => crowd(theirs, ours);
const turnTo = (game: Game, turn: number): Game => {
  (game.battle as Battle).turn = turn;
  return game;
};
const act = (session: Session, what: BattleAct) => session.order({ type: "battle", act: what });
const ids = (game: Game) => ordersFor(game, sceneOf(game)).map((o) => o.id);
const said = (scene: Scene) => logLines(scene).map((l) => l.text);
const one = (): Game => {
  const game = crowd([{}], []);
  return joinBattle(game, addBoat(game, "pirate"));
};

describe("whose orders they are", () => {
  it("lets the player stop after taking the pirate leader, even with the action spent", () => {
    const game = two([{ fighter: { out: "struck" } }, {}], [], { fighter: { acted: true } });
    const session = new Session(game);
    const stop = ordersFor(game, sceneOf(game)).find((o) => o.id === "stop");
    expect(stop?.can).toBe(true);
    if (!stop) throw Error("missing order");
    act(session, stop.act);
    expect(game.battle?.stage).toBe("spoils");
    expect(game.battle?.fighters.map((f) => f.out)).toEqual([null, "struck", "fled"]);
    expect(session.scene?.stage).toBe("spoils");
  });
  it("keeps earlier prizes when the pirate leader sinks and sends only the rest away", () => {
    const game = two(
      [{ ship: { hull: 0 }, fighter: { out: "sunk" } }, { fighter: { out: "struck" } }, {}],
      [],
    );
    const events = obey(game, { type: "battle", act: { do: "stop" } });
    expect(events).toContainEqual({ type: "battle-over", how: "won" });
    const saved = parseSave(writeSave(game));
    expect(saved.battle?.stage).toBe("spoils");
    expect(saved.battle?.fighters.map((f) => f.out)).toEqual([null, "sunk", "struck", "fled"]);
    obey(saved, { type: "spoils", choose: "release", take: {} });
    expect(saved.battle).toBeNull();
  });

  it("allows the chase to continue and refuses a premature stop or one against patrols", () => {
    const game = two([{}, {}], []);
    const session = new Session(game);
    const stop = () => act(session, { do: "stop" });
    expect(ids(game)).not.toContain("stop");
    stop();
    expect(game.battle?.stage).toBe("fight");
    const leader = game.boats[0];
    const fighter = game.battle?.fighters[1];
    if (!leader || !fighter) throw Error("no leader");
    fighter.out = "sunk";
    leader.kind = "patrol";
    expect(ids(game)).not.toContain("stop");
    stop();
    expect(game.battle?.stage).toBe("fight");
    leader.kind = "pirate";
    expect(ids(game)).toContain("stop");
    act(session, { do: "brace" });
    expect(game.battle?.stage).toBe("fight");
    stop();
    expect(game.battle).toBeNull();
    expect(session.ended).toBe("they-sank");
  });

  it("gives a captain's ship its own reach, arms and chances", () => {
    const game = two([{}, {}], [{ ship: { kind: "brig", hands: 20, gear: ["guns"] } }]);
    expect(armsFor(game, sceneOf(game)).map((a) => a.by)).toEqual(["muskets"]);
    const mine = reachNow(game);
    turnTo(game, 3);
    expect(armsFor(game, sceneOf(game)).map((a) => a.by)).toEqual(["guns"]);
    expect(reachNow(game)).not.toEqual(mine);
  });

  it("offers to leave it to them for a captain, and never for the player", () => {
    const game = two();
    expect(ids(game)).not.toContain("leave");
    expect(ids(game)).not.toContain("always");
    turnTo(game, 3);
    const orders = ordersFor(game, sceneOf(game));
    expect(orders.filter((o) => o.key === "8" || o.key === "9").map((o) => o.act)).toEqual([
      { do: "leave-to-them" },
      { do: "leave-to-them", always: true },
    ]);
  });

  it("says who is next, passing over captains who are left to it", () => {
    const game = three();
    const scene = sceneOf(game);
    const [, , , , first, second] = scene.fighters as Shown[];
    expect(endDoes(scene, () => false)).toBe(TOGETHER.endTo(first?.name ?? ""));
    expect(endDoes(scene, (b) => b === first?.boat)).toBe(TOGETHER.endTo(second?.name ?? ""));
    expect(endDoes(scene, () => true)).toBe(BATTLE.endDoes);
    expect(endDoes({ ...scene, turn: 5 }, () => false)).toBe(BATTLE.endDoes);
  });

  it("says who is next as well as what is unused", () => {
    const scene = sceneOf(three());
    const moves = scene.fighters[0]?.moves ?? 0;
    const next = endDoes(scene, () => false);
    expect(endSays(scene, () => false)).toBe(TOGETHER.endWith(BATTLE.endWith(moves), next));
    (scene.fighters[0] as Shown).moves = 0;
    expect(endSays(scene, () => false)).toBe(next);
    const alone = sceneOf(one());
    const left = alone.fighters[0]?.moves ?? 0;
    expect(endSays(alone, () => false)).toBe(BATTLE.endWith(left));
  });

  it("says a captain with nothing to fire has nothing, and doesn't call them you", () => {
    const game = turnTo(two([{}, {}], [{ ship: { gear: [] } }]), 3);
    const says = ordersFor(game, sceneOf(game)).find((o) => o.id === "rig")?.says;
    expect(says).toBe(TOGETHER.unarmed);
    const mine = two([{}, {}], [{}], { ship: { gear: [] } });
    const own = ordersFor(mine, sceneOf(mine)).find((o) => o.id === "rig")?.says;
    expect(own).toBe(BATTLE.why.unarmed);
  });

  it("only calls the hull safe if nobody left has a gun, whoever is aimed at", () => {
    const hurt = { ship: { hull: 40 } };
    const mends = (theirs: Entry[]) => {
      const game = two(theirs, [{}], hurt);
      return ordersFor(game, sceneOf(game), 1).find((o) => o.id === "mend-hull")?.says;
    };
    const guns: Entry = { ship: { gear: ["guns"] } };
    expect(mends([{}, {}])).toContain(BATTLE.hullSafe);
    expect(mends([{}, guns])).not.toContain(BATTLE.hullSafe);
    expect(mends([{}, { ...guns, fighter: { out: "struck" } }])).toContain(BATTLE.hullSafe);
  });

  it("tells a captain who runs that it is out of it, not that the fight is over", () => {
    const edge = { fighter: { at: { q: 8, r: 0 }, facing: 0 as const } };
    const game = turnTo(two([{}, {}], [edge]), 3);
    const run = ordersFor(game, sceneOf(game)).find((o) => o.id === "run");
    expect(run).toMatchObject({ can: true, says: TOGETHER.runDoes });
  });

  it("gives captains with grapnels in them the chances they have", () => {
    const hooks: Entry = { ship: { gear: ["muskets", "grapnels"] } };
    const beside: Entry = { fighter: { at: { q: 1, r: -2 } } };
    const edge: Entry = { fighter: { at: { q: 8, r: 0 }, facing: 0, moves: 4 } };
    const says = (ours: Entry[]) => {
      const game = two([hooks, {}], ours, edge);
      return [chasesOf(game), ordersFor(game, sceneOf(game)).find((o) => o.id === "run")?.says];
    };
    const { away, hooked } = COMPANY;
    expect(says([beside])).toEqual([[hooked], TOGETHER.runAll("40%", "")]);
    expect(says([beside, {}])).toEqual([[away, hooked], TOGETHER.runAll("85%, 40%", "")]);
  });

  it("says which captains have struck and would be lost, beside the chances of the rest", () => {
    const edge: Entry = { fighter: { at: { q: 8, r: 0 }, facing: 0, moves: 4 } };
    const struck: Entry = { fighter: { out: "struck" } };
    const run = (ours: Entry[]) => {
      const game = two([{}, {}], ours, edge);
      return { game, says: ordersFor(game, sceneOf(game)).find((o) => o.id === "run")?.says };
    };
    expect(run([struck, {}]).says).toBe(TOGETHER.runAll("85%", "Fair Copy"));
    expect(run([struck]).says).toBe(TOGETHER.runAll("", "Fair Copy"));
    expect(run([struck, struck]).says).toContain("Fair Copy and the Second Kettle");
    // One that has already sunk or gone is no reason to stay.
    expect(run([{ fighter: { out: "fled" } }]).says).toBe(BATTLE.runDoes);
    const session = new Session(run([struck]).game);
    act(session, { do: "flee" });
    expect(session.game.captains).toEqual([]);
  });

  it("tells the player what running would leave the captains with", () => {
    // Right at the edge, pointing out.
    const edge = { fighter: { at: { q: 8, r: 0 }, facing: 0 as const, moves: 4 } };
    const game = two([{}, {}], [{}], edge);
    const run = ordersFor(game, sceneOf(game)).find((o) => o.id === "run");
    expect(chasesOf(game)).toEqual([COMPANY.away]);
    expect(run?.can).toBe(true);
    expect(run?.says).toContain(`${COMPANY.away * 100}%`);
  });
});

describe("who is aimed at", () => {
  it("begins with the nearest that something can be done to, not just the nearest", () => {
    // The first is nearer, but dead ahead, where no broadside bears.
    const theirs = [{ fighter: { at: { q: 2, r: 0 } } }, { fighter: { at: { q: 1, r: -3 } } }];
    const game = two(theirs, [{}], {
      ship: { gear: ["guns"] },
      fighter: { at: { q: 0, r: 0 }, facing: 0 },
    });
    const scene = sceneOf(game);
    const canFire = (at: number) => ordersFor(game, scene, at).find((o) => o.id === "rig")?.can;
    const bears = [1, 2].map(canFire);
    expect(bears).toEqual([false, true]);
    expect(firstTarget(game, scene)).toBe(2);
  });

  it("counts boarding as something, for a ship with nothing to fire", () => {
    // Grapnels don't reach past land to the first, and do to the second, which is as near.
    const theirs: Entry[] = [
      { fighter: { at: { q: 2, r: 0 } } },
      { fighter: { at: { q: -2, r: 0 } } },
    ];
    const mine: Entry = { ship: { gear: ["grapnels"] }, fighter: { at: { q: 0, r: 0 } } };
    const game = crowd(theirs, [{}], mine, { land: [{ q: 1, r: 0 }] });
    expect(firstTarget(game, sceneOf(game))).toBe(2);
  });

  it("is said by the map in words, and the rest are only theirs", () => {
    const text = lookAround(sceneOf(two()), 0, 2);
    const { whose, aimed } = TOGETHER.around;
    expect(text).toContain(`Late Heron, ${aimed},`);
    expect(text).toContain(`Civil Apology, ${whose.them},`);
    expect(text).toContain(`Fair Copy, ${whose.you},`);
  });

  it("falls back on the nearest if nothing can be done to anybody", () => {
    const game = two([{ fighter: { at: { q: 6, r: 0 } } }, { fighter: { at: { q: 5, r: 0 } } }]);
    expect(firstTarget(game, sceneOf(game))).toBe(2);
  });

  it("goes round those still in it, and passes over the rest", () => {
    const scene = sceneOf(three([{}, { fighter: { out: "sunk" } }, {}]));
    expect(nextTarget(scene, 1)).toBe(3);
    expect(nextTarget(scene, 3)).toBe(1);
  });

  it("fires at the one that was picked", () => {
    const game = two();
    const fire = ordersFor(game, sceneOf(game), 2).find((o) => o.id === "ship");
    expect(fire?.act).toMatchObject({ do: "fire", at: 2 });
  });
});

describe("how a ship is", () => {
  it("draws whatever a captain sails as the player's, and the rest as what they are", () => {
    const { fighters } = sceneOf(two());
    expect(fighters.map((f) => f.look)).toEqual(["player", "pirate", "pirate", "player"]);
  });

  it("says it is hooked only if somebody with grapnels is alongside", () => {
    const near = { fighter: { at: { q: -1, r: 1 } }, ship: { gear: ["muskets", "grapnels"] } };
    const scene = sceneOf(two([near as Entry, {}]));
    expect(isHeld(scene, 0)).toBe(true);
    expect(statesOf(scene, 0)).toEqual(["hooked"]);
    (scene.fighters[1] as Shown).out = "struck";
    expect(isHeld(scene, 0)).toBe(false);
    expect(statesOf(scene, 1)).toEqual(["struck"]);
  });
});

describe("playing it back", () => {
  const moved = (who: number): SceneNote => ({
    what: "moved",
    who,
    from: { q: 1, r: 0 },
    to: { q: 0, r: 0 },
    facing: 0,
  });
  const drifted = (who: number): SceneNote => ({
    what: "drifted",
    who,
    from: { q: 1, r: 0 },
    to: { q: 0, r: 0 },
  });

  it("gives the turn to whoever does the next thing, past a new round", () => {
    const scene = sceneOf(two());
    passTurn(scene, [{ what: "round", round: 2 }, moved(2)]);
    expect(scene.turn).toBe(2);
    passTurn(scene, [{ what: "sank", who: 0 }]);
    expect(scene.turn).toBe(2);
  });

  it("lets nobody stay braced past the start of their own turn", () => {
    const scene = sceneOf(three());
    for (const f of scene.fighters) f.braced = true;
    passTurn(scene, [moved(2)]);
    expect(scene.fighters.map((f) => f.braced)).toEqual([true, false, false, true, true, true]);
  });

  it("leaves an earlier captain braced while the next one has a turn", () => {
    const scene = sceneOf(three());
    for (const f of scene.fighters) f.braced = true;
    scene.turn = 4;
    passTurn(scene, [moved(5)]);
    expect(scene.fighters.map((f) => f.braced)).toEqual([true, true, true, true, true, false]);
  });

  it("goes faster the more ships there are, but not past what hurts somebody", () => {
    const [few, many] = [sceneOf(one()), sceneOf(three())];
    for (const s of [few, many]) s.log.push(moved(1));
    expect(paceOf(few)).toBe(TELLING.each);
    expect(paceOf(many)).toBeCloseTo(TELLING.each / 3);
    many.log.push({ what: "struck", who: 1 });
    expect(paceOf(many)).toBe(TELLING.least);
  });

  it("shows everybody drifting at once, and says it once", () => {
    const scene = sceneOf(two());
    scene.log.push(drifted(0));
    expect(goesWithLast(scene, drifted(1))).toBe(true);
    expect(goesWithLast(scene, moved(1))).toBe(false);
    const lines = said(scene).length;
    scene.log.push(drifted(1), drifted(2));
    expect(said(scene)).toHaveLength(lines);
    expect(goesWithLast({ ...sceneOf(one()), log: [drifted(0)] }, drifted(1))).toBe(false);
  });

  it("names both ships when it matters who did it to whom", () => {
    const scene = sceneOf(two());
    const fired = { what: "fired", aim: "crew", shots: 4, hits: 2, lost: 2 } as const;
    scene.log = [
      { ...fired, who: 3, at: 1 },
      { ...fired, who: 2, at: 0 },
      { ...fired, who: 0, at: 2 },
    ];
    expect(said(scene)).toEqual([
      "The Fair Copy turns its muskets on the Civil Apology's crew. The Civil Apology is down 2 hands.",
      "The Late Heron turns its muskets on your crew. You are down 2 hands.",
      "You turn your muskets on the Late Heron's crew. The Late Heron is down 2 hands.",
    ]);
  });

  it("says who was lost behind a hull that was hit, and nothing if nobody was", () => {
    const scene = sceneOf(two());
    const shot = { what: "fired", aim: "hull", by: "guns", shots: 2, hits: 1, lost: 5 } as const;
    scene.log = [
      { ...shot, who: 1, at: 3, felled: 2 },
      { ...shot, who: 1, at: 3 },
    ];
    const [some, none] = said(scene);
    expect(some).toContain("The Fair Copy is down 2 hands.");
    expect(none).not.toContain("down");
  });

  it("says a captain's ship gave up by name, and not that you did", () => {
    const scene = sceneOf(two());
    scene.log = [{ what: "struck", who: 3 }];
    expect(said(scene)[0]).toContain("The Fair Copy");
  });
});

describe("turns, one after the other", () => {
  it("asks each captain in turn, and then plays theirs back", () => {
    const session = new Session(three());
    act(session, { do: "end" });
    expect(session.pending).toEqual([]);
    expect(session.scene?.turn).toBe(4);
    act(session, { do: "end" });
    expect(session.scene?.turn).toBe(5);
    act(session, { do: "end" });
    expect(session.pending.length).toBeGreaterThan(0);
    expect([1, 2, 3]).toContain(session.scene?.turn);
    session.showRest();
    expect(session.scene?.turn).toBe(0);
    expect(session.scene?.round).toBe(2);
  });

  it("asks again next round if only one turn was left to a captain", () => {
    const session = new Session(two());
    act(session, { do: "end" });
    act(session, { do: "leave-to-them" });
    session.showRest();
    act(session, { do: "end" });
    session.showRest();
    expect(session.scene?.turn).toBe(3);
  });

  it("asks no more if the rest of the fight was", () => {
    const session = new Session(two());
    act(session, { do: "end" });
    act(session, { do: "leave-to-them", always: true });
    session.showRest();
    expect(session.scene?.fighters[3]?.alone).toBe(true);
    act(session, { do: "end" });
    session.showRest();
    expect(session.scene?.turn).toBe(0);
    expect(session.scene?.round).toBe(3);
  });

  it("takes it as said if a captain was left to it beforehand, unless it was taken back", () => {
    const game = two();
    const boat = game.battle?.fighters[3]?.boat as number;
    const session = new Session(game);
    session.leaveAlone(boat);
    session.leaveAlone(boat);
    act(session, { do: "end" });
    expect(session.scene?.turn).toBe(3);
    act(session, { do: "end" });
    session.showRest();
    session.leaveAlone(boat);
    act(session, { do: "end" });
    session.showRest();
    expect(session.game.battle?.fighters[3]?.alone).toBe(true);
    expect(session.scene?.turn).toBe(0);
  });

  it("forgets who was to be left to it once the fight is over", () => {
    const edge: Entry = { fighter: { at: { q: 8, r: 0 }, facing: 0 } };
    const game = two([{}, {}], [{}], edge);
    const session = new Session(game);
    session.leaveAlone(game.battle?.fighters[3]?.boat as number);
    expect(session.leftAlone.size).toBe(1);
    act(session, { do: "flee" });
    session.leaveFight();
    expect(session.leftAlone.size).toBe(0);
  });

  it("shows a captain leave at once, and plays the others back after", () => {
    const edge = { fighter: { at: { q: 8, r: 0 }, facing: 0 as const } };
    const session = new Session(turnTo(two([{}, {}], [edge]), 3));
    act(session, { do: "flee" });
    expect(session.scene?.fighters[3]?.out).toBe("fled");
    expect(session.pending.length).toBeGreaterThan(0);
  });
});

describe("how it starts", () => {
  it("says who is with whom, and why", () => {
    const game = three();
    const [lead, pack, passing] = game.boats;
    if (!lead || !pack || !passing) throw new Error("no boats");
    pack.lead = lead.id;
    const second = game.captains[1];
    if (second) second.order = { kind: "patrol", place: game.home } as never;
    const scene = sceneOf(game);
    expect(companyLine(scene)).toBe(
      "The Late Heron and the Plain Sequel are with them. Tamsin Orr and Hob Lyle are with you.",
    );
    const [theirs, ours] = joinedNotes(game, scene, game.captains).map((n) =>
      n.what === "joined" ? n.text : "",
    );
    const { why } = TOGETHER.joined;
    expect(theirs).toContain(why.pack("Late Heron"));
    expect(theirs).toContain(why.passing("Plain Sequel"));
    expect(ours).toContain(why.escort("Tamsin Orr", "Fair Copy"));
    expect(ours).toContain(why.onPatrol("Hob Lyle", "Second Kettle"));
  });

  it("says so as a real fight begins, across the top and in the log", () => {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    game.ship.gear = ["muskets"];
    alongside(game, command(game, {}, { name: "Tamsin Orr", called: "Fair Copy" }));
    const lead = addBoat(game, "pirate");
    addBoat(game, "pirate", {}, { name: "Late Heron", lead: lead.id });
    const session = new Session(meet(game, lead));
    session.order({ type: "attack" });
    const scene = session.scene as Scene;
    expect(scene.fighters.map((f) => f.captain)).toEqual([null, null, null, "Tamsin Orr"]);
    expect(session.aside).toContain("The Late Heron is with them. Tamsin Orr is with you.");
    const { why } = TOGETHER.joined;
    expect(said(scene).join(" ")).toContain(why.pack("Late Heron"));
    expect(said(scene).join(" ")).toContain(why.escort("Tamsin Orr", "Fair Copy"));
  });

  /** At sea with a captain, and two others who keep each other company. The first wants paying. */
  const waylaid = (toll: number | null = null) => {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    game.ship.gear = ["muskets"];
    alongside(game, command(game, {}, { name: "Tamsin Orr", called: "Fair Copy" }));
    const lead = addBoat(game, "pirate");
    addBoat(game, "pirate", {}, { name: "Late Heron", lead: lead.id });
    return { game: meet(game, lead, { toll }), lead };
  };

  it("begins with the turn of whoever moves first, if that is them", () => {
    const { game } = waylaid(10);
    const session = new Session(game);
    session.order({ type: "part" });
    expect(session.pending.length).toBeGreaterThan(0);
    expect(session.scene?.turn).toBe(1);
  });

  it("says beforehand who would be with whom, and it is who then is", () => {
    const { game, lead } = waylaid();
    const { would } = TOGETHER;
    const says = joinersAgainst(game, lead);
    expect(says).toEqual({
      you: would.you("Tamsin Orr"),
      them: would.them("Late Heron"),
    });
    game.boats = game.boats.filter((b) => b.captain === undefined);
    expect(joinersAgainst(game, lead)).toEqual({ you: null, them: null });
  });

  it("only says they are on a patrol if whoever they are with is", () => {
    const why = (kind: "patrol" | "raider" | "militia" | "trader") => {
      const game = two();
      const flag = game.powers[0]?.id as string;
      const [lead, other] = game.boats;
      Object.assign(lead ?? {}, { kind, flag });
      Object.assign(other ?? {}, { kind: "patrol", flag });
      const [theirs] = joinedNotes(game, sceneOf(game), game.captains);
      return theirs?.what === "joined" ? theirs.text : "";
    };
    const { patrol, flag } = TOGETHER.joined.why;
    expect(why("patrol")).toContain(patrol("Late Heron"));
    for (const kind of ["raider", "militia", "trader"] as const)
      expect(why(kind)).toContain(flag("Late Heron"));
  });

  it("says what ends it, as long as that is so", () => {
    const { rule } = TOGETHER;
    const both = `${rule.them("Civil Apology")} ${rule.you}`;
    expect(ruleIn(sceneOf(two()))).toBe(both);
    // With the first of them out, or nobody else on that side, half of it is no longer news.
    expect(ruleIn(sceneOf(two([{ fighter: { out: "struck" } }, {}])))).toBe(rule.you);
    expect(ruleIn(sceneOf(two([{}, { fighter: { out: "fled" } }])))).toBe(rule.you);
    expect(ruleIn(sceneOf(two([{}])))).toBe(rule.you);
  });

  it("says nothing of company when there is none", () => {
    const scene = sceneOf(one());
    expect(isCompany(scene)).toBe(false);
    expect(companyLine(scene)).toBe("");
  });
});

describe("what became of everybody", () => {
  const { you, them } = TOGETHER.fate;
  const textsOf = (scene: Scene, held: boolean) => fatesOf(scene, held).map((f) => f.text);
  const Orr = ["Tamsin Orr", "Fair Copy"] as const;
  const Lyle = ["Hob Lyle", "Second Kettle"] as const;

  it("tells captains who were seen out of it from those who were left behind", () => {
    const ours: Entry[] = [{ fighter: { out: "struck" } }, {}];
    const theirs: Entry[] = [
      { fighter: { out: "struck" } },
      { fighter: { out: "fled" } },
      { fighter: { out: "sunk" } },
    ];
    const scene = sceneOf(crowd(theirs, ours));
    const enemies = [
      them.struck("Civil Apology"),
      them.fled("Late Heron"),
      them.sunk("Plain Sequel"),
    ];
    expect(textsOf(scene, true)).toEqual([you.back(...Orr), you.safe(...Lyle), ...enemies]);
    scatter(scene, []);
    expect(textsOf(scene, false)).toEqual([you.taken(...Orr), you.away(...Lyle), ...enemies]);
  });

  it("tells a captain who got away early from one who saw it out", () => {
    const scene = sceneOf(three(undefined, [{ fighter: { out: "fled" } }, {}]));
    expect(textsOf(scene, true).slice(0, 2)).toEqual([you.left(...Orr), you.safe(...Lyle)]);
  });

  it("agrees with the game about who got away when the player runs", () => {
    const seen = new Set<string>();
    for (let s = 0; s < 60 && seen.size < 2; s++) {
      const edge = { fighter: { at: { q: 8, r: 0 }, facing: 0 as const } };
      const session = new Session({ ...two([{}, {}], [{}], edge), rng: { s } });
      act(session, { do: "flee" });
      session.showRest();
      expect(session.ended).toBe("fled");
      const [fate] = textsOf(session.scene as Scene, false);
      const isLeft = session.game.captains.length === 1;
      expect(fate).toBe(isLeft ? you.away(...Orr) : you.sunk(...Orr));
      // The card and the map say the same.
      expect(session.scene?.fighters[3]?.out).toBe(isLeft ? "fled" : "sunk");
      seen.add(fate ?? "");
    }
    expect(seen.size).toBe(2);
  });
});

describe("two beaten ships", () => {
  const beaten = () => {
    const game = two([{ fighter: { out: "struck" } }, { fighter: { out: "struck" } }]);
    (game.battle as Battle).stage = "spoils";
    return game;
  };

  it("deals with one, says so, and then with the other", () => {
    const session = new Session(beaten());
    session.order({ type: "spoils", choose: "release", take: {} });
    expect(session.scene?.fighters.map((f) => f.name)).toEqual([null, "Late Heron", "Fair Copy"]);
    expect(session.aside).toBe(SPOILS_WORDS.after.release);
    session.order({ type: "spoils", choose: "release", take: {} });
    expect(session.scene).toBeNull();
  });

  it("still names whoever was lost, over the second ship", () => {
    const session = new Session(beaten());
    session.scene?.log.push({ what: "lost", names: ["Ada Marrow"] });
    session.order({ type: "spoils", choose: "release", take: {} });
    expect(session.missing).toEqual(["Ada Marrow"]);
  });

  it("says a crew off a captain's ship is that ship's, and one off the player's is yours", () => {
    const send = (hands: number) => {
      const struck: Entry = { fighter: { out: "struck" } };
      const game = two([struck, struck], [{ ship: { kind: "brig", hands: 24 } }], {
        ship: { hands },
      });
      (game.battle as Battle).stage = "spoils";
      const lender = lenderFor(game, game.boats[0]?.id as number);
      const session = new Session(game);
      session.order({ type: "spoils", choose: "send", take: {} });
      expect(session.game.laidUp).toHaveLength(1);
      return { lender, said: session.aside, mine: session.game.ship.hands };
    };
    expect(send(8)).toMatchObject({ lender: null, said: SPOILS_WORDS.after.send });
    const lent = send(2);
    expect(lent.mine).toBe(2);
    expect(lent.lender?.ship).toBe("Fair Copy");
    expect(lent.said).toBe(TOGETHER.send.after("Fair Copy"));
  });

  it("knows whose hands a prize would take", () => {
    const game = two([{}, {}], [{ ship: { kind: "brig", hands: 20 } }]);
    expect(lenderOf(game, 5)).toEqual({ ship: "Fair Copy", left: 15 });
  });
});
