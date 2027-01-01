import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { embark, embarkInSea, obey, step } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { respondAt } from "../test/helpers/warlords";
import { choose, claimAround, goToTest, TEST } from "./test-game";

const sea = "Mai Tai Town";
function start(at: string) {
  const game = embarkInSea("postcard", embark("start").region + 2);
  const land = game.world.islands.find((i) => i.name === at);
  if (!land) throw Error(at);
  game.memory.introduced = true;
  game.seas[sea] = { ...blankSea(), arrived: true };
  anchorBy(game, land);
  return game;
}
test("a test game can begin at Mai Tai Town and meet Lenny at Checkout", async ({ page }) => {
  await choose(page);
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name: sea }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await page.getByText(TEST_WORDS.visit).click();
  await page.getByRole("button", { name: "Checkout", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: "Lenny" });
  await expect(dialog).toContainText("forest");
  await expect(dialog.getByRole("img", { name: /Lenny/ })).toHaveAttribute(
    "src",
    /contacts\/mai-tai-town\/lenny\.jpg$/,
  );
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("undersea abomination");
});
test("Claim meets Lenny first even with a Tena activity available at sea", async ({ page }) => {
  const game = start("Checkout");
  delete game.seas[sea];
  game.seas.Tena = { ...blankSea(), arrived: true, facts: { singing: true } };
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog", { name: "Lenny" });
  await expect(dialog).toContainText("forest");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("undersea abomination");
});
test("skipping Duke starts the song again and the last turn hands over the mint", async ({
  page,
}) => {
  const game = start("Encore");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(panel).toContainText("Six verses.");
  await panel.getByRole("button", { name: "Skip the song" }).click();
  await expect(panel).toHaveCount(0);
  await page.keyboard.press("KeyC");
  await expect(panel).toContainText("Hear me out");
  for (let n = 0; n < 4; n++) await next.click();
  await expect(panel).toContainText("All nineteen verses.");
  await panel.getByRole("button", { name: "Take the mint" }).click();
  await expect(panel).toHaveCount(0);
});
for (const serve of [true, false])
  test(`Last Call at 200% with motion off, serve ${serve}`, async ({ page }) => {
    const game = start("Last Call");
    claimAround(game, "Last Call");
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => game, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Mix the drink" }).click();
    const button = dialog.getByRole("button", { name: "DRINK IT MYSELF" });
    await expect(button).toBeVisible();
    await expect(button).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await page.keyboard.press("KeyC");
    await expect(button).toHaveCount(0);
    await dialog.getByRole("button", { name: serve ? /Serve it/ : /Pour it/ }).click();
    await expect(dialog).toContainText(serve ? "Forty years" : "my mother");
    await dialog.getByRole("button", { name: "Go on" }).click();
    await expect
      .poll(
        async () =>
          parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true).claims
            .conflicts[0]?.result,
      )
      .toBe(serve ? "served" : "poured");
  });
test("Fight waits for Go on at the admiral's broadside", async ({ page }) => {
  const game = start("Last Call");
  const host = claimAround(game, "Last Call");
  respondAt(game, host.name); // Mix the drink.
  respondAt(game, host.name, 1); // Pour it out.
  const away = game.world.regions[host.region + 1];
  if (!away) throw Error("no warlord");
  Object.assign(game.ship, { x: away.x, y: away.y, anchored: false });
  game.region = away.id;
  step(game, []);
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => game });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Fight" }).click();
  await expect(dialog.getByRole("img", { name: /Delphine/ })).toHaveAttribute(
    "src",
    /outcomes\/mai-tai-town\/fight\.jpg$/,
  );
  await expect(dialog).toHaveAccessibleDescription(/Delphine/);
  await expect(dialog).not.toContainText("drop on the bar");
  await expect(dialog.getByRole("button", { name: "Go on" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("turn")).toBeVisible();
});

test("freeing Frunkle updates the wet brick at Tell Ushmu", async ({ page }) => {
  const game = start("Proof");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await dialog.getByRole("button", { name: "Free Frunkle" }).click();
  await expect(dialog).toContainText("Tastes like a boot.");
  await expect(dialog.locator(".islander img")).toHaveAttribute("src", /frunkle\.jpg$/);
  await dialog.getByRole("button", { name: "Go on" }).click();
  const saved = parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true);
  const brick = saved.world.islands.find((i) => i.name === "Tell Ushmu");
  if (!brick) throw Error("no brick");
  anchorBy(saved, brick);
  saved.region = brick.region;
  const kick = { type: "respond", island: brick.id, step: "welcome", choice: 0 } as const;
  obey(saved, kick);
  obey(saved, kick); // Go on, past the fire
  await goToTest(page, { game: () => saved, keys: ["KeyF"] });
  await expect(dialog).toContainText("FREE FRUNKLE");
  await expect(dialog).toContainText("ABOUT FUCKING TIME");
  const statue = saved.world.islands.find((i) => i.name === "Tolgai");
  if (!statue) throw Error("no statue");
  saved.seas.Tena = { ...blankSea(), arrived: true };
  anchorBy(saved, statue);
  saved.region = statue.region;
  await goToTest(page, { game: () => saved, keys: ["KeyF"] });
  await expect(dialog).toContainText("FREE FRUNKLE");
  await expect(dialog).toContainText("ABOUT FUCKING TIME");
});
