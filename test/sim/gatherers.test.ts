import { expect, it } from "vitest";
import { openingLine } from "../../src/app/talking";
import { TRAFFIC } from "../../src/content/boats";
import { UR_GAMESH } from "../../src/content/ur-gamesh";
import { accost, keepCompany, passBoats } from "../../src/sim/boats";
import { watersOf } from "../../src/sim/depths";
import { chooseAct } from "../../src/sim/foe";
import { embark, embarkInSea, type Game, obey } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Boat } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { inUr } from "../../src/sim/temples";
import { regionAt } from "../../src/sim/world";
import { addBoat } from "../helpers/fight";

function crossing() {
  const home = embark("altar");
  keepCompany(home);
  expect(home.boats.some((b) => b.kind === "gatherer")).toBe(false);
  const sea = home.world.regions.find((r) => r.name === UR_GAMESH);
  if (!sea) throw Error("missing sea");
  const start = embarkInSea("altar", sea.id);
  const game = embark("altar");
  game.region = sea.id;
  Object.assign(game.ship, { x: start.ship.x, y: start.ship.y, anchored: false });
  Object.assign(game.ship, { kind: "cutter", drive: "sail", gear: ["muskets"], hands: 4 });
  game.ship.hold.oil = 0;
  obey(game, { type: "rudder", to: 0 });
  keepCompany(game);
  const boat = game.boats.find((b) => b.kind === "gatherer");
  if (!boat) throw Error("no Gatherer");
  expect(inUr(game.world, boat.ship)).toBe(true);
  expect(strengthOf(boat.ship)).toBeLessThanOrEqual(strengthOf(game.ship));
  expect(strengthOf(boat.ship)).toBeGreaterThan(strengthOf(game.ship) / 2);
  game.boats = [boat];
  return { game, boat };
}

function think(game: Game, boat: Boat, gap: number) {
  Object.assign(boat.ship, { x: game.ship.x + gap, y: game.ship.y, turn: 0 });
  game.tick += TRAFFIC.think - ((game.tick + boat.id) % TRAFFIC.think);
  return passBoats(game);
}

it("hunts a cutter, can be outrun, then hails and takes the toll", () => {
  const { game, boat } = crossing();
  think(game, boat, 500);
  expect(boat.mood).toBe("chasing");
  think(game, boat, TRAFFIC.shake + 100);
  expect(boat.mood).toBe("sailing");
  expect(think(game, boat, 100)[0]?.type).toBe("hailed");
  expect(openingLine(game)).toBe(
    "Evening! Lovely ship! Anybody aboard religious? Anybody want to be?",
  );
  const g = parseSave(writeSave(game));
  const coin = g.coin;
  obey(g, { type: "pay-toll" });
  expect(g.coin).toBeLessThan(coin);
  expect(g.meeting).toBeNull();
  expect(g.boats[0]?.shy).toBeGreaterThan(g.tick);
});

it("a first cutter with four hands and muskets can beat one", () => {
  const { game, boat } = crossing();
  think(game, boat, 100);
  obey(game, { type: "attack" });
  for (let i = 0; i < 100 && game.battle?.stage === "fight"; i++)
    obey(game, { type: "battle", act: chooseAct(game, game.battle.turn) });
  expect(game.losses).toBe(0);
  expect(game.battle?.stage).toBe("spoils");
});

it("fights by the usual rules, including a loss", () => {
  const { game, boat } = crossing();
  think(game, boat, 100);
  obey(game, { type: "attack" });
  expect(game.battle?.fighters).toHaveLength(2);
  obey(game, { type: "battle", act: { do: "aim", target: "hold" } });
  for (let i = 0; i < 100 && game.battle?.stage === "fight"; i++)
    obey(game, { type: "battle", act: { do: "end" } });
  expect(game.losses).toBe(1);
  expect(game.ship.kind).toBe("skiff");
  expect(game.battle).toBeNull();
  expect(parseSave(writeSave(game)).losses).toBe(1);
});

it.each(["burned", "kept"])("stands down for good after %s", (result) => {
  const { game, boat } = crossing();
  const gamesh = game.world.islands.find((i) => i.name === "Gamesh");
  if (!gamesh) throw Error("no Gamesh");
  game.claims.conflicts.push({ island: gamesh.id, result });
  expect(accost(game, boat)).toEqual([]);
  passBoats(game);
  keepCompany(game);
  expect(game.boats.some((b) => b.kind === "gatherer")).toBe(false);
});

it("never crosses the border or calls across it", () => {
  const { game, boat } = crossing();
  const away = game.world.regions.find((r) => r.name !== UR_GAMESH && r.difficulty === 2);
  if (!away) throw Error("no other sea");
  Object.assign(game.ship, { x: away.x, y: away.y });
  expect(accost(game, boat)).toEqual([]);
  Object.assign(boat.ship, { x: away.x, y: away.y });
  // A save made before the boats are next looked over still has to open.
  const saved = parseSave(writeSave(game));
  passBoats(saved);
  expect(saved.boats.some((b) => b.kind === "gatherer")).toBe(false);
  passBoats(game);
  expect(game.boats).not.toContain(boat);
});

it("takes an easy passing trader while the player is left in peace", () => {
  const { game, boat } = crossing();
  game.quiet = game.tick + TRAFFIC.think * 2;
  const prey = addBoat(game, "trader", {
    x: game.ship.x + 120,
    y: game.ship.y,
    hands: 2,
    gear: [],
  });
  think(game, boat, 100);
  expect(game.boats).not.toContain(prey);
  expect(game.meeting).toBeNull();
});

it.each(["patrol", "armed trader", "fleet trader"])("spares a passing %s", (kind) => {
  const { game, boat } = crossing();
  game.quiet = game.tick + TRAFFIC.think * 2;
  const other = addBoat(game, kind === "patrol" ? "patrol" : "trader", {
    x: game.ship.x + 120,
    y: game.ship.y,
    gear: kind === "armed trader" ? ["muskets"] : [],
  });
  if (kind === "fleet trader") other.fleet = 1;
  think(game, boat, 100);
  expect(game.boats).toContain(boat);
  expect(game.boats).toContain(other);
});

it("holds a visible Gatherer inside the border while the player stays in Ur-Gamesh", () => {
  const { game, boat } = crossing();
  const leg = watersOf(game.world).legs.find((l) => l.from.region === game.region);
  if (!leg) throw Error("missing border");
  const { from, to } = leg;
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  // Just inside the line halfway between the two centres, sailing straight out.
  const x = (from.x + to.x) / 2 - Math.cos(heading);
  const y = (from.y + to.y) / 2 - Math.sin(heading);
  Object.assign(game.ship, { x, y });
  expect(inUr(game.world, game.ship)).toBe(true);
  Object.assign(boat.ship, { x, y, heading, speed: 120 });
  game.tick = 1;
  passBoats(game);
  expect(game.boats).toContain(boat);
  expect(inUr(game.world, boat.ship)).toBe(true);

  // Across the line the player is in the stopover, out of the Gatherer's reach.
  game.ship.x += 2 * Math.cos(heading);
  game.ship.y += 2 * Math.sin(heading);
  expect(regionAt(game.world, game.ship).ring).toBe("stopover");
  passBoats(game);
  expect(game.boats).not.toContain(boat);
});
