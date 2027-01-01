import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { embarkInSea } from "../src/sim/game";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

const sea = "Over My Dead Body";
test("take Ottoline's post beside her empty chair", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  const start = testSeas().find((r) => r.name === sea);
  if (!start) throw Error(sea);
  const g = embarkInSea("Curfew", start.id);
  g.memory.introduced = true;
  const curfew = g.world.islands.find((i) => i.name === "Curfew");
  if (!curfew) throw Error("missing Curfew");
  anchorBy(g, curfew);
  await goToTest(page, { game: () => g, keys: ["KeyF"] });
  await page.getByRole("button", { name: /Seven hundred years of insults/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Go on", exact: true }).click();
  await expect(dialog).toContainText("They took his brain");
  await expect(dialog.getByRole("img")).toHaveAttribute(
    "src",
    /contacts\/over-my-dead-body\/chair\.jpg$/,
  );
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  await dialog.getByRole("button", { name: "Take the letter to Glare" }).click();
});
for (const ending of ["list", "card", "check"])
  test(`the Join at 200% without motion · ${ending}`, async ({ page }) => {
    const start = testSeas().find((r) => r.name === sea);
    if (!start) throw Error(sea);
    const g = embarkInSea("The Join", start.id);
    g.memory.introduced = true;
    const glare = claimAround(g, "Glare");
    const record = g.seas[sea];
    if (!record) throw Error("missing record");
    Object.assign(record.facts, { started: true, post: 6, kinder: true });
    anchorBy(g, glare);
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    const pick = (name: string) => dialog.getByRole("button", { name, exact: true });
    const next = pick("Go on");
    await expect(dialog).toContainText("sunshade");
    await expect(dialog.getByRole("img")).toHaveAttribute(
      "src",
      /contacts\/over-my-dead-body\/join\.jpg$/,
    );
    await next.click();
    await next.click();
    await next.click();
    await expect(dialog).toContainText("credit to the night");
    for (let i = 0; i < 5; i++) await next.click();
    await pick("Sit down").click();
    await pick("Finish the list").click();
    const check = pick("I CAN'T DIE EITHER");
    await expect(check).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (ending === "check") {
      await check.click();
      await expect(dialog).toContainText("Can't you?");
      await next.click();
    } else if (ending === "list") {
      await pick("Give them the list").click();
      await expect(dialog).toContainText("Nobody");
      await pick("Change my mind").click();
      await pick("Finish the list").click();
      await expect(check).toHaveCount(0);
      await pick("Give them the list").click();
      await pick("Send the list").click();
    } else {
      await pick("Make everybody a member").click();
      await next.click();
      await next.click();
      await next.click();
      await expect(pick("A nip")).toBeVisible();
      await pick("A wrap").click();
      await expect(dialog.locator('img[src$="outcomes/over-my-dead-body/wrap.jpg"]')).toBeVisible();
    }
    if (ending !== "check") await next.click(); // Nobody is left to go on
  });
