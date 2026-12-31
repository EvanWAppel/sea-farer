import { expect, it } from "vitest";
import { boatFor } from "../../src/sim/convoy";
import { embark, obey, step } from "../../src/sim/game";
import { claimsHere, depotOn } from "../../src/sim/holdings";
import { validRun } from "../../src/sim/itinerary";
import { marketPort } from "../../src/sim/market-route";
import { parseSave, writeSave } from "../../src/sim/save";
import { anchorBy, anchorHome } from "../helpers/game";
import { commission } from "../helpers/routes";

function birch() {
  const game = embark("visits");
  const island = game.world.islands.find((i) => i.name === "Birch Landing");
  if (!island) throw Error("No Birch Landing");
  island.seen = true;
  const order = {
    kind: "supply",
    from: game.home,
    to: island.id,
    market: { sell: "timber", budget: 0 },
  } as const;
  return { game, island, order };
}

it("keeps the market locked until the anchor drops and remembers the visit after sailing home", () => {
  const { game, island, order } = birch();
  anchorBy(game, island);
  game.ship.anchored = false;
  step(game, []);
  expect(marketPort(game, island.id)).toBeNull();
  expect(validRun(game, order)).toBe(false);
  obey(game, { type: "anchor", down: true });
  expect(validRun(game, order)).toBe(true);
  obey(game, { type: "anchor", down: false });
  anchorHome(game);
  step(game, []);
  const loaded = parseSave(writeSave(game));
  expect(validRun(loaded, order)).toBe(true);
  expect(depotOn(loaded, island.id)).toBeNull();
  expect(claimsHere(loaded)).toHaveLength(0);
});

it("uses the captain's actual anchor, not the copied hull or the destination, and leaves claims to the flagship", () => {
  const { game, island, order } = birch();
  anchorBy(game, island);
  const { x, y } = game.ship;
  anchorHome(game);
  const c = commission(
    game,
    game.home,
    { course: { x, y, speed: 1, arrived: true } },
    { x, y, anchored: true },
  );
  const boat = boatFor(game, c, { x, y });
  game.boats.push(boat);
  Object.assign(boat.ship, { x, y, anchored: false, sail: 0, speed: 0 });
  step(game, []);
  expect(validRun(game, order)).toBe(false);
  delete c.course?.arrived;
  step(game, []);
  expect(boat.ship.anchored).toBe(true);
  expect(validRun(game, order)).toBe(true);
  expect(claimsHere(game)).toHaveLength(0);
  expect(depotOn(game, island.id)).toBeNull();
  expect(validRun(parseSave(writeSave(game)), order)).toBe(true);
});

it("credits logged market visits on upgrade and gives no credit for sight alone", () => {
  const { game, island, order } = birch();
  const file = JSON.parse(writeSave(game));
  file.version = 20;
  delete file.game.visitedMarkets;
  expect(validRun(parseSave(JSON.stringify(file)), order)).toBe(false);
  file.game.ship.logbook.port = island.id;
  expect(validRun(parseSave(JSON.stringify(file)), order)).toBe(true);
});

it("rejects invalid or repeated ports in visit history", () => {
  const { game, island } = birch();
  for (const visitedMarkets of [[island.id, island.id], [-1], ["harbour"], null]) {
    const file = JSON.parse(writeSave(game));
    file.game.visitedMarkets = visitedMarkets;
    expect(() => parseSave(JSON.stringify(file))).toThrow(/market visits/);
  }
});
