import { expect, it } from "vitest";
import { routeDetails } from "../../src/app/captains";
import { placeName } from "../../src/app/ships";
import { ticksIn } from "../../src/sim/state";
import { commission } from "../helpers/routes";
import { sale, shipping } from "../helpers/shipping";

it("tracks the port of call and ETA on a selling voyage, then the homeward crossing", () => {
  const { game } = shipping();
  const order = sale(game);
  const captain = commission(game, order.to, {
    order,
    leg: { from: game.home, left: game.tick, lands: game.tick + ticksIn(2) },
  });
  const destination = placeName(game, order.to);
  expect(routeDetails(game, captain)).toMatchObject({
    title: "Trade route",
    where: expect.stringContaining(`On the way to ${destination}, there in 2`),
    stops: [
      { name: destination, current: true, instructions: expect.stringContaining("Sell Timber") },
    ],
  });
  captain.leg = { from: order.to, left: game.tick, lands: game.tick + ticksIn(1) };
  captain.island = game.home;
  expect(routeDetails(game, captain)).toMatchObject({
    where: expect.stringContaining("On the way to home"),
    stops: [{ current: false }],
  });
  captain.order = null;
  expect(routeDetails(game, captain)).toBeNull();
});
