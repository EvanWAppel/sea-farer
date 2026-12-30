import { expect, test } from "@playwright/test";
import { VIEW } from "../src/content/view";
import { localIsland } from "../src/sim/industry";
import { islandById } from "../src/sim/world";
import { anchorBy } from "../test/helpers/game";
import { commission } from "../test/helpers/routes";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

for (const owned of [true, false])
  test(
    owned
      ? "inspect the home register, dismiss it and continue steering"
      : "trade from an independent port and see the new instructions",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      const { game } = shipping();
      const c = commission(game, game.home, { called: "Sea Glass" });
      const id = owned
        ? game.home
        : game.world.ports.find((p) => localIsland(game, p.island))?.island;
      if (id === undefined) throw Error("No independent market");
      const island = islandById(game.world, id);
      island.seen = true;
      if (!owned) anchorBy(game, island);
      await open(page, game);
      await page.getByTestId("pause").click();
      await page.getByRole("button", { name: "Select Sea Glass", exact: true }).click();
      await page.mouse.click(
        640 + (island.x - game.ship.x) * VIEW.zoom.start,
        450 + (island.y - game.ship.y) * VIEW.zoom.start,
      );
      const panel = page.locator("dialog.chart-port");
      await expect(panel).toContainText(island.name);
      await page.screenshot({
        path: owned ? "shots/register.png" : "shots/market-order.png",
        animations: "disabled",
      });
      if (owned) {
        await expect(panel).toContainText("Island stores");
        await expect(panel).toContainText(c.called);
        await panel.getByRole("button", { name: "Back to chart" }).click();
        await expect(page.getByTestId("course")).toContainText(c.called);
        await page.mouse.click(580, 285);
        await expect(page.getByTestId("course")).toContainText("Half ahead");
      } else {
        await panel.getByLabel("Buy for return").selectOption({ index: 1 });
        await panel.getByLabel("Coin per visit").fill("13");
        await panel.getByRole("button", { name: "Assign trade route" }).click();
        await expect(page.getByTestId("course")).toContainText("Up to 13 coin");
      }
    },
  );
