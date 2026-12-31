import { expect, test } from "@playwright/test";
import { placeName } from "../src/app/ships";
import { HULLS } from "../src/content/hulls";
import { VIEW } from "../src/content/view";
import { clearWaterNear } from "../src/sim/field";
import { embark } from "../src/sim/game";
import { islandById } from "../src/sim/world";
import { commission } from "../test/helpers/routes";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

test("a selected flagship takes one click for half ahead and two for full, ignoring drags", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const game = embark("Compass");
  game.firstDrive = false;
  await open(page, game);
  await page.getByTestId("pause").click();
  const panel = page.getByTestId("course");
  await page.mouse.click(585, 260);
  await expect(panel).toHaveCount(0);
  await page.mouse.move(640, 400);
  await expect(page.locator(".sea > canvas")).toHaveCSS("cursor", "pointer");
  await page.mouse.click(640, 400);
  await expect(panel).toContainText(game.called);
  await page.mouse.click(585, 260);
  await expect(panel.getByRole("status")).toHaveText("Half ahead");
  await page.mouse.dblclick(770, 270);
  await expect(panel.getByRole("status")).toHaveText("Full ahead");
  await page.mouse.move(430, 280);
  await page.mouse.down();
  await page.mouse.move(676, 310, { steps: 4 });
  await page.mouse.up();
  await expect(panel.getByRole("status")).toHaveText("Full ahead");
  await panel.getByRole("button", { name: "Take the helm" }).click();
  await expect(panel).toHaveCount(0);
});

test("select a captain at home, send the ship across the chart and resume standing orders", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const game = embark("Compass");
  game.firstDrive = false;
  const captain = commission(game, game.home, { called: "Long Hand" });
  const home = islandById(game.world, game.home);
  await open(page, game);
  await page.getByTestId("pause").click();
  await page.mouse.click(
    640 + (home.x - game.ship.x) * VIEW.zoom.start,
    450 + (home.y - game.ship.y) * VIEW.zoom.start + 24,
  );
  const panel = page.getByTestId("course");
  await expect(panel).toContainText(captain.called);
  await page.mouse.click(585, 270);
  await expect(panel.getByRole("status")).toHaveText("Half ahead");
  await page.screenshot({ path: "shots/course-captain.png", animations: "disabled" });
  await panel.getByRole("button", { name: "Deselect" }).click();
  await expect(panel).toHaveCount(0);
  const berth = clearWaterNear(game.world, home, HULLS[captain.ship.kind].radius);
  await page.mouse.click(
    640 + (berth.x - game.ship.x) * VIEW.zoom.start,
    450 + (berth.y - game.ship.y) * VIEW.zoom.start,
  );
  await panel.getByRole("button", { name: "Resume orders" }).click();
  await expect(panel).toHaveCount(0);
});

test("selecting a working ship shows the circuit before and during a diversion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { game, a, b } = shipping();
  commission(game, game.home, {
    called: "Long Hand",
    ready: game.tick + 10000,
    order: {
      kind: "supply",
      from: game.home,
      to: a.island,
      stops: [
        { island: a.island, good: "provisions", amount: 5, target: false },
        {
          island: b.island,
          good: "timber",
          amount: 7,
          target: true,
          pickup: { good: "ore", amount: 3 },
        },
      ],
    },
  });
  const home = islandById(game.world, game.home);
  await open(page, game);
  await page.getByTestId("pause").click();
  await page.mouse.click(
    640 + (home.x - game.ship.x) * VIEW.zoom.start,
    450 + (home.y - game.ship.y) * VIEW.zoom.start + 24,
  );
  const panel = page.getByTestId("course");
  await expect(panel).toContainText("Long Hand");
  await expect(panel).toContainText("Repeating route");
  await expect(panel).toContainText("At home");
  await expect(panel).toContainText("Load at home");
  const stops = panel.getByRole("listitem");
  await expect(stops).toHaveCount(2);
  await expect(stops.nth(0)).toContainText(placeName(game, a.island));
  await expect(stops.nth(0)).toContainText("Deliver 5 Provisions");
  await expect(stops.nth(1)).toContainText(placeName(game, b.island));
  await expect(stops.nth(1)).toContainText("Top up to 7 Timber · Pick up 3 Ore");
  await page.screenshot({ path: "shots/ship-route.png", animations: "disabled" });
  await page.mouse.click(585, 270);
  await expect(panel).toContainText("Standing orders paused");
  await expect(panel).not.toContainText("At home");
  await expect(stops.nth(1)).toContainText("Pick up 3 Ore");
  await panel.getByRole("button", { name: "Resume orders" }).click();
  await expect(panel).toHaveCount(0);
});
