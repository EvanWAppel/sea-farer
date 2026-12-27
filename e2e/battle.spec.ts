import { expect, type Page, test } from "@playwright/test";
import { type Game, newGame } from "../src/sim/game";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { open } from "./open";

/** These wait for the battle branch to be merged. */
const later = test.fixme;

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const armed = (): Game => {
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands: 4 });
  Object.assign(game.ship.hold, { provisions: 4, timber: 3 });
  return game;
};
const turn = (page: Page) => page.getByTestId("turn");
const orders = (page: Page) => page.getByRole("region", { name: "Orders" });

later("sail, fire and end the turn by keyboard alone", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await expect(turn(page)).toContainText("Your turn");
  await page.screenshot({ path: "shots/battle.png" });

  // One step by its own key, then a longer way picked on the map.
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("moves")).toHaveText("3 moves left");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("plan")).toContainText("Sail here, 1 move, pointing east");
  await expect(page.getByTestId("plan")).toContainText("From there: ");
  await page.keyboard.press("Enter");
  if (await page.getByText("Which way should it point?").isVisible()) {
    await page.keyboard.press("KeyE");
    await expect(page.getByTestId("plan")).toContainText("pointing south-east");
    await page.screenshot({ path: "shots/battle-ring.png" });
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("moves")).toHaveText("one move left");
  }

  await page.keyboard.press("Digit1");
  await expect(page.getByRole("log")).toContainText(/You fire|sails/);
  await expect(orders(page).getByRole("button", { name: /^Brace/ })).toBeDisabled();
  await page.screenshot({ path: "shots/battle-fired.png" });

  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(1300);
  await page.screenshot({ path: "shots/battle-theirs.png" });
  await page.keyboard.press("KeyZ");
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("Round 2");
});

later("the same by mouse alone", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  const ship = page.getByTestId("you").locator(".vessel");
  const before = await ship.getAttribute("style");
  await page.locator('[data-hex="0,0"]').hover();
  await expect(page.getByTestId("plan")).toContainText("Sail here");
  await page.screenshot({ path: "shots/battle-plan.png" });
  await page.locator('[data-hex="-1,1"]').click();
  await page.locator(".ring [data-facing]").first().click();
  await expect(ship).not.toHaveAttribute("style", before ?? "");
  await orders(page)
    .getByRole("button", { name: /^Brace/ })
    .click();
  await expect(page.getByRole("log")).toContainText("Everyone holds on to something.");
  await orders(page)
    .getByRole("button", { name: /^End turn/ })
    .click();
  await expect(turn(page)).toContainText("Their turn");
  // A click anywhere hurries it along, and does nothing else.
  await page.locator("header h2").click();
  await expect(turn(page)).toContainText("Your turn");
});

later("nothing sails on behind a fight, and it survives closing the page", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("moves")).toHaveText("3 moves left");
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("moves")).toHaveText("3 moves left");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
});

const beaten = (game: Game, hands: number) => {
  Object.assign(game.ship, { hands });
  const boat = addBoat(game, "pirate", { kind: "cutter", rig: 35, hull: 72, hands: 2 });
  Object.assign(boat.ship.hold, { glow: 3, salvage: 8, ore: 12, provisions: 6 });
  const near = { at: { q: 1, r: -1 }, out: "struck" } as const;
  return joinBattle(game, boat, { at: { q: 0, r: -1 } }, near, { stage: "spoils" });
};

later("decide about a beaten ship, and what to bring", async ({ page }) => {
  await open(page, beaten(armed(), 3), "turn");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: /^Loot/ })).toBeFocused();
  await expect(dialog.getByTestId("take-glow")).toHaveText("3 / 3");
  await page.screenshot({ path: "shots/spoils-loot.png" });
  await dialog.getByRole("button", { name: "− Glow" }).click();
  await expect(dialog.getByTestId("take-glow")).toHaveText("2 / 3");

  await dialog.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(dialog.getByRole("alert")).toContainText("wants 4 hands and you have 3");
  await page.screenshot({ path: "shots/spoils-take.png" });
  await dialog.getByRole("button", { name: "Take the ship" }).click();
  await expect(page.getByTestId("class")).toHaveText("Cutter");
  await expect(page.getByRole("status")).toContainText("The old boat drifts off");
});

later("the fight fits a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const game = armed();
  Object.assign(game.ship, { hull: 60, rig: 58, hands: 5 });
  joinBattle(game, addBoat(game, "pirate", { kind: "cutter", hands: 7, rig: 20 }));
  await open(page, game, "turn");
  await expect(orders(page).getByRole("button", { name: /^End turn/ })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole("log")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "shots/battle-small.png" });
});
