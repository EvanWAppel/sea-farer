import { expect, it } from "vitest";
import { boatLog, legProgress } from "../../src/app/flotilla";
import { officialName } from "../../src/app/places";
import { captainRoom } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { ticksIn } from "../../src/sim/state";
import { addBoat } from "../helpers/fight";
import { homeSite } from "../helpers/game";
import { commission } from "../helpers/routes";
import { sale, shipping } from "../helpers/shipping";

it("counts provisions for the treadmill paddles even with oil aboard", () => {
  const { game } = shipping();
  game.ship.drive = "horse";
  game.ship.hold = noGoods({ provisions: 3 });
  const fuel = () => boatLog(game).gauges.find((g) => g.spot === "gauge");
  expect(fuel()).toMatchObject({ name: "Provisions", value: "3" });
  game.ship.hold.oil++;
  expect(fuel()?.value).toBe("3");
  game.ship.hold.provisions--;
  expect(fuel()?.value).toBe("2");
});

it("displays the flagship's steam bunker separately from its freight", () => {
  const { game } = shipping();
  Object.assign(game.ship, {
    drive: "steam",
    hull: 65,
    rig: 70,
    hold: noGoods({ coal: 10, timber: 1 }),
  });
  const row = boatLog(game);
  expect(row.id).toBeNull();
  expect(row.drive).toBe("Steam");
  expect(row.hull).toBe("Skiff");
  expect(row.gauges).toMatchObject([
    { name: "Hull", value: "65%", share: 0.65 },
    { name: "Engine", value: "70%", share: 0.7 },
    { name: "Fuel", value: "8/8", share: 1 },
    { name: "Crew", value: "3/5", share: 0.6 },
    { name: "Hold", value: "4/40", share: 0.1 },
  ]);
  expect(row.cargo).toContain("2 coal");
});

it("shows the ship's actual charge and personal cargo capacity rather than the flagship's", () => {
  const { game } = shipping();
  const c = commission(
    game,
    game.home,
    { called: "Ferry" },
    { drive: "solar", charge: 0.3, hold: noGoods({ ore: 2 }) },
  );
  const row = boatLog(game, c);
  expect(row.id).toBe(c.id);
  expect(row.called).toBe("Ferry");
  expect(row.gauges[2]).toMatchObject({ name: "Battery", value: "30%", share: 0.3 });
  expect(row.gauges[4]?.value).toBe(`6/${captainRoom(c)}`);
  expect(boatLog(game).gauges[2]).toMatchObject({ value: "—", share: null });
});

it("tracks the active leg only, including the return to the loading port", () => {
  const { game, a } = shipping();
  const c = commission(game, a.island, {
    order: sale(game, a.island),
    leg: { from: game.home, left: 0, lands: ticksIn(1) },
  });
  game.tick = ticksIn(0.25);
  expect(legProgress(game, c)).toBe(0.25);
  expect(boatLog(game, c).activity).toContain(officialName(game, a.island));
  c.island = game.home;
  c.leg = { from: a.island, left: ticksIn(1), lands: ticksIn(2) };
  expect(legProgress(game, c)).toBe(0);
  game.tick = ticksIn(1.5);
  expect(legProgress(game, c)).toBe(0.5);
  game.tick = ticksIn(3);
  expect(legProgress(game, c)).toBe(1);
  c.course = { x: 1, y: 1, speed: 1 };
  expect(legProgress(game, c)).toBeNull();
  c.leg = null;
  delete c.course;
  expect(legProgress(game, c)).toBeNull();
});

it("shows the suspended route, live activity and the named people aboard", () => {
  const { game, a } = shipping();
  const site = homeSite(game, "coal");
  const c = commission(game, a.island, {
    order: sale(game, a.island),
    course: {
      x: site.x,
      y: site.y,
      speed: 1,
      arrived: true,
      harvest: { site: site.id, progress: 0 },
    },
  });
  c.xp = 23;
  c.ship.logbook = {
    standing: 0,
    xp: 31,
    port: a.island,
    crew: [{ name: "Juno", xp: 12, origin: a.island }],
  };
  const row = boatLog(game, c);
  expect(row.activity).toContain("Harvesting · Coal seam");
  expect(row.orders).toContain("Paused");
  expect(row.orders).toContain(officialName(game, a.island));
  expect(row.port).toBe(officialName(game, a.island));
  expect(row.captain).toMatchObject({ name: c.name, xp: 23 });
  expect(row.crew[0]).toMatchObject({ name: "Juno", xp: 12 });
  expect(row.xp).toBe(31);
});

it("names the selected vessel being pursued from every command, without confusing it with an earlier boat", () => {
  const { game } = shipping();
  addBoat(game, "pirate");
  const target = addBoat(game, "pirate", {}, { name: "Last Light" });
  game.course = { x: target.ship.x, y: target.ship.y, speed: 1, chase: target.id };
  const c = commission(game, game.home, { course: { ...game.course } });
  expect(boatLog(game).activity).toBe("Closing to hail Last Light");
  expect(boatLog(game, c).activity).toBe("Closing to hail Last Light");
  game.boats = [];
  expect(boatLog(game).activity).toBe("Half ahead");
});

it("keeps Clara's lesson targets on the flagship gauges across changes of drive", () => {
  const { game } = shipping();
  for (const drive of ["sail", "steam", "solar"] as const) {
    game.ship.drive = drive;
    expect(boatLog(game).gauges.map((r) => r.spot)).toEqual([
      "hull",
      "rig",
      "gauge",
      "crew",
      "hold",
    ]);
  }
});
