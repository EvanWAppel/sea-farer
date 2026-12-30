import { expect, type Page, test } from "@playwright/test";
import { PLACE } from "../src/content/place-words";
import { PLANET } from "../src/content/planet";
import { STORY_PLACES } from "../src/content/story-places";
import { HUD } from "../src/content/text";
import { embark, type Game } from "../src/sim/game";
import { polar } from "../src/sim/geometry";
import { islandById } from "../src/sim/world";
import { anchorBy, clearTheSky } from "../test/helpers/game";
import { open, startGame } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/planet-${name}.png`, animations: "disabled" });

test("new games are all on the one planet, and have distinct ships and character labels", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  for (const place of [1, 2, 3]) {
    await startGame(page, `Marin ${place}`);
    await expect(page.getByTestId("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toContainText(PLANET.name);
    await expect(page.getByRole("dialog")).toContainText(PLACE.of(place, 5));
    await page.getByRole("button", { name: HUD.quit }).click();
    await expect(page.locator(`li[data-place="${place}"]`)).toContainText(PLANET.name);
  }
  await shot(page, "title");
  const players = await page.locator("li[data-place] h3").allTextContents();
  expect(players).toEqual(["Marin 1", "Marin 2", "Marin 3"]);
  const ships = await page.locator("li[data-place] .ship-name").allTextContents();
  expect(new Set(ships).size).toBe(3);
  await page.getByRole("button", { name: /^More/ }).first().click();
  const download = page.waitForEvent("download");
  await page.locator('li[data-place="1"]').getByRole("button", { name: PLACE.export }).click();
  const name = (players[0] as string).replace(/[^\w-]+/g, "-");
  expect((await download).suggestedFilename()).toBe(
    `sea-farer-${PLANET.name.replaceAll(" ", "-")}-${name}-day-1.json`,
  );
});

/** Off the place that was put on the planet by hand, or a little way out from it. */
function offMonument(anchored: boolean): Game {
  const game = clearTheSky(embark("e2e"));
  const mark = game.world.landmarks.find((l) => l.id === "bench");
  if (!mark) throw new Error("no monument");
  const island = islandById(game.world, mark.island);
  anchorBy(game, island);
  mark.told = false;
  if (!anchored) {
    const off = polar(-1.2, island.reach + 170);
    Object.assign(game.ship, { x: island.x + off.x, y: island.y + off.y, anchored });
  }
  return game;
}

test("a place put there by hand is on the chart, and told to whoever anchors by it", async ({
  page,
}) => {
  await open(page, offMonument(false));
  expect(STORY_PLACES[0].title).toBe("Monument Island");
  await page.waitForTimeout(400);
  await shot(page, "monument-sea");

  const [monument] = STORY_PLACES;
  await open(page, offMonument(true));
  const dialog = page.getByRole("dialog", { name: monument.title });
  await expect(dialog).toContainText(monument.text);
  await page.waitForTimeout(450);
  await shot(page, "monument-card");
  const [polish] = monument.choices;
  await dialog.getByRole("button", { name: polish.says }).click();
  await expect(dialog).toContainText(polish.after);
  await page.waitForTimeout(450);
  await shot(page, "monument-after");
});
