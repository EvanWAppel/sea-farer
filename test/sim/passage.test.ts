import { expect, it } from "vitest";
import { DISC, TICKS_PER_SECOND as S, SHELF } from "../../src/content/tuning";
import { giveCourse } from "../../src/sim/course";
import { passDepth } from "../../src/sim/deeps";
import { passageTo, watersOf } from "../../src/sim/depths";
import { embark } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { canReturn, EDGE_RISKS } from "../../src/sim/pilot";
import { islandById } from "../../src/sim/world";
import { pastEdge } from "../helpers/deeps";
import { clearTheSky } from "../helpers/game";
import { passage, runOut } from "../helpers/passage";

const game = embark("mend");
it.each([
  [152, 53, 284299],
  [146, 56, 282688],
])("keeps the cutter clear from %i to %i", (a, b, t) => {
  expect(passage(game, "cutter", t, [a, b])).toEqual({ seconds: 0, loss: 0, total: 0 });
});

it("bends a near tangent clear of the ocean", () => {
  const r = SHELF.ocean.outer + 10;
  const to = { x: 9000, y: -r };
  expect(
    passageTo(game.world, { x: -9000, y: -r }, to, { draft: "shallow", fitness: 1 }),
  ).not.toEqual(to);
});

it("can order a skiff across the first gap or back to its shelf, but not across the second", () => {
  const g = pastEdge(300);
  const course = (to: { x: number; y: number }) =>
    giveCourse(g, { type: "course", id: null, to, speed: 2 });
  const [first, second] = watersOf(g.world).crossings;
  if (!first || !second) throw Error("missing crossing");
  expect(course(g.ship)).toEqual([]);
  expect(course(first.to)).toEqual([]);
  expect(course(second.to)).toEqual([{ type: "refused", why: "too-deep" }]);
  expect(course(islandById(g.world, g.home))).toEqual([]);
  expect(g.course).toBeDefined();
});

it("charges the same for coming back and a little even at rest", () => {
  const g = embark("turned");
  const c = watersOf(g.world).crossings[0];
  if (!c) throw Error("Missing crossing");
  const loss = (from: number, to: number, anchored = false) => {
    const at = (t: number) => ({
      x: c.start.x + (c.end.x - c.start.x) * t,
      y: c.start.y + (c.end.y - c.start.y) * t,
    });
    Object.assign(g.ship, at(to), { hull: 100, anchored });
    passDepth(g, "in", at(from));
    return 100 - g.ship.hull;
  };
  const step = 60 / S / dist(c.start, c.end);
  const out = loss(0.5 - step, 0.5);
  expect(out).toBeCloseTo(loss(0.5 + step, 0.5), 6);
  expect((out * 0.5) / step).toBeCloseTo(27.5, 0);
  expect(loss(0.5, 0.5)).toBeLessThan(out / 10);
  expect(loss(0.5, 0.5, true)).toBeGreaterThan(0);
  expect(loss(0.5, 0.5, true)).toBeLessThan(loss(0.5, 0.5));
});

it.each(["skiff", "cutter", "sloop", "brig"] as const)("measures a real beat by %s", (kind) => {
  const n = ["skiff", "cutter", "sloop", "brig"].indexOf(kind);
  for (const short of [1, 2]) {
    const c = watersOf(game.world).crossings[n + short - 1];
    if (!c) throw Error("Missing crossing");
    for (const reverse of [false, true]) {
      const { loss, total, back } = passage(game, kind, 284299, c, reverse);
      if (short === 2 && !reverse) {
        expect({ back, loss, total }).toEqual({ back: true, loss: 0, total: 0 });
      } else {
        expect(back).toBeUndefined();
        expect(total).toBeLessThan(100);
        expect(loss).toBeGreaterThan(40 * short);
        expect(loss).toBeLessThan(85 * short);
      }
    }
  }
});

it("keeps the warning as a sloop runs out at home", () => {
  const { risks, nearest } = runOut(game, "sloop", -Math.PI / 2, 0, false);
  expect(nearest).toBeLessThan(0);
  expect(risks).toContain("near");
  expect(risks).toEqual(EDGE_RISKS.filter((r) => risks.includes(r)));
});

it("keeps the cutter out of the ocean on a beat short by one", () => {
  const c = watersOf(game.world).crossings.find((c) => c.from.region === 23);
  if (!c) throw Error("Missing crossing");
  expect(passage(game, "cutter", 220355, c).loss).toBeLessThan(100);
});

it("gets back promptly if the current sets the sloop across the end of its open arc", () => {
  expect(passage(game, "sloop", 28289, [146, 138]).seconds).toBeLessThanOrEqual(5);
});

it.each(["skiff", "cutter", "sloop", "brig", "frigate", "leviathan"] as const)(
  "can turn a %s back at near on either side of the home border",
  (kind) => {
    for (const heading of [-Math.PI / 2, Math.PI / 2]) {
      const out = runOut(game, kind, heading, 253320, false);
      expect(out.nearest).toBeLessThan(0);
      expect(out.risks).toEqual(EDGE_RISKS.filter((r) => out.risks.includes(r)));
      expect(runOut(game, kind, heading, 253320, true).returned).toBe(true);
    }
  },
);

it("allows room for the bow to come round before counting on the home wind", () => {
  const g = embark("turning");
  Object.assign(g.ship, {
    kind: "sloop",
    x: 0,
    y: 500 - DISC.radius,
    speed: 140,
    heading: -Math.PI / 2,
    sail: 2,
    anchored: false,
    hands: 10,
  });
  expect(canReturn(g)).toBe(false);
  g.ship.heading = Math.PI / 2;
  expect(canReturn(g)).toBe(true);
});

it.each(watersOf(game.world).crossings)(
  "brings a nearly spent skiff all the way home across gap $from.region to $to.region",
  (c) => {
    const weak = clearTheSky(embark("leaking"));
    Object.assign(weak.ship, { hull: 0.1, speed: 120 });
    const trip = passage(weak, "skiff", 284299, c, c.to.y > c.from.y, 7200);
    expect(trip.back).toBeUndefined();
    expect(100 - trip.total).toBeGreaterThan(0);
    expect(100 - trip.total).toBeLessThanOrEqual(0.1);
  },
);
