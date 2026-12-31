import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  CAPTAIN_NEWS,
  CAPTAIN_WORDS,
  COMMAND,
  OFFER,
  ORDERING,
} from "../src/content/captain-words";
import type { Game } from "../src/sim/game";
import { type Captain, type Order, ticksIn } from "../src/sim/state";
import { atWar, neighbours } from "../test/helpers/dealings";
import { layUp } from "../test/helpers/fleet";
import { anchorHome } from "../test/helpers/game";
import { gameInPort } from "../test/helpers/ports";
import { commission } from "../test/helpers/routes";
import { open } from "./open";

/** Second presses that were meant for something that isn't there any more, and where the keyboard ends up. */

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

const SETTLED = 450;
const ESCORT: Order = { kind: "escort" };
const screen = (page: Page) => page.getByRole("dialog", { name: CAPTAIN_WORDS.title });
const button = (page: Page, name: RegExp | string) => screen(page).getByRole("button", { name });
const order = (page: Page) => screen(page).getByTestId("fact-orders");

/** At home, at war, with these captains there. */
function with_(names: readonly string[], some: Partial<Captain> = {}): Game {
  const game = neighbours(4);
  anchorHome(game);
  Object.assign(game.stores, { provisions: 80 });
  game.ship.hold.provisions = 30;
  atWar(game, "salvage");
  const { ship: _, ...rest } = some;
  const armed = { kind: "sloop" as const, hands: 9, gear: ["muskets" as const] };
  for (const name of names)
    commission(game, game.home, { name, order: ESCORT, ...structuredClone(rest) }, armed);
  return game;
}

/** The mouse pressed twice in one place, whatever is there the second time. */
async function clickTwice(page: Page, what: Locator) {
  await what.scrollIntoViewIfNeeded();
  const box = await what.boundingBox();
  if (!box) throw new Error("it isn't there");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(60);
  await page.mouse.click(x, y);
}
async function enterTwice(page: Page, what: Locator) {
  await what.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(60);
  await page.keyboard.press("Enter");
}

const KINDS = [
  [/^Supply run/, CAPTAIN_WORDS.orders.supply],
  [/^Patrol/, CAPTAIN_WORDS.orders.patrol],
  [/^Raiding/, CAPTAIN_WORDS.orders.raid],
] as const;

for (const [how, press] of [
  ["double clicks", clickTwice],
  ["double Enters", enterTwice],
] as const)
  test(`${how} give no orders that nobody chose`, async ({ page }) => {
    await open(page, with_(["Ada Quill"]));
    await page.keyboard.press("KeyK");
    const heading = screen(page).locator(".ordering h3");
    for (const [name, title] of KINDS) {
      await press(page, button(page, name));
      await page.waitForTimeout(100);
      await expect(heading).toHaveText(title);
      await expect(order(page)).toHaveText("Escort, with you");
      await page.waitForTimeout(SETTLED);
      await press(page, button(page, ORDERING.never));
      await page.waitForTimeout(100);
      await expect(heading).toHaveText(ORDERING.title);
      await expect(order(page)).toHaveText("Escort, with you");
      await page.waitForTimeout(SETTLED);
    }
    for (const [name, go] of [
      [/^Patrol/, /^Patrol /],
      [/^Raiding/, /^Raid the/],
      [/^Supply run/, /^Carry from/],
    ] as const) {
      await button(page, name).click();
      await page.waitForTimeout(SETTLED);
      await press(page, button(page, go).first());
      await page.waitForTimeout(100);
      await expect(heading).toHaveText(ORDERING.title);
      await expect(order(page)).toHaveText(new RegExp(name.source));
      await page.waitForTimeout(SETTLED);
    }
  });

test("a key held down presses only the first button", async ({ page }) => {
  await open(page, with_(["Ada Quill"]));
  await page.keyboard.press("KeyK");
  await button(page, /^Raiding/).focus();
  await page.keyboard.down("Enter");
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(60);
    await page.keyboard.down("Enter");
  }
  await page.keyboard.up("Enter");
  await expect(screen(page).locator(".ordering h3")).toHaveText(CAPTAIN_WORDS.orders.raid);
  await expect(order(page)).toHaveText("Escort, with you");
});

test("paying them off one by one, by mouse, asks about each", async ({ page }) => {
  await open(page, with_(["Ada Quill", "Bo Marl", "Cass Wren"]));
  await page.keyboard.press("KeyK");
  const sure = button(page, COMMAND.payOffSure);
  await clickTwice(page, button(page, /^Pay them off/));
  await page.waitForTimeout(100);
  await expect(screen(page).getByRole("option")).toHaveCount(3);
  await expect(sure).toBeVisible();
  await page.waitForTimeout(SETTLED);
  await clickTwice(page, sure);
  await page.waitForTimeout(100);
  await expect(screen(page).getByRole("option")).toHaveCount(2);
  await expect(sure).toBeHidden();
});

test("paying them off by keyboard keeps its place, and the last leaves it on the way out", async ({
  page,
}) => {
  await open(page, with_(["Ada Quill", "Bo Marl"]));
  await page.keyboard.press("KeyK");
  const payOff = async () => {
    // The answer that is safe has the keyboard, and doesn't take the question away again.
    await enterTwice(page, button(page, /^Pay them off/));
    await page.waitForTimeout(100);
    await expect(button(page, COMMAND.payOffKeep)).toBeFocused();
    await page.waitForTimeout(SETTLED);
    await enterTwice(page, button(page, COMMAND.payOffSure));
    await page.waitForTimeout(100);
  };
  await payOff();
  await expect(screen(page).getByTestId("captain")).toBeFocused();
  await expect(screen(page).getByRole("region", { name: "Bo Marl" })).toBeVisible();
  await page.waitForTimeout(SETTLED);
  await payOff();
  await expect(screen(page)).toContainText(CAPTAIN_WORDS.none);
  await expect(button(page, /^Back to sea/)).toBeFocused();
  await page.waitForTimeout(SETTLED);
  await page.keyboard.press("Enter");
  await expect(screen(page)).toBeHidden();
});

test("asking about a smaller ship isn't answered by the press that asked", async ({ page }) => {
  const game = with_(["Ada Quill"]);
  layUp(game, "skiff", { hands: 2 }, { called: "Minor Point" });
  await open(page, game);
  await page.keyboard.press("KeyK");
  await enterTwice(page, button(page, /Minor Point/));
  await page.waitForTimeout(100);
  await expect(button(page, COMMAND.smallerKeep)).toBeFocused();
});

const offered = (game: Game, i: number, days: number) => {
  const captain = game.captains[i] as Captain;
  captain.offer = { by: "bureau", coin: 60, until: game.tick + Math.round(ticksIn(days)) };
};

for (const by of ["key", "click"] as const)
  test(`one offer matched by ${by} doesn't match the next`, async ({ page }) => {
    const game = with_(["Ada Quill", "Bo Marl"], { loyalty: 5 });
    offered(game, 0, 1);
    offered(game, 1, 1);
    await open(page, game);
    const card = page.getByTestId("offer");
    await expect(card).toContainText("would like Ada Quill");
    if (by === "click") await clickTwice(page, card.getByRole("button", { name: OFFER.match }));
    else for (let i = 0; i < 2; i++) await page.keyboard.press("KeyY");
    await page.waitForTimeout(150);
    await expect(card).toContainText("would like Bo Marl");
  });

test("the second half of a double click doesn't match the next offer, wherever its button is", async ({
  page,
}) => {
  const game = with_(["Ada Quill", "Bo Marl"], { loyalty: 5 });
  offered(game, 0, 1);
  offered(game, 1, 1);
  await open(page, game);
  const card = page.getByTestId("offer");
  await expect(card).toContainText("would like Ada Quill");
  // A mouse's click, on whatever button is there as soon as the first has done its work.
  await card.getByRole("button", { name: OFFER.match }).evaluate((first, label) => {
    const press = (b: Element) =>
      b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    press(first);
    return new Promise<void>((done) => {
      const look = () => {
        const up = document.querySelector("[data-testid=offer]");
        if (!up?.textContent?.includes("Bo Marl")) return requestAnimationFrame(look);
        for (const b of up.querySelectorAll("button")) if (b.textContent?.includes(label)) press(b);
        done();
      };
      look();
    });
  }, OFFER.match);
  await page.waitForTimeout(150);
  await expect(card).toContainText("would like Bo Marl");
});

test("an offer matched on the screen isn't followed by what moves up", async ({ page }) => {
  const game = with_(["Ada Quill"], { loyalty: 5 });
  offered(game, 0, 1);
  await open(page, game);
  await page.keyboard.press("KeyK");
  await button(page, OFFER.match).press("Enter");
  await expect(screen(page).getByTestId("offer")).toBeHidden();
  await expect(screen(page).getByTestId("captain")).toBeFocused();
  // Nothing in there counts yet, wherever it has got to.
  await page.evaluate(() => {
    const all = document.querySelectorAll<HTMLElement>(".ordering button");
    for (const b of all) if (b.textContent?.startsWith("Raiding")) b.click();
  });
  await expect(screen(page).locator(".ordering h3")).toHaveText(ORDERING.title);
});

for (const by of ["key", "click"] as const)
  test(`a ${by} doesn't answer a card that has just taken another's place`, async ({ page }) => {
    // The first offer has to run out, and a busy computer plays slowly.
    test.slow();
    const game = with_(["Ada Quill", "Bo Marl"], { loyalty: 5 });
    offered(game, 0, 0.01);
    offered(game, 1, 1);
    await open(page, game);
    const card = page.getByTestId("offer");
    await expect(card).toContainText("would like Ada Quill");
    // Pressed the moment the page shows the next one.
    await page.evaluate(
      (how) =>
        new Promise<void>((done) => {
          const look = () => {
            const up = document.querySelector("[data-testid=offer]");
            if (!up?.textContent?.includes("would like Bo Marl"))
              return requestAnimationFrame(look);
            if (how === "key") window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyY" }));
            else up.querySelector("button")?.click();
            return done();
          };
          look();
        }),
      by,
    );
    await page.waitForTimeout(SETTLED);
    await expect(card).toContainText("would like Bo Marl");
    await page.keyboard.press("KeyY");
    await expect(card).toBeHidden();
  });

test("the screen opens on whoever has had an offer", async ({ page }) => {
  const game = with_(["Ada Quill", "Bo Marl", "Cass Wren"], { owed: 9 });
  const [, bo, cass] = game.captains as [Captain, Captain, Captain];
  bo.order = null;
  offered(game, 2, 1);
  await open(page, game);
  await page.getByRole("button", { name: OFFER.later }).click();
  await page.waitForTimeout(SETTLED);
  await page.keyboard.press("KeyK");
  await expect(screen(page).getByRole("option", { selected: true })).toContainText(cass.name);
  await page.waitForTimeout(SETTLED);
  await button(page, OFFER.match).click();
  await page.keyboard.press("KeyK");
  await expect(page.getByRole("button", { name: CAPTAIN_WORDS.openIdle(1) })).toBeVisible();
  await page.keyboard.press("KeyK");
  await screen(page).getByRole("option", { name: bo.name }).click();
  await button(page, /^Escort/).click();
  await page.keyboard.press("KeyK");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: CAPTAIN_WORDS.open, exact: true })).toBeVisible();
});

test("late pay is said once, and is red on the screen", async ({ page }) => {
  const game = with_(["Ada Quill"], { owed: 9 });
  game.coin = 0;
  await open(page, game);
  await expect(page.locator(".notices")).toContainText(CAPTAIN_NEWS.unpaid);
  await page.keyboard.press("KeyK");
  const pay = screen(page).getByTestId("pay");
  await expect(pay.locator(".alarm")).toContainText("Owed 9 coin");
  await expect(screen(page).getByTestId("captain")).toContainText("if there is no pay");
  await page.screenshot({ path: "shots/captains-unpaid.png", animations: "disabled" });
});

test("there is no raid on somebody with nothing to go for", async ({ page }) => {
  const game = with_(["Ada Quill"]);
  for (const power of game.powers) if (power.id === "salvage") power.coin = 0;
  await open(page, game);
  await page.keyboard.press("KeyK");
  await button(page, /^Raiding/).click();
  await page.waitForTimeout(SETTLED);
  const raid = button(page, /^Raid the/);
  await expect(raid).toHaveAttribute("aria-disabled", "true");
  await expect(raid).toContainText(ORDERING.raid.nothing);
  await raid.press("Enter");
  await expect(order(page)).toHaveText("Escort, with you");
});

test("the reader's own colours show what they are doing now", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, with_(["Ada Quill"]));
  await page.keyboard.press("KeyK");
  // The browser paints over any other colour, and still says that it is there.
  const isMarked = (name: RegExp) =>
    button(page, name).evaluate((b) => {
      const mine = document.createElement("i");
      mine.style.cssText = "forced-color-adjust: none; background: Highlight";
      b.after(mine);
      const [wants, has] = [getComputedStyle(mine), getComputedStyle(b)];
      const same =
        has.backgroundColor === wants.backgroundColor &&
        has.getPropertyValue("forced-color-adjust") === "none";
      mine.remove();
      return same;
    });
  await expect(button(page, /^Escort/)).toHaveAttribute("aria-pressed", "true");
  expect(await isMarked(/^Escort/)).toBe(true);
  expect(await isMarked(/^Patrol/)).toBe(false);
  await page.screenshot({ path: "shots/captains-forced.png", animations: "disabled" });
});

test("whoever is hired in the harbour is told what for from there", async ({ page }) => {
  const { game, port } = gameInPort();
  port.bridge = { captain: { name: "Dov Pike", habit: "grand" }, until: ticksIn(9) };
  game.coin = 600;
  layUp(game, "brig", { hands: 2 }, { called: "Late Ledger" });
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: /Crew/ }).click();
  const give = page.getByRole("button", { name: /Late Ledger/ });
  await expect(give).toContainText("hands it is short of");
  await page.screenshot({ path: "shots/captains-short.png", animations: "disabled" });
  await give.click();
  await page.keyboard.press("KeyK");
  await expect(screen(page)).toContainText("Dov Pike");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("KeyK");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
