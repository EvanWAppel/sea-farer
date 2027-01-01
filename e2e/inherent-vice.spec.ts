import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { revolt } from "../test/helpers/holdings";
import { choose, claimAround, goToTest, TEST } from "./test-game";

const name = "Inherent Vice";
test("start in the deep and visit the street at double text size", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  await page.getByText(TEST_WORDS.visit).press("Enter");
  await page.getByRole("button", { name: "Motive", exact: true }).press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("KeyE");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Keep her straight.");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog.locator("em", { hasText: "She crossed the street." })).toBeVisible();
  await expect(dialog.getByRole("img", { name: /passer-by/ })).toHaveAttribute(
    "src",
    /contacts\/inherent-vice\/passer\.jpg$/,
  );
  await dialog.getByRole("button", { name: "That's not my name." }).click();
  await expect(dialog).toContainText("Sure it isn't, Dock.");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await page.keyboard.press("KeyC");
  await expect(dialog).toContainText("Magnus Ought");
  await expect(dialog.getByRole("img", { name: /Magnus Ought/ })).toHaveAttribute(
    "src",
    /contacts\/inherent-vice\/magnus\.jpg$/,
  );
  await dialog.getByRole("button", { name: "Go on" }).click();
  await dialog.getByRole("button", { name: "Behind the houses" }).click();
  await expect(dialog).toContainText("FREE FRUNKLE");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});

function meeting() {
  const start = testSeas().find((s) => s.name === name);
  if (!start) throw Error(name);
  const g = embarkInSea("coffee", start.id);
  const host = claimAround(g, "Alibi");
  anchorBy(g, host);
  g.memory.introduced = true;
  const m = g.seas[name];
  if (!m) throw Error("missing case");
  m.arrived = true;
  return g;
}
test("Lucky keeps the office open after losing Motive, without offering the meeting", async ({
  page,
}) => {
  const g = meeting();
  const motive = g.world.islands.find((i) => i.name === "Motive");
  if (!motive) throw Error("Motive");
  revolt(g, motive.id);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("button", { name: "The wall", exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Call everyone in" })).toHaveCount(0);
});

for (const press of [true, false])
  test(`the room after a reload at 200% without motion, volunteer ${press}`, async ({ page }) => {
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: meeting, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    const button = (name: string) => dialog.getByRole("button", { name, exact: true });
    await button("Call everyone in").click();
    await expect(button("I DID IT")).toHaveCSS("animation-name", "none");
    await page.reload();
    await page.getByRole("button", { name: /Carry on the test game/ }).click();
    await expect(button("I DID IT")).toBeVisible();
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (press) {
      await button("I DID IT").click();
      await expect(dialog).toContainText("Put your hands out.");
      await button("Go on").click();
      await expect(dialog).toContainText("Behind you there is a beach.");
      await button("Back to the office").click();
      await button("Go on").click();
      await button("Go on").click();
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await expect(button("I DID IT")).toHaveCount(0);
    await button("Buck Lavish · By the door").click();
    await expect(dialog).toContainText("eleven people");
    await expect(dialog.getByRole("img", { name: /Buck Lavish/ })).toHaveAttribute(
      "src",
      /contacts\/inherent-vice\/buck\.jpg$/,
    );
    await button("Go on").click();
    await button("Dot · By the coffee").click();
    await button("Go on").click();
    await button("Later").click();
    await button("Go on").click();
    await button("On the landing").click();
    await button(press ? "Tell him" : "Keep her secret").click();
    await expect(dialog.getByRole("img", { name: /Dot/ })).toHaveAttribute(
      "src",
      press ? /outcomes\/inherent-vice\/partners\.jpg$/ : /outcomes\/inherent-vice\/coat\.jpg$/,
    );
    await button("Go on").click();
    await expect
      .poll(async () => {
        const save = await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST);
        return parseSave(save, true).seas[name]?.facts.end;
      })
      .toBe(press ? "closed" : "open");
  });
