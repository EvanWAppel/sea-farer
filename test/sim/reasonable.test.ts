import { expect, it } from "vitest";
import { everythingAshore } from "../../src/app/dealing";
import { freshGame } from "../../src/app/luck";
import { HULLS } from "../../src/content/hulls";
import { SITE_KINDS } from "../../src/content/sites";
import { HELM } from "../../src/content/tuning";
import { barToOrder } from "../../src/sim/captains";
import { bunker, capacity, cargoWeight, roomFor } from "../../src/sim/cargo";
import { xpFor } from "../../src/sim/experience";
import { embark, handlingOf, obey, step } from "../../src/sim/game";
import { depotOn } from "../../src/sim/holdings";
import { fullness, passCollectors } from "../../src/sim/industry";
import { collect } from "../../src/sim/queue";
import { effectiveSail, sail } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { founder } from "../../src/sim/wrecks";
import { addBoat } from "../helpers/fight";
import { anchorBy, anchorHome } from "../helpers/game";
import { hold } from "../helpers/holdings";
import { archipelago, commission, passFor } from "../helpers/routes";

it("offers a single free choice at home and gives steam a known seam", () => {
  const g = freshGame("sail", []);
  const coin = g.coin;
  expect(
    g.world.sites.some(
      (s) => s.home && s.island === g.home && s.known && s.kind === "coal" && s.stock >= 1,
    ),
  ).toBe(true);
  expect(obey(g, { type: "first-drive", drive: "steam" })).toEqual([]);
  expect(g.ship.drive).toBe("steam");
  expect(g.coin).toBe(coin);
  expect(g.ship.hold.coal).toBeGreaterThan(0);
  const back = parseSave(writeSave(g));
  expect(obey(back, { type: "first-drive", drive: "solar" })).toMatchObject([{ type: "refused" }]);
  expect(back.ship.drive).toBe("steam");
});

it("shares eight places for coal and timber and charges cargo only for excess", () => {
  const g = embark("basket", "steam");
  Object.assign(g.ship.hold, { coal: 5, timber: 3, provisions: 0 });
  expect(roomFor(g, "coal")).toBe(capacity(g));
  expect(roomFor(g, "timber")).toBe(Math.floor(capacity(g) / 2));
  g.ship.hold.timber++;
  expect(roomFor(g, "coal")).toBe(capacity(g) - 2);
  g.ship.hold.timber = 0;
  expect(roomFor(g, "timber")).toBe(3 + Math.floor(capacity(g) / 2));
});

it("caps inshore power, restores full ahead offshore and earns the hail at three", () => {
  const g = embark("lead");
  const land = islandById(g.world, g.home);
  Object.assign(g.ship, {
    anchored: false,
    sail: 2,
    x: land.x + (land.coast[0] as number) + 30,
    y: land.y,
  });
  expect(effectiveSail(g.world, g.ship)).toBe(1);
  g.world.islands = [];
  expect(effectiveSail(g.world, g.ship)).toBe(2);
  const boat = addBoat(g, "trader");
  const hail = { type: "hail", boat: boat.id } as const;
  expect(obey(g, hail)).toMatchObject([{ type: "refused", why: "slow-hail" }]);
  g.xp = xpFor(3);
  obey(g, hail);
  expect(g.meeting?.boat).toBe(boat.id);
});

it("stops a collector at the warehouse limit, resumes after loading and expands for coin", () => {
  const g = embark("coal");
  g.coin = 1000;
  const site = g.world.sites.find((s) => s.home && s.kind === "timber");
  if (!site) throw Error("Missing home timber");
  const room = depotOn(g, g.home)?.room;
  if (!room) throw Error("Missing home stores");
  expect(room).toBe(90);
  expect(obey(g, { type: "collector", site: site.id })).toEqual([]);
  expect(obey(g, { type: "collector", site: site.id })).toMatchObject([{ type: "refused" }]);
  g.stores.timber = room - 1;
  g.tick += ticksIn(1);
  passCollectors(g);
  expect(g.stores.timber).toBe(room);
  const before = site.stock;
  g.tick += ticksIn(1);
  passCollectors(g);
  expect(site.stock).toBe(before);
  obey(g, { type: "load", good: "timber", amount: 1 });
  g.tick += ticksIn(1);
  passCollectors(g);
  expect(g.stores.timber).toBe(room);
  const coin = g.coin;
  expect(obey(g, { type: "warehouse" })).toEqual([]);
  expect(g.coin).toBeLessThan(coin);
  expect(depotOn(parseSave(writeSave(g)), g.home)?.room).toBe(150);
});

it("carries just the named goods in both directions and earns more slots", () => {
  const { game: g, holdings } = archipelago(1);
  const h = holdings[0];
  if (!h) throw Error("Missing holding");
  const order = {
    kind: "supply",
    from: g.home,
    to: h.island,
    cargo: { out: ["timber"], back: ["ore"] },
  } as const;
  const captain = commission(g, g.home, { order });
  Object.assign(g.stores, { provisions: 50, timber: 4, coal: 2 });
  Object.assign(h.stores, { ore: 5, fibre: 3 });
  const more = { ...order, cargo: { ...order.cargo, out: ["timber", "coal"] } } as const;
  expect(barToOrder(g, captain, more)).toBe("not-now");
  g.xp = xpFor(4);
  expect(barToOrder(g, captain, more)).toBeNull();
  passFor(g, 5);
  expect([h.stores.timber, g.stores.ore, h.stores.coal, g.stores.fibre]).toEqual([4, 5, 0, 0]);
});

it("migrates existing games without replacing an engine or discarding surplus stores", () => {
  const game = embark("legacy", "solar");
  game.stores.ore = 307;
  const old = JSON.parse(writeSave(game));
  old.version = 14;
  for (const key of ["firstDrive", "industry", "wrecks"]) delete old.game[key];
  const g = parseSave(JSON.stringify(old));
  expect(g.firstDrive).toBe(false);
  expect(g.ship.drive).toBe("solar");
  expect(g.stores.ore).toBe(307);
  expect(g.industry).toEqual([]);
  expect(g.wrecks).toEqual([]);
  expect(() => step(g, [])).not.toThrow();
});

it("buys another skiff with its own drive and leaves the first ship in port", () => {
  const g = embark("Yard");
  obey(g, { type: "first-drive", drive: "solar" });
  const original = g.called;
  const buy = { type: "buy-skiff", drive: "steam" } as const;
  g.coin = 0;
  expect(obey(g, buy)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  g.coin = 500;
  expect(obey(g, buy)).toMatchObject([{ type: "launched" }]);
  expect(g.coin).toBeLessThan(500);
  expect(obey(g, { type: "take-ship", which: 0 })).toEqual([]);
  expect(g.ship.drive).toBe("steam");
  expect(g.laidUp[0]).toMatchObject({ called: original, ship: { drive: "solar" } });
  expect(parseSave(writeSave(g))).toEqual(g);
});

it("preserves timber loaded first and unloads only surplus coal in bulk", () => {
  const g = embark("Carriage", "steam");
  Object.assign(g.ship.hold, { timber: 0, coal: 0, provisions: 0 });
  Object.assign(g.stores, { timber: 6, coal: 6 });
  for (const good of ["timber", "coal"] as const)
    expect(obey(g, { type: "load", good, amount: 6 })).toEqual([]);
  expect(bunker(g.ship)).toEqual({ timber: 6, coal: 2 });
  expect(cargoWeight(g.ship)).toBe(4);
  expect(everythingAshore(g)).toEqual([["coal", 4]]);
});

it("waits to remove a steam engine until the fuel can go in the hold", () => {
  const g = embark("Weight", "steam");
  Object.assign(g.ship.hold, { coal: 8, provisions: 0, timber: capacity(g) / 2 });
  g.jobs.push({ drive: "sail", for: g.called, ticks: 0 });
  expect(collect(g)).toEqual([]);
  expect(g.ship.drive).toBe("steam");
  g.ship.hold.timber -= 4;
  collect(g);
  expect(g.ship.drive).toBe("sail");
  expect(cargoWeight(g.ship)).toBe(capacity(g));
});

it("keeps drifting wrecks separate from permanent sites and salvages them only at anchor", () => {
  const g = embark("Flotsam");
  const b = addBoat(g, "trader");
  Object.assign(b.ship, { x: g.ship.x, y: g.ship.y });
  const n = g.world.sites.length;
  founder(g, b);
  const h = parseSave(writeSave(g));
  const order = { type: "salvage", wreck: b.id } as const;
  h.ship.anchored = false;
  expect(obey(h, order)).toMatchObject([{ type: "refused" }]);
  h.ship.anchored = true;
  expect(obey(h, order)).toEqual([]);
  expect(h.ship.hold.salvage).toBe(3);
  expect(h.wrecks).toEqual([]);
  expect(h.world.sites.length).toBe(n);
});

it("shares space between two selected goods and can come back empty", () => {
  // A skiff cannot cross the deep channel in this fixture. One shelf of timber exceeds a sloop's hold.
  const { game: g, holdings } = archipelago(1, { buildings: ["storehouse"] });
  g.xp = xpFor(4);
  const h = holdings[0];
  if (!h) throw Error("Missing holding");
  const captain = commission(
    g,
    g.home,
    {
      order: {
        kind: "supply",
        from: g.home,
        to: h.island,
        cargo: { out: ["timber", "ore"], back: [] },
      },
    },
    { kind: "sloop" },
  );
  Object.assign(g.stores, { timber: 60, ore: 60, provisions: 30 });
  h.stores.fibre = 4;
  passFor(g, 1 / 12);
  expect(captain.ship.hold.timber).toBeGreaterThan(0);
  expect(captain.ship.hold.ore).toBeGreaterThan(0);
  passFor(g, 4);
  expect(g.stores.fibre).toBe(0);
});

it("limits momentum even if the helm is already at half ahead", () => {
  const g = embark("Slip");
  const { ship, world } = g;
  const top = HULLS.skiff.speed;
  Object.assign(ship, { anchored: false, sail: 1, speed: top });
  sail(ship, world, 0, handlingOf(g));
  expect(ship.speed).toBeLessThanOrEqual(top * (HELM.sails[1] as number));
});

it("takes a local collector's output home, then loses the works with the outpost", () => {
  const game = embark("Round");
  const { world, home } = game;
  const land = islandById(world, home);
  const island = world.islands.find(
    (i) =>
      i.id !== home &&
      i.region === land.region &&
      world.sites.some(
        (s) => s.island === i.id && s.stock > 4 && SITE_KINDS[s.kind].good !== "provisions",
      ),
  );
  if (!island) throw Error("Missing local island");
  const site = world.sites.find(
    (s) => s.island === island.id && s.stock > 4 && SITE_KINDS[s.kind].good !== "provisions",
  );
  if (!site) throw Error("Missing coastal site");
  island.seen = true;
  site.known = true;
  const good = SITE_KINDS[site.kind].good;
  anchorBy(game, island);
  game.coin = 500;
  const holding = hold(game, island.id);
  expect(obey(game, { type: "collector", site: site.id })).toEqual([]);
  expect(obey(game, { type: "warehouse" })).toEqual([]);
  anchorHome(game);
  expect(obey(game, { type: "collector", site: site.id })).toMatchObject([{ type: "refused" }]);
  game.tick += ticksIn(1);
  passCollectors(game);
  expect(holding.stores[good]).toBe(4);
  const depot = depotOn(game, island.id);
  if (!depot) throw Error("Missing stores");
  expect(fullness(depot)).toBeCloseTo(4 / 90);
  game.stores.provisions = 45;
  commission(game, home, {
    order: { kind: "supply", from: island.id, to: home, cargo: { out: [good], back: [] } },
  });
  passFor(game, 5);
  expect(game.stores[good]).toBe(4);
  expect(holding.stores[good]).toBe(0);
  obey(game, { type: "abandon", island: island.id });
  expect(game.industry).toEqual([]);
});
