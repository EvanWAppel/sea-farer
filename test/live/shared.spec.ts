import { expect, type Page, test } from "@playwright/test";
import { buildVersion } from "../../scripts/releases";
import { DRIVES } from "../../src/content/drives";
import { NOTICE, TITLE } from "../../src/content/text";
import { obey, step } from "../../src/sim/game";
import { localIsland } from "../../src/sim/industry";
import { writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";
import { anchorAt, homeSite } from "../helpers/game";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

const stable = "http://localhost:4173/";
const dev = "http://localhost:5173/";
const resume = (page: Page) => page.getByRole("button", { name: "Continue" });
const edition = async (page: Page, name: string) =>
  expect(page.locator(".title .version")).toHaveText(
    `Version ${name === "Stable" ? "0.12.0" : buildVersion()} ${name}`,
  );
const saved = (page: Page) => page.evaluate(() => localStorage.getItem("sea-farer:save"));

test("one live library and one writer when both builds play the same game", async ({
  page,
  context,
}) => {
  await page.goto(stable);
  await edition(page, "Stable");
  await page.getByRole("button", { name: TITLE.start }).click();
  await page
    .getByRole("group", { name: TITLE.drive })
    .getByRole("button", { name: DRIVES.sail.name, exact: true })
    .click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.mouse.click(640, 400);
  await expect(page.getByTestId("course")).toContainText("Click to sail");
  await expect(page.getByTestId("course")).not.toContainText("keep harvesting");
  const other = await context.newPage();
  await other.goto(dev);
  await edition(other, "Dev");
  await resume(other).click();
  await expect(other.getByTestId("status")).toBeVisible();
  await expect(page.getByText(NOTICE.savedElsewhere).first()).toBeVisible();
  await other.mouse.move(640, 400);
  await expect(other.locator(".sea > canvas")).toHaveCSS("cursor", "pointer");
  await other.mouse.click(640, 400);
  await expect(other.getByTestId("course")).toContainText("keep harvesting");
});

test("dev harvest survives a stable visit and cancelling the warning leaves the save untouched", async ({
  page,
}) => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  anchorAt(game, site);
  obey(game, { type: "course", id: null, to: site, site: site.id, speed: 1 });
  step(game, []);
  await page.goto(dev);
  await edition(page, "Dev");
  await page.getByLabel(TITLE.open).setInputFiles({
    name: "trial.json",
    mimeType: "application/json",
    buffer: Buffer.from(writeSave(game)),
  });
  await expect(page.getByTestId("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(resume(page)).toBeVisible();
  const before = await saved(page);
  await page.goto(stable);
  page.once("dialog", (dialog) => dialog.dismiss());
  await resume(page).click();
  await expect(resume(page)).toBeVisible();
  expect((await saved(page)) === before).toBe(true);
  page.once("dialog", (dialog) => dialog.accept());
  await resume(page).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.mouse.move(640, 400);
  await expect(page.locator(".sea > canvas")).toHaveCSS("cursor", "pointer");
  await page.mouse.click(640, 400);
  await expect(page.getByTestId("course")).toContainText("Standing by");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(resume(page)).toBeVisible();
  await page.goto(dev);
  await edition(page, "Dev");
  await resume(page).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.mouse.move(640, 400);
  await expect(page.locator(".sea > canvas")).toHaveCSS("cursor", "pointer");
  await page.mouse.click(640, 400);
  await expect(page.getByTestId("course")).toContainText("Stop harvesting");
});

test("old games from the same slot on each port appear together once", async ({ page }) => {
  const { game } = shipping();
  await page.goto(stable);
  await page.evaluate(
    (text) => localStorage.setItem("sea-farer:save", text),
    writeSave({ ...game, called: "Stable Star" }, 10),
  );
  await page.goto(`${dev}?original`);
  await edition(page, "Dev");
  await page.evaluate(
    (text) => localStorage.setItem("sea-farer:save", text),
    writeSave({ ...game, called: "Dev Star" }, 15),
  );
  for (const url of [dev, stable, dev]) {
    await page.goto(url);
    await expect(page.getByRole("button", { name: /^Play:.*Stable Star/ })).toHaveCount(1);
    await expect(page.getByRole("button", { name: /^Play:.*Dev Star/ })).toHaveCount(1);
  }
  await page.screenshot({ path: "shots/shared-library.png", animations: "disabled" });
});

test("a version 19 trade route survives a visit to the original fleet build", async ({ page }) => {
  const { game } = shipping();
  const port = game.world.ports.find((p) => localIsland(game, p.island));
  if (!port) throw Error("Missing local port");
  islandById(game.world, port.island).seen = true;
  commission(game, game.home, {
    called: "Mariner",
    ready: game.tick + 10000,
    order: {
      kind: "supply",
      from: game.home,
      to: port.island,
      market: { sell: "timber", buy: "ore", budget: 14 },
    },
  });
  await page.goto(stable);
  page.once("dialog", (d) => d.accept());
  await page.getByLabel(TITLE.open).setInputFiles({
    name: "voyage.json",
    mimeType: "application/json",
    buffer: Buffer.from(writeSave(game)),
  });
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(page.getByTestId("flotilla")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(resume(page)).toBeVisible();
  await page.goto(dev);
  await edition(page, "Dev");
  await resume(page).click();
  await page.getByRole("button", { name: "Select Mariner", exact: true }).click();
  await expect(page.getByTestId("course")).toContainText("Up to 14 coin");
});

test("the shared dev entry loads its local modules without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.goto(`${stable}dev.html`);
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
  await edition(page, "Dev");
});
