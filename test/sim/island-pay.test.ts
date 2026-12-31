import { expect, it } from "vitest";
import { captainReport, payroll } from "../../src/app/captains";
import { payroll as reserve } from "../../src/bot/captains";
import { CLAIM } from "../../src/content/holdings";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { barToDispatch, captainWage, mostCaptains } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { obey } from "../../src/sim/game";
import { payLasts } from "../../src/sim/offices";
import { ticksIn } from "../../src/sim/state";
import { coalPort } from "../helpers/coal-port";
import { commission, HOUR, passFor } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

function firstClaim() {
  const { game, island } = coalPort();
  game.holdings = [];
  game.stores = noGoods(CLAIM.outpost);
  expect(obey(game, { type: "claim", how: "outpost" })).toContainEqual({
    type: "claimed",
    how: "outpost",
    island: island.id,
  });
  const [c] = game.captains;
  if (!c?.islander) throw new Error("Expected a local crew");
  return { game, c, wage: captainWage(c, c.ship) };
}

it("the island covers an idle skiff, including payroll and income projections", () => {
  const { game, c } = firstClaim();
  const before = game.coin;
  passFor(game, 2);
  expect(game.coin).toBe(before);
  expect(c.owed).toBe(0);
  expect(payroll(game)).toBe(0);
  expect(reserve(game)).toBe(0);
  expect(payLasts(game)).toBe(Number.POSITIVE_INFINITY);
  const paid = captainReport(game, c);
  expect(paid.wage).toContain("Island pays");
  game.coin = 0;
  expect(captainReport(game, c).mood).toEqual(paid.mood);
  const hired = commission(game, game.home, { local: true });
  expect(payroll(game)).toBe(captainWage(hired, hired.ship));
});

it("a route costs its ordinary wage and stopping it leaves prior debts payable", () => {
  const { game, c, wage } = firstClaim();
  game.coin = 0;
  c.order = { kind: "supply", from: game.home, to: c.island };
  c.ready = ticksIn(5);
  expect(payroll(game)).toBe(wage);
  expect(captainReport(game, c).wage).not.toContain("Island pays");
  passFor(game, 1.25);
  expect(c.owed).toBeCloseTo(wage * 1.25);
  c.order = null;
  const debt = c.owed;
  passFor(game, 1);
  expect(c.owed).toBe(debt);
  game.coin = 20;
  passFor(game, HOUR);
  expect(game.coin).toBe(20 - Math.floor(debt));
  expect(c.owed).toBeCloseTo(debt % 1);
});

it("charges for crossings and standing harvest orders but stops at a waiting waypoint", () => {
  const { game, c, wage } = firstClaim();
  c.leg = { left: 0, lands: ticksIn(1), from: game.home };
  expect(payroll(game)).toBe(wage);
  c.leg = null;
  c.course = { x: 0, y: 0, speed: 1 };
  expect(payroll(game)).toBe(wage);
  c.course.arrived = true;
  expect(payroll(game)).toBe(0);
  c.course.harvest = { site: 0, progress: 0 };
  expect(payroll(game)).toBe(wage);
  delete c.course.harvest;
  c.order = { kind: "supply", from: game.home, to: c.island };
  expect(payroll(game)).toBe(0);
});

it.each(HULL_IDS.filter((kind) => kind !== "skiff"))(
  "charges the player between orders when an island captain sails a %s",
  (kind) => {
    const { game, c } = firstClaim();
    Object.assign(c.ship, { kind, hands: HULLS[kind].minHands });
    const wage = captainWage(c, c.ship);
    expect(payroll(game)).toBe(wage);
    expect(reserve(game)).toBe(Math.ceil(3 * wage));
    expect(captainReport(game, c).wage).not.toContain("Island pays");
    game.coin = 0;
    passFor(game, 1);
    expect(c.owed).toBeCloseTo(wage);
    c.course = { x: 0, y: 0, speed: 1, arrived: true };
    expect(payroll(game)).toBe(wage);
  },
);

it("keeps an island captain in a larger hull outside the hiring cap", () => {
  const { game, a } = shipping();
  commission(game, a.island, { islander: true, origin: a.island }, { kind: "cutter" });
  for (let i = 1; i < mostCaptains(game); i++) commission(game, game.home);
  const order = { kind: "supply", from: game.home, to: a.island } as const;
  expect(barToDispatch(game, 0, order)).toBeNull();
  commission(game, game.home);
  expect(barToDispatch(game, 0, order)).toBe("level");
});
