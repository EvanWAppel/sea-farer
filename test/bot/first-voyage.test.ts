import { expect, it } from "vitest";
import { nearest, play, walkOn } from "../../src/bot/bot";
import { crossings } from "../../src/bot/crossings";
import { deal } from "../../src/bot/hunt";
import { shelter } from "../../src/bot/shelter";
import { SITE_KINDS } from "../../src/content/sites";
import { CROSSING, TICKS_PER_SECOND as S } from "../../src/content/tuning";
import { moor } from "../../src/sim/berth";
import { secondsLeft } from "../../src/sim/drives";
import { type Command, embark, type Game, step } from "../../src/sim/game";
import { sailToward } from "../../src/sim/pilot";
import { atHome } from "../../src/sim/port";
import { isHeld } from "../../src/sim/state";
import { bearingOf, fitness } from "../../src/sim/waterway";
import { atCoast, type Island, islandById } from "../../src/sim/world";

function advance(g: Game, orders: Command[]) {
  for (const event of step(g, orders)) {
    if (event.type === "refused") throw Error(event.why);
    if (event.type === "supply" && event.left === "out") throw Error("out of fuel");
  }
}

function until(g: Game, done: () => boolean, steer: () => Command[] = () => []) {
  for (let i = 0; i < CROSSING.timeoutSeconds * S; i++) {
    if (isHeld(g)) advance(g, g.tale ? [walkOn(g.tale.id)] : (deal(g, false) ?? []));
    else if (done()) return;
    else advance(g, i % CROSSING.steerEvery === 0 ? steer() : []);
    if (g.losses) throw Error("lost ship");
  }
  throw Error(`timed out in sea ${g.region} on tick ${g.tick}`);
}

function gather(g: Game, kind: "garden" | "coal" | "timber", amount: number) {
  const site = g.world.sites.find((s) => s.home && s.kind === kind);
  if (!site) throw Error("missing home site");
  advance(g, [{ type: "course", id: null, to: site, site: site.id, speed: 2 }]);
  until(g, () => g.ship.hold[SITE_KINDS[kind].good] >= amount);
  advance(g, [{ type: "work", id: null, on: false }]);
}

function prepare(seed: string, drive: "sail" | "steam") {
  const g = embark(seed);
  if (drive === "sail") {
    // The gathering bot orders the hull. Wait for launch and sign on the fourth hand.
    const report = play(seed, [], 2, 60, false, drive, "cutter", g);
    expect(report.ordered, report.stuck ?? seed).not.toBeNull();
    until(g, () => g.laidUp.length > 0);
    advance(g, [{ type: "take-ship", which: 0 }, { type: "hire" }]);
    gather(g, "garden", 12);
  } else {
    // Gather under sail before taking the free engine. The starting coal alone won’t get us back.
    gather(g, "coal", 10);
    gather(g, "timber", 10);
    advance(g, [{ type: "first-drive", drive }]);
  }
  expect(atHome(g)).toBe(true);
  expect(g.ship.kind).toBe(drive === "sail" ? "cutter" : "skiff");
  expect(g.ship.drive).toBe(drive);
  expect(fitness(g.ship)).toBe(1);
  return g;
}

function leg(g: Game, to: Island) {
  const start = g.tick;
  const berth = moor(to, Math.atan2(g.ship.y - to.y, g.ship.x - to.x), g.ship.kind);
  until(
    g,
    () => atCoast(to, g.ship) && g.ship.anchored,
    () =>
      atCoast(to, g.ship) ? [{ type: "anchor", down: true }] : shelter(g, sailToward(g, berth)),
  );
  expect(g.region).toBe(to.region);
  expect(g.ship.hull).toBeGreaterThan(0);
  expect(g.losses).toBe(0);
  return (g.tick - start) / S;
}

it.each(["1", "2", "3"])("anchors one sea each way from Arcadia and back with luck %s", (seed) => {
  for (const drive of ["sail", "steam"] as const) {
    const ready = prepare(seed, drive);
    for (const [direction, sign] of [
      ["turnwise", 1],
      ["widdershins", -1],
    ] as const) {
      // Start both alternatives at the same anchorage, with the same wind and luck.
      const g = structuredClone(ready);
      const home = islandById(g.world, g.home);
      const route = crossings(g.world).find(
        ({ kind, to }) => kind === "cutter" && Math.sign(bearingOf(to)) === sign,
      );
      if (!route) throw Error(`no ${direction} crossing`);
      expect(route.from.id).toBe(home.region);
      expect(route.to).toMatchObject({ ring: "rim", difficulty: 1 });
      const island = nearest(
        g.world.islands.filter((i) => i.region === route.to.id),
        home,
      );
      if (!island) throw Error("no neighbouring island");
      const out = leg(g, island);
      const back = leg(g, home);
      expect(atHome(g)).toBe(true);
      if (drive === "steam") expect(secondsLeft(g.ship)).toBeGreaterThan(0);
      console.debug(seed, drive, direction, "seconds out and back", out, back);
    }
  }
});
