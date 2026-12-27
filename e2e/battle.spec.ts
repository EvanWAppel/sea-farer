import { expect, type Page, test } from "@playwright/test";
import { FIELD } from "../src/content/battle";
import { type Game, newGame } from "../src/sim/game";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { open } from "./open";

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

test("sail, fire and end the turn by keyboard alone", async ({ page }) => {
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

test("the same by mouse alone", async ({ page }) => {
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

test("nothing sails on behind a fight, and it survives closing the page", async ({ page }) => {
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

test("decide about a beaten ship, and what to bring", async ({ page }) => {
  await open(page, beaten(armed(), 3), "turn");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: /^Loot/ })).toBeFocused();
  await expect(dialog.getByTestId("take-glow")).toHaveText("3 / 3");
  await page.screenshot({ path: "shots/spoils-loot.png" });
  await dialog.getByRole("button", { name: "− Glow" }).click();
  await expect(dialog.getByTestId("take-glow")).toHaveText("2 / 3");

  await dialog.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(dialog.getByRole("alert")).toContainText("wants 4 hands and you have 3");
  await expect(dialog.getByRole("radio", { name: /^Take the ship/ })).toHaveAccessibleName(
    /with the coin and the cargo in it/,
  );
  await expect(dialog).toContainText("You get their 24 coin.");
  await page.screenshot({ path: "shots/spoils-take.png" });
  await dialog.getByRole("button", { name: "Take the ship" }).click();
  await expect(page.getByTestId("class")).toHaveText("Cutter");
  await expect(page.getByTestId("coin")).toHaveText("34 coin");
  await expect(page.getByRole("status")).toContainText("The old boat drifts off");
});

test("the fight fits a small screen", async ({ page }) => {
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

  // The words keep off the map, however long, and every hex is big enough to hit.
  await orders(page)
    .getByRole("button", { name: /^Fire at the sails/ })
    .click();
  const boxOf = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`no ${selector}`);
    return box;
  };
  const [sea, field, said, plan] = [
    await boxOf(".map"),
    await boxOf(".field .grid"),
    await boxOf(".said"),
    await boxOf(".plan"),
  ];
  expect(field.width / (FIELD.radius * 2 + 1)).toBeGreaterThan(32);
  expect(field.x).toBeGreaterThanOrEqual(sea.x);
  expect(field.x + field.width).toBeLessThanOrEqual(sea.x + sea.width);
  expect(said.y + said.height).toBeLessThanOrEqual(field.y);
  expect(plan.y).toBeGreaterThanOrEqual(field.y + field.height);
  expect(plan.y + plan.height).toBeLessThanOrEqual(sea.y + sea.height);
});

test("keeps still for those who would rather it did, and still shows their turn", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  const styleOf = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const { animationName, transitionDuration } = getComputedStyle(el);
        return { animationName, transitionDuration };
      });
  const still = { animationName: "none", transitionDuration: "0s" };
  for (const moving of [".flow.wind", ".flow.current", ".vessel", ".label", ".under"])
    expect(await styleOf(moving), moving).toEqual(still);
  await page.keyboard.press("Digit1");
  for (const moving of [".shots .smoke", ".flash"])
    expect(await styleOf(moving), moving).toEqual(still);
  // Their turn is a list of things that happened, not an effect: it comes one at a time as ever.
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await expect(turn(page)).toContainText("Round 2", { timeout: 10_000 });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect((await styleOf(".flow.wind")).animationName).toBe("flow");
});
