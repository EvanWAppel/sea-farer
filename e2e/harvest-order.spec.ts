import { expect, test } from "@playwright/test";
import { VIEW } from "../src/content/view";
import { obey } from "../src/sim/game";
import { coalPort } from "../test/helpers/coal-port";
import { anchorAt, homeSite } from "../test/helpers/game";
import { commission } from "../test/helpers/routes";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

test("select ship, click a resource, wait for regrowth and cancel from the ship card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { game } = shipping();
  const site = homeSite(game, "coal");
  anchorAt(game, site);
  site.stock = 0;
  await open(page, game);
  await page.getByTestId("pause").click();
  await page.mouse.click(640, 400);
  await page.mouse.click(
    640 + (site.x - game.ship.x) * VIEW.zoom.start,
    400 + (site.y - game.ship.y) * VIEW.zoom.start,
  );
  const panel = page.getByTestId("course");
  await expect(panel).toContainText("Coal seam");
  await expect(panel).toContainText("Waiting for regrowth");
  await expect(page.getByTestId("harvest-warning")).toHaveCount(0);
  await panel.getByRole("button", { name: "Stop harvesting" }).click();
  await expect(panel.getByRole("status")).toHaveText("Choose a destination");
});

test("a captain’s danger stays visible without selection and Stop harvesting works from the warning", async ({
  page,
}) => {
  const { game, seam } = coalPort();
  game.holdings = [];
  anchorAt(game, seam);
  seam.unease = 0.61;
  const captain = commission(game, game.home, { called: "Far Watch" });
  const to = { x: seam.x, y: seam.y };
  captain.island = seam.island ?? game.home;
  obey(game, { type: "course", id: captain.id, to, speed: 1, site: seam.id });
  const boat = game.boats.find((b) => b.captain === captain.id);
  if (!boat) throw Error("no captain afloat");
  Object.assign(boat.ship, { x: game.ship.x, y: game.ship.y, anchored: true });
  await open(page, game);
  const warning = page.getByTestId("harvest-warning");
  await expect(warning).toContainText("Far Watch");
  await expect(warning).toContainText("Coal seam");
  await expect(warning).toContainText("Something is waking");
  await page.screenshot({ path: "shots/harvest-danger.png", animations: "disabled" });
  await warning.getByRole("button", { name: "Stop harvesting" }).click();
  await expect(warning).toHaveCount(0);
});
