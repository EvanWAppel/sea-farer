import { expect, it } from "vitest";
import { captainReport, idlers } from "../../src/app/captains";
import { chartClick } from "../../src/app/course";
import { toScreen, viewFor } from "../../src/render/camera";
import { captainRoom } from "../../src/sim/captains";
import { capacity, noGoods } from "../../src/sim/cargo";
import { boatOfCaptain } from "../../src/sim/convoy";
import { obey, step } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { passSites, type Site } from "../../src/sim/sites";
import { coalPort } from "../helpers/coal-port";
import { anchorAt, homeSite, run } from "../helpers/game";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

function gather(site: Site, id: number | null = null) {
  return { type: "course", id, to: { x: site.x, y: site.y }, speed: 1, site: site.id } as const;
}

it("targets a known site only when a ship is selected, and ignores undiscovered resources", () => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  const camera = viewFor(game.ship, 0.62, 0, 1280, 800);
  const click = (id?: number | null) =>
    chartClick(game, camera, game.ship, [], toScreen(camera, site), id, 1);
  expect(click()).toBeNull();
  expect(click(null)).toMatchObject({ type: "course", site: site.id, id: null });
  site.known = false;
  expect(click(null)).not.toHaveProperty("site");
  expect(obey(game, gather(site))).toMatchObject([{ type: "refused" }]);
});

it("waits through depletion at the chosen site, collects the next load and stays stopped after cancellation", () => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  anchorAt(game, site);
  site.stock = 1;
  game.ship.hold = noGoods();
  expect(obey(game, gather(site))).toEqual([]);
  const events = run(game, 220);
  expect(game.ship.anchored).toBe(true);
  expect(game.ship.hold.coal).toBe(1);
  expect(events.filter((e) => e.type === "site-empty").length).toBeLessThanOrEqual(1);
  expect(game.course?.harvest?.site).toBe(site.id);
  passSites(game, 1);
  run(game, 160);
  expect(game.ship.hold.coal).toBeGreaterThan(1);
  obey(game, { type: "work", on: false });
  expect(game.course).toBeUndefined();
  const had = game.ship.hold.coal;
  run(game, 160);
  expect(game.ship.hold.coal).toBe(had);
});

it("waits when full, without taking stock or sending repeated messages, then resumes after unloading", () => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  anchorAt(game, site);
  game.ship.hold = noGoods({ fibre: capacity(game) });
  const stock = site.stock;
  const events = run(game, 180, [gather(site)]);
  expect(events.filter((e) => e.type === "hold-full").length).toBeLessThanOrEqual(1);
  expect(site.stock).toBe(stock);
  game.ship.hold.fibre = 0;
  run(game, 180);
  expect(game.ship.hold.coal).toBeGreaterThan(0);
});

it("a diverted captain anchors and works the exact site using its own hold, then stands by for resume", () => {
  const { game, a } = shipping();
  const site = homeSite(game, "coal");
  const c = commission(game, game.home, {
    order: { kind: "supply", from: game.home, to: a.island },
  });
  expect(obey(game, gather(site, c.id))).toEqual([]);
  for (let i = 0; i < 7200 && !c.ship.hold.coal; i++) step(game, []);
  expect(boatOfCaptain(game, c)?.ship.anchored).toBe(true);
  expect(c.ship.hold.coal).toBeGreaterThan(0);
  expect(game.ship.hold.coal).toBe(0);
  expect(c.leg).toBeNull();
  expect(c.order?.kind).toBe("supply");
  const copy = parseSave(writeSave(game));
  expect(copy.captains[0]?.course?.harvest?.site).toBe(site.id);
  expect(obey(game, { type: "work", on: false, id: c.id })).toEqual([]);
  expect(c.course?.harvest).toBeUndefined();
  expect(c.course?.arrived).toBe(true);
  const had = c.ship.hold.coal;
  run(game, 180);
  expect(c.ship.hold.coal).toBe(had);
  expect(obey(game, { type: "resume", id: c.id })).toEqual([]);
  expect(c.leg).toBeTruthy();
});

it("opens version 17 courses as plain waypoints and rejects bogus gathering orders", () => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  obey(game, { type: "course", id: null, to: site, speed: 1 });
  const old = JSON.parse(writeSave(game));
  old.version = 17;
  expect(parseSave(JSON.stringify(old)).course).toEqual(game.course);
  anchorAt(game, site);
  run(game, 20, [gather(site)]);
  const copy = parseSave(writeSave(game));
  expect(copy.course?.harvest?.progress).toBeGreaterThan(0);
  run(copy, 90);
  expect(copy.ship.hold.coal).toBeGreaterThan(0);
  const bad = JSON.parse(writeSave(game));
  for (const harvest of [
    { site: -1, progress: 0 },
    { site: site.id, progress: 1.2 },
    { site: game.world.sites.length, progress: 0 },
  ]) {
    bad.game.course.harvest = harvest;
    expect(() => parseSave(JSON.stringify(bad))).toThrow(/course/);
  }
});

it("a working captain is busy and waits at their personal cargo limit", () => {
  const { game } = shipping();
  const captain = commission(game, game.home);
  const site = homeSite(game, "coal");
  captain.ship.hold = noGoods({ fibre: captainRoom(captain) });
  obey(game, gather(site, captain.id));
  for (let i = 0; i < 7200 && !captain.course?.arrived; i++) step(game, []);
  run(game, 200);
  expect(captain.ship.hold.coal).toBe(0);
  expect(idlers(game)).not.toContain(captain);
  expect(captainReport(game, captain).where).toContain("Waiting for hold space · Coal seam");
  captain.ship.hold.fibre = 0;
  run(game, 200);
  expect(captain.ship.hold.coal).toBeGreaterThan(0);
  expect(captainReport(game, captain).where).toContain("Harvesting · Coal seam");
});

it("a ship over a shoal can be selected then ordered to harvest right there", () => {
  const { game } = shipping();
  const site = homeSite(game, "fish");
  anchorAt(game, site);
  const camera = viewFor(game.ship, 0.62, 0, 1280, 800);
  const click = (selected?: null) =>
    chartClick(game, camera, game.ship, [], toScreen(camera, site), selected, 1);
  expect(click()).toEqual({ type: "select", id: null });
  expect(click(null)).toMatchObject({ type: "course", site: site.id });
});

it("warns before the risky loads, keeps working, then waits out a closure at anchor", () => {
  const { game, seam } = coalPort();
  game.holdings = [];
  anchorAt(game, seam);
  Object.assign(seam, { stock: 6, unease: 0.59 });
  const events = run(game, 105, [gather(seam)]);
  expect(events).toContainEqual({ type: "site-mood", site: seam.id, mood: 2 });
  const coal = game.ship.hold.coal;
  run(game, 90);
  expect(game.ship.hold.coal).toBeGreaterThan(coal);
  expect(seam.shutUntil).toBeNull();
  seam.unease = 0.99;
  run(game, 90);
  expect(seam.shutUntil).not.toBeNull();
  const had = game.ship.hold.coal;
  run(game, 100);
  expect(game.ship.hold.coal).toBe(had);
  expect(game.ship.anchored).toBe(true);
  seam.shutUntil = game.tick;
  passSites(game, 0);
  run(game, 120);
  expect(game.ship.hold.coal).toBeGreaterThan(had);
});
