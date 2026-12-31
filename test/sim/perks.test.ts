import { describe, expect, it } from "vitest";
import { DRIVE_IDS, type DriveId } from "../../src/content/drives";
import { PERK_IDS, PERK_PAIRS, PERKS, type PerkId } from "../../src/content/perks";
import { PORTS } from "../../src/content/ports";
import { type Effects, NO_EFFECTS } from "../../src/content/trades";
import { HULL, RIG, TICKS_PER_SECOND } from "../../src/content/tuning";
import { shotOdds } from "../../src/sim/battle";
import { captainStrength } from "../../src/sim/captains";
import { capacity } from "../../src/sim/cargo";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { type Command, type Game, handlingOf, newGame, obey, step } from "../../src/sim/game";
import { anchorOf } from "../../src/sim/handling";
import { barToPick, choicesFor, pairOf, pickedOf } from "../../src/sim/perks";
import { repairBill, repairCost } from "../../src/sim/port";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Refusal } from "../../src/sim/state";
import { strengthNow } from "../../src/sim/strength";
import { effectsOf } from "../../src/sim/trades";
import { addBoat, hex, meetAtSea, setBattle } from "../helpers/battle";
import { command } from "../helpers/captains";
import { joinBattle } from "../helpers/fight";
import { anchorAt, anchorHome, calmWind, gameAt, openSea, run, siteOf } from "../helpers/game";
import { gameInPort } from "../helpers/ports";

/** A new game at some level, with nothing picked. */
const atLevel = (level: number): Game => Object.assign(newGame("perks"), { xp: xpFor(level) });
const pick = (id: PerkId) => ({ type: "perk", id }) as const;
const having = <T extends Game>(game: T, ...perks: PerkId[]): T => Object.assign(game, { perks });

/** It is refused, and nothing comes of having asked. */
function expectRefusal(game: Game, order: Command, why: Refusal): void {
  const before = structuredClone(game);
  expect(obey(game, order)).toEqual([{ type: "refused", why }]);
  expect(game).toEqual(before);
}

describe("picking a perk", () => {
  it("is one of two at each level, whenever the player gets round to it, in any order", () => {
    const game = atLevel(4);
    expect(choicesFor(game).map((pair) => pair.level)).toEqual([2, 3, 4]);
    expect(obey(game, pick("clean"))).toEqual([]);
    expect(choicesFor(game).map((pair) => pair.level)).toEqual([2, 3]);
    expect(obey(game, pick("hands"))).toEqual([]);
    expect(game.perks).toEqual(["clean", "hands"]);
    expect(pickedOf(game, pairOf("rations"))).toBe("hands");
    expect(pickedOf(game, pairOf("lookout"))).toBeNull();
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game)).perks).toEqual(["clean", "hands"]);
  });

  it("brings nothing at level 1, and one more at every level after", () => {
    for (let level = 1; level <= TOP_LEVEL; level++)
      expect(choicesFor(atLevel(level))).toEqual(PERK_PAIRS.slice(0, level - 1));
  });

  it("is refused before its level, and not a moment after", () => {
    for (const { level, of } of PERK_PAIRS)
      for (const id of of) {
        const game = atLevel(level);
        game.xp -= 0.001;
        expectRefusal(game, pick(id), "level");
        game.xp += 0.001;
        expect(barToPick(game, id)).toBeNull();
        expect(obey(game, pick(id))).toEqual([]);
        expect(game.perks).toEqual([id]);
      }
  });

  it("is for good: neither the other one nor the same again", () => {
    const game = atLevel(TOP_LEVEL);
    for (const { of } of PERK_PAIRS) {
      obey(game, pick(of[1]));
      expectRefusal(game, pick(of[0]), "chosen");
      expectRefusal(game, pick(of[1]), "chosen");
    }
    expect(game.perks).toEqual(PERK_PAIRS.map((pair) => pair.of[1]));
    expect(choicesFor(game)).toEqual([]);
    expect(findFault(game)).toBeNull();
  });

  it("isn't done in a fight, whose odds have been shown, or in the middle of a talk", () => {
    const game = Object.assign(meetAtSea(), { xp: xpFor(5) });
    const boat = addBoat(game);
    game.meeting = {
      ...{ boat: boat.id, by: "you", toll: null, talked: false, demanded: false },
    };
    expectRefusal(game, pick("aim"), "engaged");
    joinBattle(game, boat);
    expectRefusal(game, pick("aim"), "engaged");
    Object.assign(game, { battle: null, meeting: null, boats: [] });
    expect(obey(game, pick("aim"))).toEqual([]);
  });

  it("can be done anywhere else, and time stops for none of it", () => {
    const game = Object.assign(openSea(gameAt({ x: 0, y: 2000 })), { xp: xpFor(2) });
    const { tick } = game;
    step(game, [pick("hands")]);
    expect(game.perks).toEqual(["hands"]);
    expect(game.tick).toBe(tick + 1);
  });
});

describe("what a perk does", () => {
  it.each(PERK_IDS)("%s is in force aboard once picked, and not before", (id) => {
    const game = newGame("in force");
    expect(effectsOf(game)).toEqual(NO_EFFECTS);
    having(game, id);
    expect(effectsOf(game)).toEqual({ ...NO_EFFECTS, ...PERKS[id].effects });
  });

  it("adds to what is aboard already", () => {
    const game = having(newGame("added"), "packing", "aim");
    Object.assign(game, {
      people: [{ name: "Ada Pell", role: "gunner", trait: "tidy", owed: 0 }],
    });
    const { hold, aim }: Effects = effectsOf(game);
    expect(hold).toBe(8 + 5);
    expect(aim).toBeCloseTo(1.06 * 1.15);
  });

  it("is felt in sailing", () => {
    const at = (...perks: PerkId[]) => {
      const game = having(gameAt({ x: 0, y: 2000 }), ...perks);
      return { ...handlingOf(game), holds: anchorOf(game), room: capacity(game) };
    };
    const plain = at();
    expect(at("clean").speed).toBeCloseTo(plain.speed * 1.04);
    expect(at("helm").turn).toBeCloseTo(plain.turn * 1.12);
    expect(at("close").noSail).toBe(plain.noSail - 4);
    expect(at("stream").current).toBeCloseTo(plain.current * 0.85);
    expect(at("anchor").holds).toBeCloseTo(plain.holds * 1.25);
    expect(at("packing").room).toBe(plain.room + 8);
  });

  it("is the same under an engine as under sail, but for what says that it is for sails", () => {
    const push = (drive: DriveId, ...perks: PerkId[]) => {
      const game = having(gameAt({ x: 0, y: 2000 }), ...perks);
      Object.assign(game.ship, { drive, fire: 1, charge: 1 });
      return handlingOf(game);
    };
    for (const drive of DRIVE_IDS.filter((id) => id !== "sail" && id !== "steam")) {
      const plain = push(drive);
      expect(push(drive, "clean").thrust, drive).toBeCloseTo(plain.thrust * 1.04);
      expect(push(drive, "sailor").thrust, drive).toBeCloseTo(plain.thrust * 1.05);
      expect(push(drive, "helm").turn, drive).toBeCloseTo(plain.turn * 1.12);
      expect(push(drive, "close"), drive).toEqual(plain);
    }
    for (const id of PERK_IDS)
      expect(/under sail.*engine/i.test(PERKS[id].does), id).toBe("noSail" in PERKS[id].effects);
  });

  it("is felt in fighting", () => {
    const against = (...perks: PerkId[]) => {
      const game = having(meetAtSea(), ...perks);
      game.ship.gear = ["muskets"];
      Object.assign(game.boats[0]?.ship ?? {}, {
        gear: ["muskets", "guns"],
        hands: 9,
        kind: "cutter",
      });
      setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 });
      return {
        ours: shotOdds(game, 0, 1, "rig")?.chance ?? 0,
        theirs: shotOdds(game, 1, 0, "rig")?.chance ?? 0,
        hurt: shotOdds(game, 1, 0, "hull", undefined, "guns")?.expect ?? 0,
        lost: shotOdds(game, 1, 0, "crew")?.expect ?? 0,
        strength: strengthNow(game),
      };
    };
    const plain = against();
    expect(plain.ours * plain.theirs).toBeGreaterThan(0);
    expect(against("aim").ours).toBeCloseTo(plain.ours * 1.06);
    expect(against("weave").theirs).toBeCloseTo(plain.theirs * 0.94);
    expect(against("planks").hurt).toBeCloseTo(plain.hurt * 0.9);
    expect(plain.hurt).toBeGreaterThan(0);
    expect(against("ducking").lost).toBeLessThan(plain.lost);
    for (const id of ["aim", "weave", "planks", "rail", "ducking", "terror"] as const)
      expect(against(id).strength, id).toBeGreaterThan(plain.strength);
  });

  it("is felt in what mending in port takes, in goods and in coin", () => {
    const costs = (coin: number, timber: number, ...perks: PerkId[]) => {
      const game = having(newGame("mending"), ...perks);
      anchorHome(game);
      Object.assign(game, { coin });
      Object.assign(game.ship, { hull: 20, rig: 20 });
      game.stores.timber = timber;
      const bill = repairBill(game);
      const cost = repairCost(game);
      obey(game, { type: "repair" });
      return { bill, cost, hull: game.ship.hull, left: game.stores.timber };
    };
    const plain = costs(0, 100);
    const cheap = costs(0, 100, "yard");
    expect(cheap.cost).toBe(Math.ceil((HULL.max - 20) / (HULL.perTimber / 0.75)));
    expect(cheap.cost).toBeLessThan(plain.cost);
    expect([plain.hull, cheap.hull]).toEqual([100, 100]);
    expect(100 - cheap.left).toBe(cheap.cost);
    // The sails as well as the hull.
    const { mending } = PERKS.yard.effects;
    const canvas = 80 / RIG.per.canvas;
    expect(plain.bill).toMatchObject({ canvas: Math.ceil(canvas) });
    expect(cheap.bill).toMatchObject({ canvas: Math.ceil(canvas * mending) });
    expect(Math.ceil(canvas * mending)).toBeLessThan(Math.ceil(canvas));

    const paid = (...perks: PerkId[]) => {
      const game = having(gameInPort().game, ...perks);
      Object.assign(game, { coin: 500 });
      Object.assign(game.ship, { hull: 20, rig: 20 });
      const bill = repairBill(game);
      obey(game, { type: "repair" });
      expect(game.ship).toMatchObject({ hull: 100, rig: 100 });
      return { bill, coin: 500 - game.coin };
    };
    const [usual, friends] = [paid(), paid("yard")];
    const each = 80 / PORTS.perCoin;
    expect(usual).toEqual({ bill: { coin: 2 * Math.ceil(each) }, coin: 2 * Math.ceil(each) });
    const less = 2 * Math.ceil(each * mending);
    expect(friends).toEqual({ bill: { coin: less }, coin: less });
    expect(less).toBeLessThan(usual.coin);
  });

  it("is felt only by the player's ship: captains have ideas of their own", () => {
    const game = atLevel(TOP_LEVEL);
    const captain = command(game);
    const was = captainStrength(captain);
    having(game, "aim", "rail", "terror");
    expect(captainStrength(captain)).toBe(was);
  });

  it("mends at sea by itself, as far as a patch goes", () => {
    const mended = (...perks: PerkId[]) => {
      const game = having(calmWind(openSea(gameAt({ x: 0, y: 2000 }))), ...perks);
      game.ship.hull = 40;
      run(game, 120 * TICKS_PER_SECOND);
      return game.ship.hull;
    };
    expect(mended()).toBe(40);
    expect(mended("patches")).toBeGreaterThan(41);
  });

  it("gets the crew gathering faster", () => {
    const progress = (...perks: PerkId[]) => {
      const game = having(newGame("quick"), ...perks);
      anchorAt(game, siteOf(game, "timber"));
      run(game, 30, [{ type: "work", on: true }]);
      return game.work?.progress ?? 0;
    };
    expect(progress("hands")).toBeCloseTo(progress() * 1.1);
    expect(progress()).toBeGreaterThan(0);
  });
});
