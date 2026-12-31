import { expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { TRAFFIC } from "../../src/content/boats";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { boatOfCaptain } from "../../src/sim/convoy";
import { embark, obey, step } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { addBoat } from "../helpers/fight";
import { ordinaryWaters } from "../helpers/game";
import { commission } from "../helpers/routes";

function chase(captain = false) {
  const game = embark("Compass");
  const c = captain ? commission(game, game.home) : null;
  const boat = addBoat(game, "trader", { x: game.ship.x + TRAFFIC.hail + 300, y: game.ship.y });
  const to = { x: boat.ship.x, y: boat.ship.y };
  expect(obey(game, { type: "course", speed: 2, id: c?.id ?? null, to, chase: boat.id })).toEqual(
    [],
  );
  return { game, boat, c };
}
it("follows the live position after reload, slows and automatically hails at close quarters", () => {
  const { game, boat } = chase();
  const copy = parseSave(writeSave(game));
  expect(copy.course?.chase).toBe(boat.id);
  const ship = copy.boats[0]?.ship;
  if (!ship) throw Error("No ship");
  Object.assign(ship, { x: copy.ship.x + 40, y: copy.ship.y });
  step(copy, []);
  expect(copy.ship.sail).toBeLessThanOrEqual(1);
  expect(copy.meeting?.boat).toBe(boat.id);
  expect(copy.course).toBeUndefined();
});
it("ends the pursuit when a contact disappears", () => {
  const { game } = chase();
  game.boats = [];
  step(game, []);
  expect(game.course).toBeUndefined();
  expect(game.meeting).toBeNull();
});
it("uses the pursuing captain's position to hail and leaves the route paused", () => {
  const { game, c, boat } = chase(true);
  const own = c && boatOfCaptain(game, c);
  if (!own) throw Error("Missing captain");
  Object.assign(own.ship, { x: boat.ship.x + 40, y: boat.ship.y });
  step(game, []);
  expect(game.meeting).toMatchObject({ boat: boat.id, via: c.id });
  expect(c.course?.arrived).toBe(true);
  expect(parseSave(writeSave(game)).meeting).toEqual(game.meeting);
  expect(obey(game, { type: "talk" })[0]?.type).not.toBe("refused");
  expect(obey(game, { type: "part" })[0]?.type).toBe("parted");
});

function pursuePatrol(captain = false) {
  const game = embark("Compass");
  const c = captain ? commission(game, game.home) : null;
  ordinaryWaters(game.world);
  const enemy = game.powers[0];
  if (!enemy) throw Error("Missing power");
  enemy.terms.kind = "war";
  const boat = addBoat(game, "patrol", {}, { flag: enemy.id, mood: "chasing" });
  const to = { x: boat.ship.x, y: boat.ship.y };
  expect(obey(game, { type: "course", speed: 1, id: c?.id ?? null, to, chase: boat.id })).toEqual(
    [],
  );
  return { game, boat, c };
}

it("returns battle-joined and ends the pursuit when the patrol is hunting us", () => {
  const { game } = pursuePatrol();
  const events = step(game, []);
  expect(game.battle).not.toBeNull();
  expect(events.map((e) => e.type)).toContain("battle-joined");
  expect(game.course).toBeUndefined();
});

it("shows the fight in the session that pursued the patrol", () => {
  const { game } = pursuePatrol();
  const session = new Session(game);
  session.frame(1000 / TICKS_PER_SECOND);
  expect(game.battle).not.toBeNull();
  expect(session.scene).not.toBeNull();
});

it("relays a captain's hail to a hunting patrol and waits for orders", () => {
  const { game, c, boat } = pursuePatrol(true);
  const own = c && boatOfCaptain(game, c);
  if (!own) throw Error("Missing captain");
  Object.assign(own.ship, { x: boat.ship.x + 40, y: boat.ship.y });
  step(game, []);
  expect(game.battle).toBeNull();
  expect(game.meeting).toMatchObject({ boat: boat.id, via: c.id });
  expect(c.course?.chase).toBeUndefined();
  expect(c.course?.arrived).toBe(true);
});
