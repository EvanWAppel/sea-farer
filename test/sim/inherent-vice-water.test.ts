import { expect, it } from "vitest";
import { rules as r, SEA } from "../../src/content/seas/inherent-vice-words";
import { xpFor } from "../../src/sim/experience";
import { thePlanet } from "../../src/sim/frozen";
import { embarkInSea, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import { noticeRange, tail, water } from "../../src/sim/seas/inherent-vice-water";
import { anchorBy } from "../helpers/game";

function setup() {
  const sea = thePlanet().world.regions.find((s) => s.name === SEA);
  if (!sea) throw Error(SEA);
  const g = embarkInSea("six currents", sea.id);
  step(g, []);
  return { sea, g };
}
it("turns to fishing and drops the tail on the circle, with six timed ways out", () => {
  const { sea, g } = setup();
  const boat = tail(g);
  if (!boat) throw Error("missing boat");
  expect(dist(g.ship, boat)).toBeCloseTo(500);
  expect(noticeRange(g, 900)).toBeGreaterThan(1);
  g.ship.heading += Math.PI;
  water(g);
  expect(tail(g)?.fishing).toBe(true);
  const centre = { x: sea.x + r.circle.x, y: sea.y + r.circle.y };
  Object.assign(g.ship, {
    x: centre.x + r.circle.radius - 1,
    y: centre.y,
    heading: Math.PI,
    sail: 2,
  });
  water(g);
  expect(tail(g)).toBeUndefined();
  expect(noticeRange(g, 900)).toBe(1);
  expect(g.ship.y).toBeGreaterThan(centre.y);
  expect(dist(g.ship, centre)).toBeCloseTo(r.circle.radius);
  const loaded = parseSave(writeSave(g), true);
  loaded.ship.heading = 0;
  water(loaded);
  expect(dist(loaded.ship, centre)).toBeGreaterThan(r.circle.radius);
  expect(tail(loaded)).toBeUndefined();
});
it("tears the horizon once and saves the gap", () => {
  const { sea, g } = setup();
  const x = sea.x + r.canvas.x,
    y = sea.y + r.canvas.y;
  const hp = g.ship.hull;
  Object.assign(g.ship, { x, y });
  water(g);
  expect(g.ship.hull).toBe(hp - r.canvas.damage);
  const copy = parseSave(writeSave(g), true);
  Object.assign(copy.ship, { x: x + r.canvas.width, y });
  water(copy);
  Object.assign(copy.ship, { x, y });
  water(copy);
  expect(copy.ship.hull).toBe(hp - r.canvas.damage);
});
it("keeps distant boats away until a turn even outside this sea", () => {
  const { g } = setup();
  const motive = g.world.islands.find((i) => i.name === "Motive");
  if (!motive) throw Error("missing shore");
  anchorBy(g, motive);
  g.xp = xpFor(7);
  obey(g, { type: "sea-buy", item: "false-front" });
  const home = g.world.islands.find((i) => i.id === g.home);
  if (!home) throw Error("home");
  g.region = home.region;
  Object.assign(g.ship, { x: home.x + home.reach + 60, y: home.y, anchored: false });
  expect(noticeRange(g, 900)).toBe(0);
  expect(noticeRange(g, 50)).toBe(1);
  g.ship.heading += Math.PI;
  step(g, []);
  expect(noticeRange(g, 900)).toBe(1);
});

it("stays astern across a change of course", () => {
  const { g } = setup();
  g.ship.heading = Math.PI / 2;
  water(g);
  expect(tail(g)?.x).toBeCloseTo(g.ship.x);
  expect(tail(g)?.y).toBeCloseTo(g.ship.y - 500);
});
