import { expect, it } from "vitest";
import { chartClick } from "../../src/app/course";
import { toScreen, viewFor } from "../../src/render/camera";
import { storeMark } from "../../src/render/chart";
import { islandById } from "../../src/sim/world";
import { addBoat } from "../helpers/fight";
import { shipping } from "../helpers/shipping";

it("opens local discovered ports and stock flags with or without a selected ship", () => {
  const { game, a } = shipping();
  const land = islandById(game.world, a.island);
  const camera = viewFor(land, 0.62, 0, 1280, 900);
  for (const at of [toScreen(camera, land), storeMark(camera, land)]) {
    for (const selected of [null, undefined])
      expect(chartClick(game, camera, game.ship, [], at, selected, 1)).toEqual({
        type: "port",
        island: land.id,
      });
  }
  land.seen = false;
  expect(chartClick(game, camera, game.ship, [], toScreen(camera, land), undefined, 1)).toBeNull();
});

it("chooses a moving contact rather than a fixed point in the sea", () => {
  const { game } = shipping();
  const boat = addBoat(game, "trader");
  const camera = viewFor(game.ship, 0.62, 0, 1280, 900);
  expect(
    chartClick(game, camera, game.ship, [boat], toScreen(camera, boat.ship), null, 2),
  ).toMatchObject({ type: "course", chase: boat.id, speed: 2 });
});
