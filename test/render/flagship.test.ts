import { expect, it } from "vitest";
import { drawFlagshipName } from "../../src/render/boats";
import { xpFor } from "../../src/sim/experience";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { playerTitle, titleAt } from "../../src/sim/titles";
import { fakeCanvas } from "../helpers/canvas";
import { SCREEN } from "../helpers/view";

it.each([
  ["man", "Baron", "Count", "Duke", "Prince", "King", "Emperor"],
  ["woman", "Baroness", "Countess", "Duchess", "Princess", "Queen", "Empress"],
  ["neither", "Holder", "Reckoner", "Grace", "Heir", "Crown", "Throne"],
] as const)("assigns each five levels a rank for %s, never conquest by XP", (gender, ...ranks) => {
  for (const [i, title] of ["the wanderer", "peregrine", "boss", ...ranks].entries()) {
    for (let level = i * 5 + 1; level <= i * 5 + 5; level++)
      expect(titleAt(level, gender)).toBe(title);
  }
  expect(titleAt(999, gender)).toBe(ranks.at(-1));
});

it("requires every claimable island and no surviving rival, even at level one", () => {
  const game = embark("conquest");
  game.gender = "man";
  game.player = "Nell";
  const rival = game.domains[0];
  if (!rival) throw Error("no rivals");
  game.domains = [];
  for (const i of game.world.islands) {
    if (i.id === game.home || game.world.regions[i.region]?.ring === "hub") continue;
    expect(playerTitle(game)).not.toBe("God Emperor");
    takeIsland(game, i.id, "force");
  }
  game.xp = 0;
  for (const [gender, title] of [
    ["man", "God Emperor"],
    ["woman", "God Empress"],
    ["neither", "God Throne"],
  ] as const) {
    game.gender = gender;
    expect(playerTitle(game)).toBe(title);
    const { ctx, log } = fakeCanvas();
    drawFlagshipName(ctx, game.ship, game, { ...SCREEN, x: game.ship.x, y: game.ship.y, zoom: 1 });
    expect(log.some((line) => line.includes(`Nell ${title},`))).toBe(true);
  }
  game.domains.push(rival);
  expect(playerTitle(game)).toBe("the wanderer");
});

it("labels the interpolated flagship at sea and on the chart, with the player directly below", () => {
  const game = embark("label");
  game.player = "Nell";
  game.called = "Sorry Kate";
  const at = { ...game.ship, x: 0, y: 0 };
  const labels = (zoom: number, x = 0) => {
    const { ctx, log } = fakeCanvas();
    drawFlagshipName(ctx, at, game, { ...SCREEN, x, y: 0, zoom });
    return log.filter((line) => line.startsWith("fillText("));
  };
  for (const [level, title] of [
    [1, "the wanderer"],
    [6, "peregrine"],
    [11, "boss"],
  ] as const) {
    game.xp = xpFor(level);
    for (const zoom of [0.02, 0.62, 2]) {
      const lines = labels(zoom);
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain("Sorry Kate,640,");
      expect(lines[1]).toContain(`Nell ${title},640,`);
      const y = (i: number) => parseFloat(lines[i]?.split(",")[2] ?? "");
      expect(y(1)).toBeGreaterThan(y(0));
    }
  }
  expect(labels(1, 2000)).toHaveLength(0);
  game.player = null;
  expect(labels(1)).toHaveLength(1);
});
