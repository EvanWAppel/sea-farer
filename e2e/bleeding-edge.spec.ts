import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { MARKET } from "../src/content/seas/bleeding-edge";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

test("start in the market and see Loosi fall at Flicker", async ({ page }) => {
  await choose(page, { motion: "less", text: 200 });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.getByRole("button", { name: new RegExp(MARKET) }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  await page.getByText(TEST_WORDS.visit).click();
  await page.getByRole("button", { name: "Flicker", exact: true }).click();
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("balcony");
  const loosi = dialog.getByRole("img", { name: /Loosi/ });
  await expect(loosi).toHaveAttribute("src", /\/bleeding-edge\/loosi\.jpg$/);
  await expect(loosi).toHaveJSProperty("naturalWidth", 820);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("in my noodles");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("FREE FRUNKLE");
  await expect(dialog.getByRole("img", { name: /Fizz/ })).toHaveAttribute(
    "src",
    /\/bleeding-edge\/fizz\.jpg$/,
  );
});

function dinner() {
  const sea = testSeas().find((s) => s.name === MARKET);
  if (!sea) throw Error(MARKET);
  const g = embarkInSea("palace", sea.id);
  g.memory.introduced = true;
  anchorBy(g, claimAround(g, "Slurp"));
  return g;
}

test("dinner keeps Tena’s song and the kissberries after a stay in Mai Tai Town", async ({
  page,
}) => {
  const game = dinner();
  game.seas.Tena = { ...blankSea(), facts: { singing: true } };
  game.seas["The Small Hours"] = { ...blankSea(), facts: { berries: 2 } };
  game.seas["Mai Tai Town"] = { ...blankSea(), facts: { free: true } };
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await expect(button("Ride with Loosi")).toBeVisible();
  await button("About Suun").click();
  await expect(button("Sing")).toBeVisible();
  await button("About Log").click();
  await button("Eat a kissberry").click();
  await button("Go on").click();
  const saved = parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true);
  expect(saved.seas["The Small Hours"]?.facts.berries).toBe(1);
  expect(saved.seas.Tena?.facts.singing).toBe(true);
  expect(saved.seas["Mai Tai Town"]?.facts.free).toBe(true);
  expect(saved.claims.conflicts[0]?.result).toBeNull();
});

test("Loosi waits at dinner and the sauce button stays still at double text", async ({ page }) => {
  await choose(page, { motion: "less", text: 200 });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: dinner, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = panel.getByRole("button", { name: "YOUR SAUCE SUCKS" });
  await expect(button).toHaveCSS("animation-name", "none");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyC");
  await button.press("Enter");
  await expect(panel).toContainText("The music stops");
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect
    .poll(
      async () =>
        parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true).battle
          ?.stage,
    )
    .toBe("fight");
});

test("outlast Loosi, hear the bet pay out, and put up the rail", async ({ page }) => {
  await choose(page);
  await goToTest(page, { game: dinner, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const press = async (name: string) => panel.getByRole("button", { name, exact: true }).click();
  await press("Ride with Loosi");
  for (let turn = 0; turn < 4; turn++) await press("Hold on");
  await expect(panel).toContainText("Loosi has turned in");
  await press("Turn in");
  await press("Go on");
  await expect(panel).toContainText("I'm ruined");
  await press("Go on");
  await expect(panel).toContainText("A whole fortune");
  await press("Go on");
  await press("Put up a rail");
  await expect(panel.locator(".islander img")).toHaveAttribute("src", /bleeding-edge\/rail\.jpg$/);
  await press("Go on");
  await expect
    .poll(
      async () =>
        parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true).seas[
          MARKET
        ]?.facts.rail,
    )
    .toBe(true);
});

test("arriving on a plotted course records Flicker's clue before going ashore", async ({
  page,
}) => {
  const sea = testSeas().find((s) => s.name === MARKET);
  if (!sea) throw Error(MARKET);
  const game = embarkInSea("arrival", sea.id);
  game.memory.introduced = true;
  game.seas[MARKET] = { ...blankSea(), arrived: true };
  const land = game.world.islands.find((i) => i.name === "Flicker");
  if (!land) throw Error("no Flicker");
  anchorBy(game, land);
  game.ship.anchored = false;
  game.course = { x: game.ship.x, y: game.ship.y, speed: 1 };
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await expect(page.getByRole("dialog")).toContainText("FREE FRUNKLE");
  const saved = parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true);
  expect(saved.ship.anchored).toBe(true);
  expect(saved.seas[MARKET]?.facts.Flicker).toBe(true);
});
