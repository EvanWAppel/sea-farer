import { expect, it } from "vitest";
import { watersOf } from "../../src/sim/depths";
import { embark } from "../../src/sim/game";
import { barToRock, withRock } from "../../src/sim/story";

it("checks a clear berth that preserves crossings", () => {
  const { world } = embark("noodles");
  const slurp = world.islands.find((i) => i.name === "Slurp");
  if (!slurp) throw Error("Missing Slurp");
  const before = { ...world, islands: world.islands.filter((i) => i !== slurp) };
  expect(barToRock(before, slurp)).toBeNull();
  expect(watersOf(withRock(before, slurp)).crossings).toEqual(watersOf(before).crossings);
});
