import { expect, it } from "vitest";
import { crossings, crossingTimes, secondsAcross } from "../../src/bot/crossings";
import { CROSSING } from "../../src/content/tuning";
import { embark } from "../../src/sim/game";

const game = embark("hours");
it("takes three to five minutes to cross in fair weather", () => {
  const legs = crossings(game.world);
  expect(legs.filter((l) => l.kind === "cutter")).toHaveLength(2);
  expect(legs.filter((l) => l.kind === "sloop")).toHaveLength(4);
  expect(legs.filter((l) => l.kind === "brig")).toHaveLength(6);
  const sample = legs.filter((l) => l.kind === "cutter");
  for (const [kind, ring] of [
    ["sloop", "rim"],
    ["brig", "rim"],
    ["frigate", "deep"],
    ["frigate", "inner"],
  ] as const) {
    const leg = legs.find((l) => l.kind === kind && l.to.ring === ring);
    if (!leg) throw Error("missing crossing");
    sample.push(leg);
  }
  // Include the shortest crossing as well. Small samples can miss a wind
  // shift, so use the survey's 41 departures on this subset of the routes.
  for (const from of ["What the Tide Kept", "It Knows the Way"]) {
    const short = legs.find((l) => l.from.name === from && l.to.ring === "deep");
    if (!short) throw Error("missing short crossing");
    if (!sample.includes(short)) sample.push(short);
  }
  for (const leg of sample) {
    const { median: seconds } = crossingTimes(game, leg);
    expect(seconds).toBeGreaterThanOrEqual(180 - 15);
    expect(seconds).toBeLessThanOrEqual(300 + 15);
  }
});

it.each(["sloop", "frigate"] as const)("brings a %s across every rim passage both ways", (kind) => {
  const legs = crossings(game.world).filter((l) => l.to.ring === "rim");
  expect(legs).toHaveLength(12);
  for (const { from, to } of legs) {
    for (const leg of [
      { from, to, kind },
      { from: to, to: from, kind },
    ]) {
      for (let i = 0; i < 8; i++) {
        const hour = (i * CROSSING.days * 24) / 8;
        expect(
          secondsAcross(game, leg, hour),
          `${leg.from.name} to ${leg.to.name} at ${hour}`,
        ).toBeLessThan(Infinity);
      }
    }
  }
});

it("measures a fresh cutter under sail even if the measuring game already has steam", () => {
  const leg = crossings(game.world).find((l) => l.kind === "cutter");
  if (!leg) throw Error("no first crossing");
  const old = embark("hours", "steam");
  expect(secondsAcross(old, leg, 12)).toBe(secondsAcross(game, leg, 12));
});
