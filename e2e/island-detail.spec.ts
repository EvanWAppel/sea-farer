import { expect, test } from "@playwright/test";
import { GOOD_IDS } from "../src/content/goods";
import { VIEW } from "../src/content/view";
import { embark } from "../src/sim/game";
import { ticksIn } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { open } from "./open";

test("a home survey fits every shelf, distinguishes stalled and working collectors, and follows the island", async ({
  page,
}) => {
  const game = embark("Sounding");
  const home = islandById(game.world, game.home);
  const sites = game.world.sites.filter(
    (s) => s.home && (s.kind === "coal" || s.kind === "timber"),
  );
  expect(sites).toHaveLength(2);
  game.industry.push({
    island: home.id,
    warehouses: 0,
    collectors: sites.map((s) => ({ site: s.id, next: ticksIn(0.25) })),
  });
  game.industry[0]?.collectors.push({ good: "provisions", next: ticksIn(0.25) });
  for (const g of GOOD_IDS) game.stores[g] = 45;
  game.stores.coal = 90;
  await open(page, game);
  await page.screenshot({ path: "shots/reasonable-sea.png", animations: "disabled" });
  const size = page.viewportSize();
  if (!size) throw Error("Missing viewport");
  await page.mouse.move(
    size.width / 2 + (home.x - game.ship.x) * VIEW.zoom.start,
    size.height / 2 + (home.y - game.ship.y) * VIEW.zoom.start,
  );
  const survey = page.getByRole("tooltip");
  await expect(survey.getByRole("heading", { name: home.name })).toBeVisible();
  await expect(survey.locator("svg")).toBeVisible();
  await expect(survey.getByRole("listitem")).toHaveCount(GOOD_IDS.length);
  const coal = survey.getByRole("listitem").filter({ hasText: "Coal" });
  await expect(coal).toContainText("Full");
  await expect(coal.locator(".filled")).toHaveAttribute("style", /100%/);
  const timber = survey.getByRole("listitem").filter({ hasText: "Timber" });
  await expect(timber).toContainText("45");
  await expect(timber.locator(".filled")).toHaveAttribute("style", /50%/);
  await expect(survey).toContainText("Collecting Timber, Provisions");
  await expect(survey).toContainText("Paused Coal");
  await expect(survey).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "shots/reasonable-survey.png", animations: "disabled" });
  expect(
    await survey.evaluate(
      (el) => el.clientHeight === el.scrollHeight && el.clientWidth === el.scrollWidth,
    ),
  ).toBe(true);
});
