import { expect, type Locator, type Page, test } from "@playwright/test";
import { offersHere } from "../src/app/empire";
import { TOGETHER } from "../src/content/company-words";
import { SPOILS_WORDS } from "../src/content/fight-words";
import type { Gear } from "../src/content/goods";
import { FORCE } from "../src/content/power-words";
import type { Battle, Game } from "../src/sim/state";
import { alongside, command } from "../test/helpers/captains";
import { crowd, type Entry } from "../test/helpers/company";
import { addBoat, meet } from "../test/helpers/fight";
import { openSea } from "../test/helpers/game";
import { withMiddle } from "../test/helpers/hub";
import { gameInPort } from "../test/helpers/ports";
import { give } from "../test/helpers/powers";
import { open, sure } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** The names test/helpers/company gives them, in the order they fight in. */
const [APOLOGY, HERON, SEQUEL] = ["Civil Apology", "Late Heron", "Plain Sequel"] as const;
const [COPY, KETTLE] = ["Fair Copy", "Second Kettle"] as const;

const turn = (page: Page) => page.getByTestId("turn");
const log = (page: Page) => page.getByRole("log");
const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const aimAt = (page: Page, name: string) =>
  page.getByRole("button", { name: TOGETHER.aim(name), exact: true });
const over = (page: Page) => page.locator(".over");
const spoils = (page: Page) => page.getByRole("dialog", { name: /yours to decide about/ });
/** The map mark on whoever's turn it is, or whoever is aimed at. */
const mark = (page: Page, what: "turn" | "aimed") => page.locator(`[data-mark="${what}"]`);
const place = async (page: Page, what: "turn" | "aimed") =>
  (await mark(page, what).getAttribute("style")) ?? "";
/** Where a ship is drawn, in the same terms as a mark. */
const shipAt = async (page: Page, who: number) =>
  (await page.locator(`.name[data-name="${who}"]`).getAttribute("style")) ?? "";

/** Brisk ships that are beaten by the first good volley. */
const FRAIL: Entry = { ship: { hands: 2, rig: 20 } };
const STOUT: Entry = { ship: { kind: "brig", hands: 24, gear: ["muskets", "guns"] } };
/** Next to an enemy, so that boarding settles it. */
const NEXT_TO: readonly Entry["fighter"][] = [
  { at: { q: 0, r: 0 } },
  { at: { q: 0, r: -3 } },
  { at: { q: 0, r: 3 } },
];
const MINE: readonly Entry["fighter"][] = [
  { at: { q: -1, r: 0 } },
  { at: { q: -1, r: -3 } },
  { at: { q: -1, r: 3 } },
];

/** So many ships a side, each of the player's beside one of theirs and a good deal the stronger. */
function matched(n: number): Game {
  const entry = (e: Entry, fighter: Entry["fighter"]): Entry => ({
    ...e,
    ...(fighter && { fighter }),
  });
  const theirs = NEXT_TO.slice(0, n).map((f) => entry(FRAIL, f));
  const ours = MINE.slice(1, n).map((f) => entry(STOUT, f));
  return crowd(theirs, ours, entry(STOUT, MINE[0]));
}

/** Wait until nobody is having a turn that isn't the player's to give. */
async function settle(page: Page): Promise<void> {
  await expect(turn(page)).not.toContainText("Any key to skip ahead", { timeout: 15_000 });
  await page.waitForTimeout(450);
}

/** Fight until it is over by the number keys and Space, as somebody without a mouse would. */
async function fightOn(page: Page): Promise<void> {
  for (let turns = 0; turns < 40; turns++) {
    await settle(page);
    for (const key of ["Digit3", "Digit2", "Space"]) {
      if (!/Your (turn|orders)/.test(await turn(page).innerText())) return;
      await page.keyboard.press(key);
    }
  }
  throw new Error("it never ends");
}

/** Decide about every beaten ship by keyboard, letting each go. Says how many there were. */
async function letAllGo(page: Page): Promise<number> {
  let n = 0;
  for (; n < 4; n++) {
    const dialog = spoils(page);
    const isThere = await dialog.waitFor({ state: "visible", timeout: 2500 }).then(
      () => true,
      () => false,
    );
    if (!isThere) return n;
    await page.waitForTimeout(450);
    const title = await dialog.getAttribute("aria-label");
    const radio = dialog.getByRole("radio", {
      name: new RegExp(SPOILS_WORDS.choices.release.name),
    });
    await radio.focus();
    await page.keyboard.press("Space");
    const button = dialog.getByRole("button", { name: SPOILS_WORDS.choices.release.name });
    for (let i = 0; i < 20 && !(await button.evaluate((b) => b === document.activeElement)); i++)
      await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: title ?? "", exact: true })).toHaveCount(0);
  }
  return n;
}

for (const n of [2, 3])
  test(`${n} against ${n}, to the end, by keyboard alone`, async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, matched(n), "turn");
    await expect(turn(page)).toContainText("Your turn");
    await page.screenshot({ path: `shots/company-${n}.png` });
    await fightOn(page);
    // Every one of them gives up, and every one is decided about.
    expect(await letAllGo(page)).toBe(n);
    await expect(page.getByTestId("status")).toBeVisible();
  });

test("whose turn it is, on the map, the card and the orders", async ({ page }) => {
  await open(page, crowd([{}, {}], [{ ship: { gear: ["guns", "muskets"] } }]), "turn");
  await expect(card(page, "You")).toHaveAttribute("data-turn", "true");
  expect(await place(page, "turn")).toBe(await shipAt(page, 0));
  await expect(page.getByRole("region", { name: TOGETHER.ordersYou })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Leave it to them/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^(End turn|Fire at the ship and end the turn)/ }),
  ).toBeVisible();

  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await expect(card(page, COPY)).toHaveAttribute("data-turn", "true");
  await expect(card(page, COPY).getByTestId("marks")).toContainText(TOGETHER.turn);
  await expect(card(page, "You")).toHaveAttribute("data-turn", "false");
  expect(await place(page, "turn")).toBe(await shipAt(page, 3));
  const orders = page.getByRole("region", { name: TOGETHER.orders(COPY) });
  await expect(orders.getByRole("button", { name: /^The ship/ })).toBeVisible();
  await expect(page.locator('.arcs [data-weapon="guns"]')).toHaveCount(1);
  await page.waitForTimeout(450);
  // It is the captain's ship that sails, and nobody else's.
  const was = [await shipAt(page, 0), await shipAt(page, 3)];
  const moves = await page.getByTestId("moves").innerText();
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("moves")).not.toHaveText(moves);
  expect(await shipAt(page, 0)).toBe(was[0]);
  expect(await shipAt(page, 3)).not.toBe(was[1]);
});

test("a double press ends one turn and not the next ship's as well", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}]), "turn");
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await page.waitForTimeout(600);
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(/Their turn: the/);
});

test("the end button offers the broadside past a ship close enough to board", async ({ page }) => {
  const game = crowd(
    [{ fighter: { at: { q: 1, r: 0 } } }, { fighter: { at: { q: -1, r: 2 } } }],
    [],
    { ship: { gear: ["guns"] }, fighter: { at: { q: 0, r: 0 }, facing: 0 } },
  );
  await open(page, game, "turn");
  await expect(aimAt(page, HERON)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Fire at the ship and end the turn/ }).click();
  await expect(log(page)).toContainText(HERON);
});

test("aim by mouse on the map, on a card, and by its key", async ({ page }) => {
  const big: Entry = { ship: { kind: "brig", hands: 24 } };
  await open(page, crowd([big, big, big], [{}, {}]), "turn");
  const first = await aimAt(page, APOLOGY).getAttribute("aria-pressed");
  expect(first).toBe("true");

  await page.locator('[data-target="2"]').click();
  await expect(aimAt(page, HERON)).toHaveAttribute("aria-pressed", "true");
  await expect(aimAt(page, APOLOGY)).toHaveAttribute("aria-pressed", "false");
  expect(await place(page, "aimed")).toBe(await shipAt(page, 2));
  await page.screenshot({ path: "shots/company-aimed.png" });

  // Anywhere on the card, not only on the name.
  await card(page, SEQUEL).click({ position: { x: 100, y: 30 } });
  await expect(aimAt(page, SEQUEL)).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("KeyT");
  await expect(aimAt(page, APOLOGY)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyT");
  await page.keyboard.press("Digit2");
  await expect(log(page)).toContainText(
    new RegExp(`(at the ${HERON}|the ${HERON}'s crew|hit the ${HERON})`),
  );

  // It is still picked when the player's turn comes round again, whoever has come nearer.
  await page.waitForTimeout(100);
  await page.keyboard.press("Space");
  for (const name of [COPY, KETTLE]) {
    await expect(turn(page)).toContainText(TOGETHER.yours(name));
    await page.waitForTimeout(450);
    await page.keyboard.press("Space");
  }
  await expect(turn(page)).toContainText("Round 2", { timeout: 15_000 });
  await settle(page);
  await expect(aimAt(page, HERON)).toHaveAttribute("aria-pressed", "true");
});

test("one turn left to a captain, and then all of them", async ({ page }) => {
  test.setTimeout(30_000);
  // Too big for it to be over in three rounds.
  const big: Entry = { ship: { kind: "brig", hands: 24 } };
  await open(page, crowd([big, big], [big], big), "turn");
  // Not a word of it for the player's own ship.
  await page.keyboard.press("Digit9");
  await expect(turn(page)).toContainText("Your turn");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await page.waitForTimeout(450);
  await page.keyboard.press("Digit8");
  await expect(turn(page)).not.toContainText("Your orders");
  await settle(page);
  await expect(turn(page)).toContainText("Your turn");

  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await page.waitForTimeout(450);
  await page.keyboard.press("Digit9");
  await settle(page);
  await expect(turn(page)).toContainText("Your turn");
  const toggle = page.getByRole("button", { name: TOGETHER.leaveCard(COPY) });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Space");
  await settle(page);
  await expect(turn(page)).toContainText("Round 4");
  await expect(turn(page)).toContainText("Your turn");
});

test("a captain left to it beforehand, by mouse", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}]), "turn");
  const toggle = page.getByRole("button", { name: TOGETHER.leaveCard(COPY) });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(450);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(450);
  await toggle.click();
  await page.getByRole("button", { name: /^(End turn|Fire at the ship and end the turn)/ }).click();
  await expect(turn(page)).toContainText(/On its own: the|Their turn: the/);
  await settle(page);
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("Round 2");
});

test("a captain is sunk, and it says so everywhere", async ({ page }) => {
  const guns: Entry = {
    ship: { kind: "brig", hands: 20, gear: ["guns"] },
    fighter: { at: { q: 0, r: -3 }, facing: 0 },
  };
  const frail: Entry = { ship: { hull: 1 }, fighter: { at: { q: -1, r: -1 } } };
  const game = crowd([guns, { fighter: { at: { q: 7, r: 0 } } }], [frail]);
  (game.battle as Battle).turn = 3;
  const sunk = sure(game, { do: "end" }, (events) =>
    events.some((e) => e.type === "battle" && e.note.what === "sank" && e.note.who === 3),
  );
  await open(page, sunk, "turn");
  await page.keyboard.press("Space");
  await settle(page);
  await expect(card(page, COPY)).toHaveAttribute("data-out", "sunk");
  await expect(card(page, COPY).getByTestId("marks")).toHaveText(TOGETHER.states.sunk);
  await expect(page.locator('.name[data-name="3"]')).toContainText(TOGETHER.states.sunk);
  await expect(log(page)).toContainText(`The ${COPY}`);
  await expect(turn(page)).toContainText("Your turn");
  await page.screenshot({ path: "shots/company-sunk.png" });
});

test("the player runs, and it says what became of everybody", async ({ page }) => {
  const edge: Entry = { fighter: { at: { q: 8, r: 0 }, facing: 0 } };
  await open(
    page,
    crowd([{}, { ship: { hull: 0 }, fighter: { out: "sunk" } }], [{}], edge),
    "turn",
  );
  await expect(page.getByRole("button", { name: /^Run for it/ })).toContainText("85%");
  await page.keyboard.press("Digit7");
  await expect(over(page)).toBeVisible();
  const fates = over(page).getByTestId("fates").getByRole("listitem");
  await expect(fates).toHaveCount(3);
  await expect(fates.first()).toContainText(COPY);
  // The card says the same as the line about it.
  const isSunk = (await fates.first().innerText()) === TOGETHER.fate.you.sunk("Tamsin Orr", COPY);
  await expect(card(page, COPY)).toHaveAttribute("data-out", isSunk ? "sunk" : "fled");
  await expect(mark(page, "turn")).toHaveCount(0);
  await expect(fates.nth(1)).toHaveText(TOGETHER.fate.them.stayed(APOLOGY));
  await expect(fates.nth(2)).toHaveText(TOGETHER.fate.them.sunk(HERON));
  await page.screenshot({ path: "shots/company-over.png" });
  await page.waitForTimeout(450);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("status")).toBeVisible();
});

/** All five things that can be done with a beaten ship are there to be seen. */
async function seesAll(dialog: Locator): Promise<void> {
  await expect(dialog.getByRole("radio")).toHaveCount(5);
  for (const label of await dialog.locator(".ways label").all())
    await expect(label).toBeInViewport({ ratio: 1 });
}

test("the pirate leader is a prize even if the others get away", async ({ page }) => {
  const game = crowd([{ ship: { hands: 3 }, fighter: { out: "struck" } }, {}], [], {
    fighter: { acted: true },
  });
  await open(page, game, "turn");
  await page.getByRole("button", { name: /^Stop pursuit/ }).click();
  await expect(page.getByRole("dialog", { name: SPOILS_WORDS.title(APOLOGY) })).toBeVisible();
});

test("two beaten ships, one after the other", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const struck: Entry = { ship: { hands: 3 }, fighter: { out: "struck" } };
  // Too few hands of the player's own to send any away.
  const mine: Entry = { ship: { hands: 2 } };
  const game = crowd([struck, struck], [{ ship: { kind: "brig", hands: 24 } }], mine);
  (game.battle as Battle).stage = "spoils";
  await open(page, game, "turn");
  const [first, second] = [APOLOGY, HERON].map((name) =>
    page.getByRole("dialog", { name: SPOILS_WORDS.title(name) }),
  );
  if (!first || !second) throw new Error("no dialogs");
  await expect(first.getByTestId("more")).toHaveText(TOGETHER.more(1));
  await expect(first.getByTestId("fates")).toContainText(
    TOGETHER.fate.you.safe("Tamsin Orr", COPY),
  );
  // Each thing said has a line of its own.
  const tops = await first
    .locator("header p")
    .evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(tops.length);
  await page.screenshot({ path: "shots/company-spoils.png" });
  await expect(first.getByRole("radio")).toHaveCount(5);
  await seesAll(first);
  await first.getByRole("radio", { name: new RegExp(SPOILS_WORDS.choices.send.name) }).check();
  // They are the captain's hands, and not the player's.
  await expect(first).toContainText(TOGETHER.send.does(COPY));
  await expect(first.getByTestId("sending")).toContainText(`They come off the ${COPY}`);
  await page.screenshot({ path: "shots/company-spoils-send.png" });
  await first.getByRole("radio", { name: new RegExp(SPOILS_WORDS.choices.release.name) }).check();
  // A second click is not an answer about the second ship.
  await first.getByRole("button", { name: SPOILS_WORDS.choices.release.name }).dblclick();
  await expect(second).toBeVisible();
  await page.waitForTimeout(500);
  await expect(second).toBeVisible();
  await expect(second.getByTestId("more")).toHaveCount(0);
  await expect(second.getByTestId("last")).toHaveText(SPOILS_WORDS.after.release);
  await page.screenshot({ path: "shots/company-spoils-second.png" });
  await second.getByRole("radio", { name: new RegExp(SPOILS_WORDS.choices.release.name) }).check();
  await second.getByRole("button", { name: SPOILS_WORDS.choices.release.name }).click();
  await expect(page.getByTestId("status")).toBeVisible();
});

test("six ships take a while to have their turns, but not a long one", async ({ page }) => {
  const game = crowd([{}, {}, {}], [{}, {}]);
  for (const f of game.battle?.fighters.slice(4) ?? []) f.alone = true;
  await open(page, game, "turn");
  const started = Date.now();
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Any key to skip ahead");
  await expect(turn(page)).not.toContainText("Any key to skip ahead", { timeout: 15_000 });
  console.debug(`five ships' turns took ${Date.now() - started} ms`);
  expect(Date.now() - started).toBeLessThan(8_000);
});

test("any key skips the rest of everybody's turns, and does nothing else", async ({ page }) => {
  const game = crowd([{}, {}, {}], [{}, {}]);
  for (const f of game.battle?.fighters.slice(4) ?? []) f.alone = true;
  await open(page, game, "turn");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Any key to skip ahead");
  await page.waitForTimeout(350);
  await page.keyboard.press("Digit4");
  await expect(turn(page)).toContainText("Your turn", { timeout: 300 });
  await expect(turn(page)).toContainText("One action left");
});

/** Start again on another fight. The page asks before replacing a saved one, so there mustn't be one. */
async function reopen(page: Page, game: Game): Promise<void> {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await open(page, game, "turn");
}

/** Press a button as somebody with only a keyboard would. */
async function pressEnterOn(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
}

test("Space still ends the turn after pressing something on a card", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}]), "turn");
  await pressEnterOn(page, TOGETHER.aim(HERON));
  await expect(aimAt(page, HERON)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));

  await reopen(page, crowd([{}, {}], [{}]));
  const toggle = page.getByRole("button", { name: TOGETHER.leaveCard(COPY) });
  await pressEnterOn(page, TOGETHER.leaveCard(COPY));
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await expect(turn(page)).not.toContainText("Your turn");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
});

test("pressing twice leaves a captain to it once, and does nothing else", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}, {}]), "turn");
  const [copy, kettle] = [COPY, KETTLE].map((name) =>
    page.getByRole("button", { name: TOGETHER.leaveCard(name) }),
  );
  if (!copy || !kettle) throw new Error("no buttons");
  await copy.dblclick();
  await expect(copy).toHaveAttribute("aria-pressed", "true");
  // One captain straight after the other is meant.
  await kettle.click();
  await expect(kettle).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(450);
  await kettle.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await expect(kettle).toHaveAttribute("aria-pressed", "false");
  await expect(turn(page)).toContainText("Your turn");
});

test("the first round says what ends it, and End turn what comes of it", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}]), "turn");
  const rule = page.getByText(TOGETHER.rule.you);
  await expect(rule).toContainText(TOGETHER.rule.them(APOLOGY));
  const end = page.getByRole("button", { name: /^(End turn|Fire at the ship and end the turn)/ });
  await expect(end).toContainText(/\d moves unused/);
  await expect(end).toContainText(TOGETHER.endTo(COPY));
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Round 2", { timeout: 15_000 });
  await expect(rule).toHaveCount(0);
});

test("each ship has its own target and its own aim", async ({ page }) => {
  const both: Entry = { ship: { kind: "brig", hands: 24, gear: ["muskets", "guns"] } };
  await open(page, crowd([both, both, both], [both], both), "turn");
  const weapon = (name: RegExp) => page.getByRole("button", { name });
  const announcement = page.getByTestId("round-balance");
  await expect(announcement).toHaveText("Round 1. You're losing");
  await weapon(/^The sails/).click();
  await expect(weapon(/^The sails/)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyT");
  await page.keyboard.press("KeyT");
  await expect(aimAt(page, SEQUEL)).toHaveAttribute("aria-pressed", "true");
  // Named for whoever it began with, and not for who is aimed at.
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(TOGETHER.title(APOLOGY));
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
  await expect(weapon(/^The ship/)).toHaveAttribute("aria-pressed", "true");
  await expect(announcement).toHaveText("Round 1. You're losing");
  await expect(aimAt(page, SEQUEL)).toHaveAttribute("aria-pressed", "false");
});

test("nobody is offered an aim or an order that would come to nothing", async ({ page }) => {
  const struck: Entry = { fighter: { out: "struck" } };
  const gone: Entry = { fighter: { out: "fled" } };
  await open(page, crowd([{}, struck, {}], [gone, {}]), "turn");
  await expect(aimAt(page, APOLOGY)).toHaveAttribute("aria-disabled", "false");
  await expect(aimAt(page, HERON)).toHaveAttribute("aria-disabled", "true");
  const leave = (name: string) => page.getByRole("button", { name: TOGETHER.leaveCard(name) });
  await expect(leave(COPY)).toHaveAttribute("aria-disabled", "true");
  await expect(leave(KETTLE)).toHaveAttribute("aria-disabled", "false");

  await reopen(page, crowd([{}, struck], [{}]));
  for (const name of [APOLOGY, HERON])
    await expect(aimAt(page, name)).toHaveAttribute("aria-disabled", "true");
});

/** The player's guns, side on to a ship that won't take another hit. */
function sinking(others: readonly Entry[], more: readonly Entry[] = []): Game {
  const guns: Entry = {
    ship: { kind: "brig", hands: 24, gear: ["guns"] },
    fighter: { at: { q: 0, r: -3 }, facing: 0 },
  };
  const frail: Entry = { ship: { hull: 1 }, fighter: { at: { q: -1, r: -1 } } };
  return sure(
    crowd([frail, ...others], [{ fighter: { at: { q: 6, r: 0 } } }, ...more], guns),
    { do: "fire", at: 1, aim: "hull", by: "guns" },
    (events) => events.some((e) => e.type === "battle" && e.note.what === "sank"),
  );
}

test("some sank and some got away, and it says both", async ({ page }) => {
  await open(page, sinking([{ fighter: { out: "fled" } }]), "turn");
  await page.keyboard.press("Digit2");
  await expect(over(page)).toContainText(TOGETHER.someSank);
  await expect(over(page).getByTestId("salvaged")).toBeVisible();
});

test("what the last one left floating is listed beside the beaten ones", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const struck: Entry = { fighter: { out: "struck" } };
  await open(page, sinking([struck, struck], [{}]), "turn");
  await page.keyboard.press("Digit2");
  await expect(spoils(page).getByTestId("salvaged")).toContainText(/You have fished out .*\d/);
  await seesAll(spoils(page));
  await page.screenshot({ path: "shots/company-spoils-full.png" });
  // With as much said above them as there ever is.
  await page.waitForTimeout(450);
  await spoils(page).getByRole("button", { name: SPOILS_WORDS.choices.loot.name }).click();
  await expect(spoils(page).getByTestId("last")).toBeVisible();
  await seesAll(spoils(page));
});

test("the menu explains the extra keys, in company", async ({ page }) => {
  await open(page, crowd([{}, {}], [{}]), "turn");
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  for (const [key, does] of TOGETHER.keys) {
    await expect(menu).toContainText(does);
    await expect(menu.getByText(key, { exact: true })).toBeVisible();
  }
});

/** Somebody hailing the player, with company on both sides: another pirate, or a patrol of theirs. */
function waylaid(kind: "pirate" | "trader", toll: number | null): Game {
  const game = withMiddle(openSea(crowd([{}], [])));
  game.battle = null;
  game.boats = [];
  const flag = game.powers[0]?.id;
  if (!flag) throw new Error("no powers");
  const isTrader = kind === "trader";
  const whose = isTrader ? { flag } : {};
  const lead = addBoat(game, kind, { kind: "cutter", hands: 8 }, { name: APOLOGY, ...whose });
  const gear: Gear[] = ["muskets"];
  addBoat(game, isTrader ? "patrol" : "pirate", { gear }, { name: HERON, ...whose });
  alongside(game, command(game, {}, { name: "Tamsin Orr", called: COPY }));
  return meet(game, lead, { toll });
}

for (const [kind, toll, answer] of [
  ["trader", null, /^Attack/],
  ["pirate", 12, /^Refuse/],
] as const)
  test(`before it starts, a ${kind} says who would be in it`, async ({ page }) => {
    await open(page, waylaid(kind, toll));
    const dialog = page.getByRole("dialog", { name: APOLOGY });
    const side = (name: string) => dialog.getByRole("region", { name });
    await expect(side("Them")).toContainText(TOGETHER.would.them(HERON));
    await expect(side("You")).toContainText(TOGETHER.would.you("Tamsin Orr"));
    await page.screenshot({ path: `shots/company-meeting-${kind}.png` });
    if (kind === "trader") {
      // The same with the goods out, since they can be attacked from there too.
      await dialog.getByRole("button", { name: /^Trade/ }).click();
      await expect(dialog).toContainText(TOGETHER.would.them(HERON));
      await expect(dialog).toContainText(TOGETHER.would.you("Tamsin Orr"));
    }
    await dialog.getByRole("button", { name: answer }).click();
    await expect(turn(page)).toBeVisible();
    for (const name of [APOLOGY, HERON, "You", COPY]) await expect(card(page, name)).toBeVisible();
  });

test("the card of a boat nearby says who would be with it", async ({ page }) => {
  const game = waylaid("trader", null);
  game.meeting = null;
  await open(page, game);
  const nearby = page.getByRole("region", { name: APOLOGY });
  const line = nearby.getByText(TOGETHER.would.them(HERON));
  await expect(line).toBeVisible();
  await expect(line).toContainText(TOGETHER.would.you("Tamsin Orr"));
  await page.screenshot({ path: "shots/company-card.png" });
});

test("taking an island by force says who would come to it", async ({ page }) => {
  const { game } = gameInPort("Trivet Major");
  Object.assign(game.ship, { gear: ["muskets"], hands: 3 });
  const [port] = game.world.ports.filter((p) => p.island === offersHere(game)[0]?.island);
  const flag = game.powers[0]?.id;
  if (!port || !flag) throw new Error("nowhere to take");
  give(game, flag, port.island);
  addBoat(game, "patrol", { gear: ["muskets"] }, { name: HERON, flag });
  alongside(game, command(game, {}, { name: "Tamsin Orr", called: COPY }));
  await open(page, game);
  await page.keyboard.press("KeyC");
  const force = page.getByTestId("claim-force");
  await expect(force).toContainText(TOGETHER.would.them(HERON));
  await expect(force).toContainText(TOGETHER.would.you("Tamsin Orr"));
  await page.screenshot({ path: "shots/company-claim.png" });
  await force.getByRole("button").click();
  const again = force.getByRole("button", { name: FORCE.sure });
  if (await again.isVisible()) await again.click();
  await expect(turn(page)).toBeVisible();
  for (const name of [HERON, "You", COPY]) await expect(card(page, name)).toBeVisible();
});

test("one against one has none of this", async ({ page }) => {
  const game = crowd([{}], []);
  await open(page, game, "turn");
  await expect(page.locator("[data-company], [data-mark], [data-target], .name")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Orders", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Aim at|Leave)/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await expect(menu).not.toContainText(TOGETHER.keys[0][1]);
});

for (const [name, width, height, size] of [
  ["1280", 1280, 720, 16],
  ["text-200", 1280, 720, 32],
  ["zoom-200", 640, 360, 16],
] as const)
  test(`six ships fit at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const big: Entry = {
      ship: { kind: "brig", hands: 24, hull: 30, gear: ["muskets", "guns", "chaser"] },
    };
    await open(page, crowd([big, big, big], [big, big], big), "turn");
    await page.addStyleTag({ content: `:root { font-size: ${size}px !important }` });
    await page.keyboard.press("Space");
    await expect(turn(page)).toContainText(TOGETHER.yours(COPY));
    await page.screenshot({ path: `shots/company-fit-${name}.png` });
    // Nothing goes over the side, and the page itself doesn't scroll down.
    const spill = await page.evaluate(() => {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
      const aside = document.querySelector("aside") as HTMLElement;
      return {
        wide: scrollWidth - clientWidth,
        tall: scrollHeight - clientHeight,
        aside: aside.scrollWidth - aside.clientWidth,
      };
    });
    expect(spill).toEqual({ wide: 0, tall: 0, aside: 0 });
    const last = page.getByRole("button", {
      name: /^(End turn|Fire at the ship and end the turn)/,
    });
    if (name === "1280") {
      for (const ship of [APOLOGY, HERON, SEQUEL, "You", COPY, KETTLE])
        await expect(card(page, ship)).toBeInViewport({ ratio: 1 });
      await expect(last).toBeInViewport({ ratio: 1 });
    }
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
