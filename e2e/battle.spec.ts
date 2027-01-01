import { expect, type Page, test } from "@playwright/test";
import { FIELD } from "../src/content/battle";
import { CROSSINGS } from "../src/content/crossings";
import { SPOILS_WORDS } from "../src/content/fight-words";
import { WATER } from "../src/content/fleet-words";
import { STANDINGS, type Standing } from "../src/content/standing";
import { reachOf } from "../src/sim/battle";
import { type Game, newGame } from "../src/sim/game";
import { type Hex, hexPoint } from "../src/sim/hex";
import type { Ship } from "../src/sim/sailing";
import type { Fighter, GameEvent } from "../src/sim/state";
import { goAbroad } from "../test/helpers/deeps";
import { addBoat, joinBattle, meet } from "../test/helpers/fight";
import { hurry, open, sure } from "./open";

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

test("both warnings count the guns the smaller crew can fire", async ({ page }) => {
  const game = armed();
  const guns = Array<"guns">(5).fill("guns");
  Object.assign(game.ship, { kind: "leviathan", hands: 80, gear: guns });
  meet(game, addBoat(game, "pirate", { kind: "leviathan", hands: 42, gear: ["muskets", ...guns] }));
  await open(page, game);
  const them = page.getByRole("region", { name: "Them" });
  await expect(them.getByTestId("looks")).toHaveText("About your size");
  await page.getByRole("button", { name: /^Attack/ }).click();
  await expect(page.getByTestId("round-balance")).toHaveText("Round 1. Even");
});

test("mending shows the gain in moves, including none", async ({ page }) => {
  const game = armed();
  game.ship.rig = 49;
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await expect(orders(page).getByRole("button", { name: /^Mend the sails/ })).toContainText(
    "No extra moves next turn if wind and crew hold",
  );
});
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
  await hurry(page);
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
  await expect(page.getByRole("log")).toContainText("Everybody hangs the hell on.");
  await orders(page)
    .getByRole("button", { name: /^End turn/ })
    .click();
  await expect(turn(page)).toContainText("Their turn");
  // A click anywhere hurries it along, and does nothing else.
  await page.waitForTimeout(350);
  await page.locator("header h2").click();
  await expect(turn(page)).toContainText("Your turn");
});

test("what is pressed to hurry their turn along isn't taken for an order", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  await page.keyboard.press("Digit4");
  await page.keyboard.press("Digit4");
  await page.keyboard.press("KeyQ");
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("One action left");
  const moves = await page.getByTestId("moves").innerText();
  // The same goes for a second click, on whatever is under it.
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  await orders(page)
    .getByRole("button", { name: /^Brace/ })
    .dblclick({ force: true });
  await expect(turn(page)).toContainText("One action left");
  expect(moves).toMatch(/moves? left/);
  await page.waitForTimeout(450);
  await page.keyboard.press("Digit4");
  await expect(turn(page)).not.toContainText("One action left");
});

test("nothing sails on behind a fight, and it survives closing the page", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("moves")).toHaveText("3 moves left");
  await page.keyboard.press("KeyZ");
  await expect(
    orders(page).getByRole("button", { name: /^Fire at the sails and end the turn/ }),
  ).toBeEnabled();
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(orders(page).getByRole("button", { name: /^The sails/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    orders(page).getByRole("button", { name: /^Fire at the sails and end the turn/ }),
  ).toBeEnabled();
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
  // Ore fills what is left, and then there is no more adding anything.
  const more = dialog.getByRole("button", { name: "+ Ore" });
  for (let i = 0; i < 12 && (await more.isEnabled()); i++) await more.click();
  await expect(more).toBeDisabled();
  const [used, room] = ((await dialog.getByTestId("load").innerText()).match(/\d+/g) ?? []).map(
    Number,
  );
  expect(used).toBeLessThanOrEqual(room ?? 0);
  await expect(dialog.getByTestId("take-ore")).not.toHaveText("12 / 12");

  await dialog.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(dialog.getByRole("alert")).toContainText("wants 4 hands and you have 3");
  const yours = dialog.getByRole("region", { name: "Yours" });
  await expect(yours).toContainText("Skiff");
  await expect(yours.getByTestId("hull")).toHaveText("Sound");
  const theirs = dialog.getByRole("region", { name: "Theirs" });
  await expect(theirs).toContainText("Cutter");
  await expect(theirs.getByTestId("hull")).not.toHaveText("Sound");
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

for (const [size, width, height, text] of [
  ["1280x720", 1280, 720, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`a crew that is good at it is told that it starts again in a beaten ship: ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (text) => localStorage.setItem("sea-farer:settings", text),
      JSON.stringify({ text }),
    );
    const [green, , , old] = STANDINGS as readonly [Standing, Standing, Standing, Standing];
    const game = beaten(armed(), 4);
    game.ship.xp = old.from;
    await open(page, game, "turn");
    const dialog = page.getByRole("dialog");
    const take = dialog.getByRole("radio", { name: /^Take the ship/ });
    const again = SPOILS_WORDS.startsAgain(old.name, green.name).trim();
    await expect(take).toHaveAccessibleName(new RegExp(again));
    await take.check();
    const figures = (name: string) => dialog.getByRole("region", { name }).locator(".figures");
    await expect(figures("Yours")).toContainText(`${SPOILS_WORDS.crew}${old.name}`);
    await expect(figures("Theirs")).toContainText(`${SPOILS_WORDS.crew}${green.name}`);
    const wide = await dialog.evaluate((el) =>
      [el, ...el.querySelectorAll(".sides section, .figures, .ways label")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.tagName),
    );
    expect(wide).toEqual([]);
    await page.screenshot({ path: `shots/spoils-crew-${size}.png` });
    await figures("Theirs").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shots/spoils-crew-figures-${size}.png` });
    await dialog.getByRole("button", { name: "Take the ship" }).click();
    const said = page.locator(".notices").getByText(SPOILS_WORDS.startedAgain(green.name));
    await expect(said).toHaveCount(1);
  });

for (const [size, width, height, text] of [
  ["1280x720", 1280, 720, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`taking a ship that can't get home says so, before and after: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (text) => localStorage.setItem("sea-farer:settings", text),
      JSON.stringify({ text }),
    );
    const game = armed();
    goAbroad(game, "deep");
    game.ship.kind = "sloop";
    const cut = CROSSINGS.battered;
    await open(page, beaten(game, 6), "turn");
    const dialog = page.getByRole("dialog");
    const take = dialog.getByRole("radio", { name: /^Take the ship/ });
    await expect(take).toHaveAccessibleName(new RegExp(cut));
    await take.check();
    const figures = (name: string) => dialog.getByRole("region", { name }).locator(".figures");
    await expect(figures("Yours")).toContainText(`${WATER.name}${WATER.says.deep}`);
    await expect(figures("Theirs")).toContainText(`${WATER.name}${WATER.says.shallow}`);
    await page.screenshot({ path: `shots/spoils-cut-off-${size}.png` });
    await figures("Theirs").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shots/spoils-cut-off-figures-${size}.png` });
    await dialog.getByRole("button", { name: "Take the ship" }).click();
    await expect(page.locator(".notices").getByText(cut)).toHaveCount(1);
  });

test("a crew that is green already is told nothing about it", async ({ page }) => {
  await open(page, beaten(armed(), 4), "turn");
  const take = page.getByRole("radio", { name: /^Take the ship/ });
  await expect(take).toHaveAccessibleName(/too\. ?Your old boat stays behind\.$/);
});

test("the fight fits a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const game = armed();
  Object.assign(game.ship, { hull: 60, rig: 58, hands: 5 });
  joinBattle(game, addBoat(game, "pirate", { kind: "cutter", hands: 7, rig: 20 }));
  await open(page, game, "turn");
  await expect(
    orders(page).getByRole("button", { name: /^Fire at the ship and end the turn/ }),
  ).toBeInViewport({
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
  await page.waitForTimeout(450);
  // Their turn is a list of things that happened, not an effect: it comes one at a time as ever.
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await expect(turn(page)).toContainText("Round 2", { timeout: 10_000 });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  // The page hears of it a moment later.
  await expect.poll(async () => (await styleOf(".flow.wind")).animationName).toBe("flow");
});

test("moving into a smaller ship says who won't fit", async ({ page }) => {
  const game = armed();
  Object.assign(game.ship, { kind: "cutter", hands: 8 });
  const them = { at: { q: 1, r: -1 }, out: "struck" } as const;
  joinBattle(game, addBoat(game, "pirate", { hands: 1 }), {}, them, { stage: "spoils" });
  await open(page, game, "turn");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(dialog.getByRole("alert")).toContainText("no room for 3 of your crew");
});

test("the map and the cards show what is so", async ({ page }) => {
  const game = armed();
  const boat = addBoat(game, "pirate", { kind: "cutter", hands: 6 });
  joinBattle(game, boat, { began: 5 }, { braced: true });
  await open(page, game, "turn");
  const card = (name: string) => page.getByRole("region", { name });
  const crewBar = (name: string) => card(name).locator(".filled").last().getAttribute("style");
  await expect(card("You")).toContainText("Skiff");
  await expect(card("You")).toContainText("4 hands");
  await expect(card("You")).not.toContainText("braced");
  expect(await crewBar("You")).toContain("80%");
  await expect(card(boat.name)).toContainText("Cutter, braced");
  await expect(card(boat.name)).toContainText("6 hands");
  expect(await crewBar(boat.name)).toContain("100%");
  await expect(page.getByTestId("around")).toHaveText(
    "You are pointing east. The Civil Apology is 4 lengths away to the north-east, pointing west. " +
      "The wind blows south-east, at 80%.",
  );
  await expect(page.getByRole("application")).toHaveAccessibleDescription(/4 lengths away/);
  await expect(page.locator("aside")).toContainText("They will try the same.");

  const turnedTo = (what: string) => page.locator(what).getAttribute("transform");
  expect(await turnedTo(".weather.wind g")).toBe("rotate(60)");
  expect(await turnedTo(".weather.current g")).toBe("rotate(300)");

  // Every hex says what the simulation will charge for it.
  const costs = new Map<string, number>();
  for (const { at, cost } of reachOf(game, 0)) {
    const key = `${at.q},${at.r}`;
    costs.set(key, Math.min(cost, costs.get(key) ?? cost));
  }
  const spots = page.locator(".spot:has(text)");
  expect(await spots.count()).toBe(costs.size - 1); // all but the one it is in
  const shown = await spots.evaluateAll((all) =>
    all.map((g) => [g.getAttribute("data-hex"), Number(g.textContent)] as const),
  );
  for (const [key, cost] of shown) expect(cost, key ?? "").toBe(costs.get(key ?? ""));

  // The arcs are where the guns would be.
  const arcs = page.locator(".arcs");
  const aimed = async (at: Hex, facing: number) => {
    const { x, y } = hexPoint(at);
    await expect(arcs).toHaveAttribute("transform", new RegExp(`^translate\\(${x} ${y}\\)`));
    const turned = /rotate\((.*)\)/.exec((await arcs.getAttribute("transform")) ?? "")?.[1];
    expect(Number(turned)).toBeCloseTo(facing * 60);
  };
  await aimed({ q: -2, r: 1 }, 0);
  await page.locator('[data-hex="-1,1"]').click();
  await page.locator('.ring [data-facing="1"]').hover();
  await aimed({ q: -1, r: 1 }, 1);
  await page.keyboard.press("Escape");
  await page.locator("header h2").hover(); // or whatever hex is under the mouse is the next idea
  await aimed({ q: -2, r: 1 }, 0);

  await orders(page)
    .getByRole("button", { name: /^Fire at the sails/ })
    .click();
  const [, hits, shots] = /(\d+) of your (\d+) musket shots/.exec(
    await page.getByRole("log").innerText(),
  ) ?? [null, "none", "none"];
  await expect(page.locator('.shots line[data-hit="true"]')).toHaveCount(Number(hits));
  await expect(page.locator(".shots line")).toHaveCount(Number(shots));
});

test("every key in a fight goes to the right place", async ({ page }) => {
  test.setTimeout(40_000);
  const game = armed();
  // Far apart and with nothing in the way, so that nobody wins before the end.
  joinBattle(game, addBoat(game, "pirate"), { at: { q: -6, r: 3 } }, { at: { q: 6, r: -3 } });
  await open(page, game, "turn");
  const moves = page.getByTestId("moves");
  const plan = page.getByTestId("plan");
  const menu = page.getByRole("dialog", { name: "Menu" });
  const lines = () => page.getByRole("log").getByRole("listitem").count();
  await page.waitForTimeout(450);

  // Every order is saved as it is given, not when the page is closed.
  await page.keyboard.press("KeyW");
  await expect(moves).toHaveText("3 moves left");
  const saved = await page.evaluate(() => localStorage.getItem("sea-farer:save"));
  expect(JSON.parse(saved ?? "").game.battle.fighters[0].moves).toBe(3);
  // It was twelve lengths before that.
  await expect(page.getByTestId("around")).toContainText("is 11 lengths away");
  const aim = page.locator("aside").getByText("They will try the same.");
  await expect(aim).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(plan).toContainText("Sail here");
  await page.keyboard.press("Escape");
  await expect(plan).not.toContainText("Sail here");
  await expect(menu).toBeHidden();

  // The menu is about the fight, and the fight can't be fought from it.
  await page.keyboard.press("Escape");
  await expect(menu).toContainText("Fire if ready and end the turn");
  await expect(menu).not.toContainText("Zoom");
  await expect(menu).toContainText("Back to the fight");
  await page.keyboard.press("KeyW");
  await page.keyboard.press("Digit4");
  await menu.getByRole("button", { name: "Back to the fight" }).click();
  // It hands the focus back a frame after it has gone.
  await expect(page.getByRole("application")).toBeFocused();
  await expect(moves).toHaveText("3 moves left");
  await expect(turn(page)).toContainText("One action left");

  // Space presses the button it is on, and only that.
  await orders(page)
    .getByRole("button", { name: /^Brace/ })
    .focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "You" })).toContainText("braced");
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("Round 1");

  // With a hex picked it sails there. A turn already spent has nothing to say about shots.
  await page.keyboard.press("ArrowRight");
  await expect(plan).toContainText("Sail here");
  await expect(plan).not.toContainText("From there");
  await page.keyboard.press("Enter");
  await expect(plan).toContainText("Which way should it point?");
  await page.keyboard.press("Space");
  await expect(moves).toHaveText("2 moves left");
  await expect(turn(page)).toContainText("Round 1");

  // Held down, it ends one turn, and hurries nobody.
  for (let i = 0; i < 60; i++) {
    await page.keyboard.down("Space");
    await page.waitForTimeout(40);
    if (i === 2) await expect(turn(page)).toContainText("Their turn");
  }
  await expect(turn(page)).toContainText("Your turn", { timeout: 10_000 });
  await page.waitForTimeout(450);
  await page.keyboard.down("Space");
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("Round 2");
  await page.keyboard.up("Space");

  // The menu stops their turn where it is.
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.keyboard.press("Escape");
  await expect(menu).toBeVisible();
  const before = await lines();
  await page.waitForTimeout(1300);
  expect(await lines()).toBe(before);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(turn(page)).toContainText("Round 3", { timeout: 10_000 });
  await expect(aim).toHaveCount(0);

  // A double click is one order. A hurried Space is only a hurried Space.
  await page.waitForTimeout(450);
  await orders(page)
    .getByRole("button", { name: /^(End turn|Fire at the (ship|sails|engine) and end the turn)/ })
    .dblclick();
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  // A click on the menu's own button opens the menu. Anywhere else, it hurries them.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(menu).toBeVisible();
  await expect(turn(page)).toContainText("Their turn");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.locator("header h2").click();
  await expect(turn(page)).toContainText("Round 4");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("Round 4");
});

test("each way out of a fight says what it was, and not being saved is said throughout", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("no room");
    };
  });
  const unsaved = "Your browser refused to save the game";
  const notices = page.locator(".notices");
  const alert = page.locator("aside").getByRole("alert");
  const start = async (
    you: Partial<Fighter>,
    them: Partial<Fighter>,
    boat: Partial<Ship>,
    ends?: "lost" | "they-fled",
  ) => {
    const game = armed();
    joinBattle(game, addBoat(game, "pirate", boat), you, them);
    const so = (events: GameEvent[]) =>
      events.some((e) => e.type === "battle-over" && e.how === ends);
    await open(page, ends ? sure(game, { do: "end" }, so) : game, "turn");
    await expect(alert).toContainText(unsaved);
    await page.waitForTimeout(450);
  };
  const end = orders(page).getByRole("button", {
    name: /^(End turn|Fire at the (ship|sails|engine) and end the turn)/,
  });
  const run = orders(page).getByRole("button", { name: /^Run for it/ });

  // Over the edge, once the bow is pointing at it.
  await start({ at: { q: -8, r: 3 }, facing: 3 }, {}, {});
  await expect(run).toContainText("Over the edge, and away");
  await page.keyboard.press("KeyE");
  await expect(run).toContainText("Point the bow off the map");
  await page.keyboard.press("KeyQ");
  await page.keyboard.press("Digit7");
  await expect(page.locator(".over")).toContainText("You're away");
  await expect(page.getByTestId("you")).toHaveCount(0);
  await expect(page.getByTestId("them")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(notices).toContainText(unsaved);
  await expect(notices).not.toContainText("You wash up");

  // They leave.
  await start({}, { at: { q: 8, r: -3 }, facing: 0, began: 3 }, { hands: 1 }, "they-fled");
  await end.click();
  await expect(turn(page)).not.toContainText("It is over");
  await expect(page.locator(".over")).toContainText("They've got away", { timeout: 10_000 });
  await expect(page.getByTestId("them")).toHaveCount(0);
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: "Back to sea" }).click();
  await expect(notices).not.toContainText("You wash up");

  // Or they win, which isn't given away before it has been seen.
  const crowd = { kind: "cutter", hands: 10 } as const;
  await start({ at: { q: 0, r: -1 }, began: 5 }, { at: { q: 1, r: -1 } }, crowd, "lost");
  await end.click();
  await expect(turn(page)).toContainText("Their turn");
  await expect(turn(page)).not.toContainText("It is over");
  await expect(page.locator(".over")).toContainText("They've taken the ship", { timeout: 10_000 });
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(notices).toContainText("You wash up");
});

test("nothing opens over the menu", async ({ page }) => {
  const game = armed();
  joinBattle(game, addBoat(game, "pirate", { hands: 1 }), {}, { began: 5 });
  const struck = (events: GameEvent[]) =>
    events.some((e) => e.type === "battle" && e.note.what === "struck");
  await open(page, sure(game, { do: "fire", at: 1, aim: "crew" }, struck), "turn");
  await page.keyboard.press("Digit2");
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: "Menu" });
  const spoils = page.getByRole("dialog", { name: /yours to decide about/ });
  await expect(menu).toBeVisible();
  await page.waitForTimeout(1300);
  await expect(spoils).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(spoils).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(spoils).toBeVisible();
  await expect(menu).toBeHidden();
});
