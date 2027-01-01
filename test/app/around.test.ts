import { describe, expect, it } from "vitest";
import { aroundShip } from "../../src/app/around";
import { newGame } from "../../src/sim/game";
import { addBoat } from "../helpers/fight";

/** Two islands north and east of the ship, one further off, and one nobody has seen, closest of all. */
function start() {
  const game = newGame("Trivet Major");
  game.boats = [];
  const { x, y } = game.ship;
  const places = [
    { name: "North Rock", x, y: y - 660 },
    { name: "East Rock", x: x + 990, y },
    { name: "Far Rock", x: x + 5000, y },
    { name: "Secret Rock", x: x - 200, y, seen: false },
  ];
  const [first] = game.world.islands;
  if (!first) throw new Error("no islands");
  game.world.islands = places.map((p) => ({ ...first, reach: 0, seen: true, ...p }));
  return game;
}

describe("what is around the ship, in words", () => {
  it("is the nearest islands that have been seen, with the course to each and how far it is", () => {
    const says = aroundShip(start());
    expect(says).toContain("North Rock at 0°, 20 lengths off");
    expect(says).toContain("East Rock at 90°, 30 lengths off");
    expect(says.indexOf("North")).toBeLessThan(says.indexOf("East"));
  });

  it("gives nothing away that hasn't been seen", () => {
    expect(aroundShip(start())).not.toContain("Secret Rock");
  });

  it("names the boats close enough to make out, and nothing further", () => {
    const game = start();
    const near = addBoat(game, "trader");
    Object.assign(near.ship, { x: game.ship.x, y: game.ship.y + 330 });
    near.name = "Plain Sequel";
    const far = addBoat(game, "trader");
    Object.assign(far.ship, { x: game.ship.x, y: game.ship.y + 9000 });
    far.name = "Late Heron";
    const says = aroundShip(game);
    expect(says).toContain("Plain Sequel at 180°, 10 lengths off");
    expect(says).not.toContain("Late Heron");
  });

  it("says so if there is nothing", () => {
    const game = start();
    game.world.islands = [];
    expect(aroundShip(game)).toContain("Nothing but sea");
  });
});

it("reads the crossing needed for a nearby island only while it is out of reach", () => {
  const g = newGame("Outward");
  const island = g.world.islands.find((i) => g.world.regions[i.region]?.difficulty === 1);
  if (!island) throw Error("Missing island");
  for (const i of g.world.islands) i.seen = i === island;
  expect(aroundShip(g)).toContain("This ship is one step short. It will be battered.");
  g.ship.kind = "cutter";
  expect(aroundShip(g)).not.toContain("This ship will be battered.");
});
