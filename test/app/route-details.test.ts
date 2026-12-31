import { expect, it } from "vitest";
import { routeDetails } from "../../src/app/captains";
import { placeName } from "../../src/app/ships";
import { type Supply, ticksIn } from "../../src/sim/state";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

it("tracks the port of call and ETA on an automatic run, then the homeward crossing", () => {
  const { game, a } = shipping();
  const order: Supply = { kind: "supply", from: game.home, to: a.island };
  const captain = commission(game, a.island, {
    order,
    leg: { from: game.home, left: game.tick, lands: game.tick + ticksIn(2) },
  });
  const destination = placeName(game, a.island);
  expect(routeDetails(game, captain)).toMatchObject({
    title: "Automatic supply",
    where: expect.stringContaining(`On the way to ${destination}, there in 2`),
    stops: [
      { name: destination, current: true, instructions: expect.stringContaining("Carry what") },
    ],
  });
  captain.leg = { from: a.island, left: game.tick, lands: game.tick + ticksIn(1) };
  captain.island = game.home;
  expect(routeDetails(game, captain)).toMatchObject({
    where: expect.stringContaining("On the way to home"),
    stops: [{ current: false }],
  });
  captain.order = null;
  expect(routeDetails(game, captain)).toBeNull();
});

it("distinguishes outbound goods from pickups on two-port trade routes", () => {
  const { game, a } = shipping();
  const captain = commission(game, game.home, {
    order: {
      kind: "supply",
      from: game.home,
      to: a.island,
      cargo: { out: ["timber"], back: ["ore"] },
    },
  });
  expect(routeDetails(game, captain)).toMatchObject({
    where: "At home",
    stops: [{ instructions: "Deliver Timber · Pick up Ore" }],
    finish: "Return home",
  });
});

it("shows what the workshop lacks now and the suspended circuit that follows it", () => {
  const { game, a, b } = shipping();
  const captain = commission(game, game.home, {
    order: { kind: "supply", from: game.home, to: a.island, workshop: true },
    after: {
      kind: "supply",
      from: game.home,
      to: b.island,
      stops: [{ island: b.island, good: "provisions", amount: 7, target: true }],
    },
  });
  a.stores.planks = 3;
  expect(routeDetails(game, captain)).toMatchObject({
    title: "Build a workshop",
    stops: [{ instructions: "Still needed · 5 planks and 4 metal" }],
    after: expect.stringContaining("Top up to 7 Provisions"),
  });
  a.stores.metal = 9;
  delete captain.after;
  expect(routeDetails(game, captain)).toMatchObject({
    stops: [{ instructions: "Still needed · 5 planks and 0 metal" }],
    finish: "The ship then returns home and waits.",
  });
});
