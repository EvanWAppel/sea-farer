import { expect, test } from "@playwright/test";
import { embark } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

for (const blow of [true, false])
  test(`Plongar's switch at 200% with motion off, Norman ${blow}`, async ({ page }) => {
    const g = embark("afterglow", "sail", true);
    g.player = "Nell";
    g.firstDrive = false;
    g.memory.introduced = true;
    const host = claimAround(g, "Well Away");
    anchorBy(g, host);
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const go = panel.getByRole("button", { name: "Go on", exact: true });
    await expect(panel).toContainText("coat hook");
    await go.click();
    await expect(panel).toContainText("up for on");
    await go.click();
    await expect(panel).toContainText("No hum, no cores");
    await go.click();
    const button = panel.getByRole("button", { name: "YOU CAN DO IT, NORMAN" });
    await expect(button).toBeVisible();
    await expect(button).toHaveCSS("animation-name", "none");
    await expect(panel.getByRole("img", { name: /Wibble.*Plongar/ })).toHaveAttribute(
      "src",
      /contacts\/afterglow\/wibble-and-plongar\.jpg$/,
    );
    expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    if (blow) {
      await button.click();
      await expect(panel).toContainText("the dust settles");
      await expect(panel.getByRole("img", { name: /Norman/ })).toHaveAttribute(
        "src",
        /outcomes\/afterglow\/norman\.jpg$/,
      );
      await go.click();
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await expect(panel).toContainText("coat hook");
    await expect(panel.getByRole("img", { name: /Wibble.*Plongar/ })).toHaveAttribute(
      "src",
      new RegExp(`/wibble-and-plongar${blow ? "-bare" : ""}\\.jpg$`),
    );
    await go.click();
    await go.click();
    await go.click();
    await expect(button).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Switch it off" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Leave it on" })).toBeVisible();
  });

for (const key of ["KeyF", "KeyC"])
  test(`The committee arrives before business on ${key}`, async ({ page }) => {
    const g = embark("committee", "sail", true);
    g.player = "Nell";
    g.memory.introduced = true;
    g.firstDrive = false;
    const dud = g.world.islands.find((i) => i.name === "Dud");
    if (!dud) throw Error("missing Dud");
    anchorBy(g, dud);
    await choose(page);
    await goToTest(page, { game: () => g, keys: [key] });
    const panel = page.getByRole("dialog");
    await expect(panel).toContainText("Wuuuuuh.");
    await expect(panel.getByRole("img", { name: /welcoming committee/ })).toHaveAttribute(
      "src",
      /contacts\/afterglow\/committee\.jpg$/,
    );
    await panel.getByRole("button", { name: "Go on", exact: true }).click();
    await expect(panel.getByRole("button", { name: "Run", exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "Wait all afternoon" }).click();
    await expect(panel).toContainText("welcome");
    await panel.getByRole("button", { name: "Go on", exact: true }).click();
    await expect(panel).toContainText("casserole");
  });

test("Claim still hears Ida when the committee follows to Tick", async ({ page }) => {
  const g = embark("following", "sail", true);
  g.player = "Nell";
  g.memory.introduced = true;
  g.firstDrive = false;
  g.seas["The Afterglow"] = { ...blankSea(), arrived: true, facts: { following: true } };
  const tick = g.world.islands.find((i) => i.name === "Tick");
  if (!tick) throw Error("missing Tick");
  anchorBy(g, tick);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog", { name: "Ida" });
  await expect(panel).toContainText("They dripped on everything.");
  await expect(panel.getByRole("button", { name: "Wait all afternoon" })).toBeVisible();
});

test("Wibble can fit the engine on the first visit, before a claim", async ({ page }) => {
  const g = embark("engine", "sail", true);
  g.player = "Nell";
  g.memory.introduced = true;
  g.firstDrive = false;
  const pile = g.world.islands.find((i) => i.name === "The Pile");
  if (!pile) throw Error("missing Pile");
  anchorBy(g, pile);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyF"] });
  const go = page.getByRole("button", { name: "Go on", exact: true });
  await go.click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await go.click();
  const fit = page.getByRole("button", { name: /Fit a nuclear engine/ });
  await expect(fit).toBeEnabled();
  await fit.click();
  await expect(fit).toHaveAttribute("aria-disabled", "true");
});
