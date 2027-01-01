import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { speechTurns } from "../src/content/claiming";
import { rooms, rules, story } from "../src/content/seas/pleasure-words";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { embarkInSea } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { ticksIn } from "../src/sim/state";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

test("a deep start brings the jar to Tender and saves the opening at 200%", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page
    .locator(".test-seas")
    .getByRole("button", { name: /Pleasure/ })
    .click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Tender", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog", { name: "The Order" });
  await expect(panel).toContainText("OPEN OTHER END");
  await expect(panel.getByRole("img", { name: /Order/ })).toHaveAttribute(
    "src",
    /\/pleasure\/order\.jpg$/,
  );
  await panel.getByRole("button", { name: "Go on" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await expect(panel).toContainText("onions");
  await panel.getByRole("button", { name: "Go on" }).click();
  const pilot = page.getByRole("dialog", { name: "Hod" });
  await expect(pilot).toContainText("I'd leave that jar alone.");
  await pilot.getByRole("button", { name: "Open the jar" }).click();
  await expect(panel).toContainText("A bell tolls");
});

test("the chair stays level and SCRUM MEETING stays still at double text size", async ({
  page,
}) => {
  const sea = testSeas().find((s) => s.name === "Pleasure");
  if (!sea) throw Error("Pleasure");
  const game = embarkInSea("Towels", sea.id);
  const tender = claimAround(game, "Tender");
  anchorBy(game, tender);
  game.memory.introduced = true;
  game.seas.Pleasure = {
    ...blankSea(),
    arrived: true,
    facts: { introduced: true, carpenter: true, sock: true, bath: true, sock1: true, bath0: true },
  };
  game.claims.conflicts.push({ island: tender.id, result: null });
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  const next = button("Go on");
  const scrum = button("SCRUM MEETING");
  await expect(scrum).toHaveCount(0);
  await button("The long table").click();
  await expect(panel.getByRole("img", { name: /Brother Stump.*carpenter/ })).toHaveAttribute(
    "src",
    /\/pleasure\/table\.jpg$/,
  );
  await expect(panel.locator("#request")).toHaveCSS("rotate", "none");
  await next.click();
  await next.click();
  await button("The paper").click();
  await button("Thank you.").click();
  await button("For the paper.").click();
  await expect(panel.locator('img[src$="/outcomes/pleasure/table.jpg"]')).toBeVisible();
  for (let i = 1; i < speechTurns(rooms.table.stopped).length; i++) await next.click();
  await button("The front hall").click();
  await expect(scrum).toHaveCSS("animation-name", "none");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  await scrum.click();
  await page.keyboard.press("Escape");
  await expect(panel).toContainText("wheeled in");
  await next.click();
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await expect(panel).toContainText("Everybody stands up");
  for (let i = 2; i < speechTurns(story.meeting).length; i++) await next.click();
  await button("The front hall").click();
  await expect(scrum).toHaveCount(0);
  await expect(button("Tell her")).toBeVisible();
  await expect(button("Thank Dame Agony")).toBeVisible();
});

test("after departure the long table stops without the carpenter", async ({ page }) => {
  const sea = testSeas().find((s) => s.name === "Pleasure");
  if (!sea) throw Error("Pleasure");
  const game = embarkInSea("Towels", sea.id);
  const tender = claimAround(game, "Tender");
  anchorBy(game, tender);
  game.memory.introduced = true;
  game.seas.Pleasure = {
    ...blankSea(),
    arrived: true,
    facts: { introduced: true, carpenter: false },
  };
  game.claims.conflicts.push({ island: tender.id, result: null });
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await button("The long table").click();
  await button("Go on").click();
  await expect(panel).toContainText("I saw these chairs short");
  await expect(panel.getByRole("img", { name: /Brother Stump/ })).toHaveAttribute(
    "src",
    /\/pleasure\/stump\.jpg$/,
  );
  await button("The paper").click();
  await button("Thank you.").click();
  await button("For the paper.").click();
  for (let i = 1; i < speechTurns(rooms.table.stopped.slice(0, -1)).length; i++)
    await button("Go on").click();
  await expect(panel).toContainText("The pleasure is ou");
  await expect(button("The front hall")).toBeVisible();
  await expect(panel).not.toContainText("Anybody having that soup?");
});

test("Hod warns the crew offshore and the unopened jar survives a reload", async ({ page }) => {
  const sea = testSeas().find((s) => s.name === "Inherent Vice");
  if (!sea) throw Error("Inherent Vice");
  const g = embarkInSea("Onions", sea.id);
  g.memory.introduced = true;
  g.deep.entered = g.tick;
  g.tick += ticksIn(rules.jarDays);
  await choose(page, { motion: "less", text: 200 });
  await goToTest(page, { game: () => g });
  const panel = page.getByRole("dialog");
  const next = panel.getByRole("button", { name: "Go on" });
  await expect(panel).toContainText("OPEN OTHER END");
  await next.click();
  await expect(panel).toContainText("in with the onions");
  await next.click();
  await expect(panel).toContainText("I'd leave that jar alone.");
  await panel.getByRole("button", { name: "Leave it", exact: true }).click();
  await expect(panel).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("KeyC");
  await panel.getByRole("button", { name: "Open the jar", exact: true }).click();
  await expect(panel).toContainText("A bell tolls");
});
