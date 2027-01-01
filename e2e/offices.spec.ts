import { expect, type Page, test } from "@playwright/test";
import { officialName as nameOf, officialRegion } from "../src/app/places";
import { BUILDINGS, OFFICE, REGION } from "../src/content/holdings";
import { ANSWERS } from "../src/content/hub";
import { regionOf } from "../src/sim/regions";
import type { Holding } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { anchorBy, anchorHome } from "../test/helpers/game";
import { region } from "../test/helpers/offices";
import { hold, islandsIn } from "../test/helpers/upkeep";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const { office } = BUILDINGS;
const empireOf = (page: Page) => page.getByRole("dialog", { name: "Your islands" });

test("build an office, by keyboard, and see on the empire screen what it does", async ({
  page,
}) => {
  const { game, seat, others } = region(200);
  const [, second] = others;
  seat.buildings = [];
  Object.assign(seat.stores, office.needs);
  Object.assign(second as Holding, { stage: "unrest", stability: 10 });
  anchorBy(game, islandById(game.world, seat.island));
  await open(page, game);
  await page.keyboard.press("KeyF");
  const name = nameOf(game, seat.island);
  const ashore = page.getByRole("dialog", { name });
  const line = ashore.getByTestId("building-office");
  await expect(line).toContainText(
    `sends ${OFFICE.dues} coin a day. The office costs ${OFFICE.coin}`,
  );
  await expect(line).toContainText(`You don't control this region. Hold ${REGION.hold} islands`);
  await expect(line.getByRole("button")).toBeDisabled();

  Object.assign(second as Holding, { stage: "calm", stability: 80 });
  await page.evaluate(() => localStorage.clear());
  await open(page, game);
  await page.keyboard.press("KeyF");
  await line.getByRole("button", { name: `Build: ${office.name}` }).press("Enter");
  await expect(line).toContainText(`Ready in ${office.days} days`);
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyT");
  const empire = empireOf(page);
  await expect(empire).toContainText("You control 1 of the 12 regions it takes to open the door");
  await expect(empire.getByTestId("office")).toContainText(`The office on ${name} is ready in`);
});

test("an office at work, and the one at home", async ({ page }) => {
  const { game, seat } = region(6 * OFFICE.coin);
  game.offices.open = [regionOf(game, seat.island)];
  const near = islandsIn(game, regionOf(game, game.home)).slice(0, REGION.hold - 1);
  for (const id of near) hold(game, id, { garrison: 2 }).stores.provisions = 9;
  Object.assign(game.stores, office.needs);
  Object.assign(game.hub, { stage: "settled", answer: "keep", settled: game.tick });
  anchorHome(game);
  await open(page, game);
  // What came of the hub is read first, and a press just as it comes up counts for nothing.
  await expect(page.getByRole("button", { name: "Sail on" })).toBeVisible();
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: "Sail on" }).click();
  await page.keyboard.press("KeyT");
  const empire = empireOf(page);
  await expect(empire).toContainText(
    `One region looks after itself. It sends ${REGION.hold * OFFICE.dues} coin a day, and costs ${OFFICE.coin}.`,
  );
  await expect(empire).toContainText(`The machine pays you ${ANSWERS.keep.coin} coin a day`);
  const officeIn = (island: number) =>
    empire
      .getByRole("listitem")
      .filter({ hasText: officialRegion(game, regionOf(game, island)) })
      .getByTestId("office");
  await expect(officeIn(seat.island)).toHaveText(
    `Looks after itself. Sends ${REGION.hold * OFFICE.dues} coin a day, and costs ${OFFICE.coin}.`,
  );
  await expect(officeIn(game.home)).toHaveText("A regional office would let it look after itself.");
  await page.keyboard.press("KeyT");

  await page.keyboard.press("KeyF");
  const home = page.getByRole("dialog").first();
  // The office is with home's levels, on home's tab in the workshop.
  await home.getByRole("tab", { name: /^Workshop/ }).click();
  await home.getByRole("tab", { name: "Home", exact: true }).click();
  const line = home.getByTestId("building-office");
  await line.getByRole("button").click();
  await expect(line).toContainText(`Ready in ${office.days} days`);
});
