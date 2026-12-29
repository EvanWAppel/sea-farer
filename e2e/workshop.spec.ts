import { expect, type Locator, type Page, test } from "@playwright/test";
import { BARS, YARD } from "../src/content/fleet-words";
import { GOOD_IDS, RECIPES } from "../src/content/goods";
import { HULLS } from "../src/content/hulls";
import { QUEUE_BARS, QUEUE_WORDS } from "../src/content/levels";
import { xpFor } from "../src/sim/experience";
import { type Game, newGame } from "../src/sim/game";
import { ticksIn } from "../src/sim/state";
import { layUp } from "../test/helpers/fleet";
import { anchorHome } from "../test/helpers/game";
import { withYard } from "./harbour";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** At anchor at home, at this level of the player's, with plenty of everything in the stores. */
function homeAt(level: number, share = 0): Game {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.xp = xpFor(level) + share * (xpFor(level + 1) - xpFor(level));
  for (const good of GOOD_IDS) game.stores[good] = 90;
  for (const good of GOOD_IDS) game.ship.hold[good] = 0;
  game.ship.hold.provisions = 6;
  return game;
}

/** A queue with something in hand, three things waiting, and a ship laid up beside it. */
function busy(level = 3): Game {
  const game = homeAt(level, 0.4);
  game.jobs = [
    { recipe: "planks", ticks: ticksIn(0.3) },
    { recipe: "muskets", ticks: ticksIn(RECIPES.muskets.days) },
    { hull: "cutter", called: "Plain Kettle", ticks: ticksIn(HULLS.cutter.days) },
    { recipe: "canvas", ticks: ticksIn(RECIPES.canvas.days) },
  ];
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  Object.assign(game.ship.hold, { timber: 5, ore: 2 });
  return game;
}

const home = (page: Page) => page.getByRole("dialog", { name: "Home port" });
const said = (page: Page) => home(page).getByTestId("said");
const queue = (page: Page) => home(page).getByTestId("queue");
const room = (page: Page) => queue(page).getByTestId("room");
const inHand = (page: Page) => queue(page).getByTestId("job");
const waiting = (page: Page) => queue(page).getByTestId("waiting").getByRole("listitem");
const names = (rows: Locator) => rows.locator("strong").allTextContents();
const stores = (page: Page, good: string) => home(page).getByTestId(`stores-${good}`);
const recipes = (page: Page) => home(page).getByRole("tablist", { name: QUEUE_WORDS.recipes });
const kind = (page: Page, name: string) => recipes(page).getByRole("tab", { name, exact: true });
const add = (page: Page, name: string) =>
  home(page).getByRole("button", { name: QUEUE_WORDS.addOne(name), exact: true });
const button = (page: Page, name: string) => queue(page).getByRole("button", { name, exact: true });

async function toWorkshop(page: Page, game: Game): Promise<void> {
  await open(page, game);
  await page.keyboard.press("KeyF");
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
}

/** Tab until something has the focus, as somebody without a mouse would. */
async function tabTo(page: Page, target: Locator, most = 60): Promise<void> {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("the keyboard never gets there");
}

/** Text at twice the size, as the settings would have it. */
const large = (page: Page) =>
  page.addInitScript((text) => localStorage.setItem("sea-farer:settings", text), '{"text":200}');

test("queue two of one thing and one of another, and see how much room that takes", async ({
  page,
}) => {
  await toWorkshop(page, homeAt(2));
  await expect(home(page).getByRole("tab", { name: /^Workshop/ })).toContainText("idle");
  await expect(room(page)).toHaveText("0 of 8 spaces");
  await expect(queue(page)).toContainText(QUEUE_WORDS.empty);
  // The tabs, in order, and the first of them open.
  await expect(recipes(page).getByRole("tab")).toHaveText([
    "Refined goods",
    "Fittings",
    "Weapons",
    "Boats",
    "Home",
  ]);
  await expect(kind(page, "Refined goods")).toHaveAttribute("aria-selected", "true");
  const planks = home(page).getByTestId("recipe-planks");
  await expect(planks).toContainText("0.4 days, 1 space");
  await expect(planks).toContainText("Timber 90/6");

  await add(page, "Saw planks").click();
  await expect(said(page)).toHaveText("Saw planks is on the queue. 1 of 8 spaces.");
  await add(page, "Saw planks").click();
  await kind(page, "Weapons").click();
  await expect(home(page).getByTestId("recipe-muskets")).toContainText("2 spaces");
  await add(page, "Muskets").click();
  await expect(said(page)).toHaveText("Muskets is on the queue. 4 of 8 spaces.");
  await expect(room(page)).toHaveText("4 of 8 spaces");
  // One is in hand, with how long it will be, and the others wait in the order they were asked for.
  await expect(inHand(page)).toHaveCount(1);
  await expect(inHand(page)).toContainText("Saw planks");
  await expect(inHand(page)).toContainText("Ready in 0.4 days.");
  expect(await names(waiting(page))).toEqual(["Saw planks", "Muskets"]);
  await expect(waiting(page).nth(1)).toContainText("2 spaces");
  await expect(queue(page)).toContainText(QUEUE_WORDS.rules);
  await expect(home(page).getByRole("tab", { name: /^Workshop/ })).toContainText(
    "ready in 0.4 days",
  );
  // The goods went as each was asked for: 90 timber less twice 6.
  await expect(stores(page, "timber")).toHaveText("78");
});

test("move what waits up and down, with the mouse and with the keyboard", async ({ page }) => {
  await toWorkshop(page, busy());
  const order = () => names(waiting(page));
  expect(await order()).toEqual(["Muskets", "Cutter “Plain Kettle”", "Weave canvas"]);
  // The ends of the line stay where they are.
  await expect(button(page, "Move Muskets up")).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, "Move Weave canvas down")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Move Muskets up").click({ force: true });
  expect(await order()).toEqual(["Muskets", "Cutter “Plain Kettle”", "Weave canvas"]);

  // By mouse.
  await button(page, "Move Weave canvas up").click();
  expect(await order()).toEqual(["Muskets", "Weave canvas", "Cutter “Plain Kettle”"]);
  await expect(said(page)).toHaveText("Weave canvas is number 2 of 3 waiting.");
  await expect(button(page, "Move Weave canvas up")).toBeFocused();
  await button(page, "Move Muskets down").click();
  expect(await order()).toEqual(["Weave canvas", "Muskets", "Cutter “Plain Kettle”"]);
  await expect(button(page, "Move Muskets down")).toBeFocused();

  // By keyboard: the focus goes with whatever is moved, so the same key moves it again.
  await tabTo(page, button(page, "Move Cutter “Plain Kettle” up"));
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Weave canvas", "Cutter “Plain Kettle”", "Muskets"]);
  await expect(button(page, "Move Cutter “Plain Kettle” up")).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Cutter “Plain Kettle”", "Weave canvas", "Muskets"]);
  await expect(said(page)).toHaveText("Cutter “Plain Kettle” is number 1 of 3 waiting.");
  // At the top it is still where the keyboard is, and does nothing more.
  await expect(button(page, "Move Cutter “Plain Kettle” up")).toBeFocused();
  await expect(button(page, "Move Cutter “Plain Kettle” up")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Cutter “Plain Kettle”", "Weave canvas", "Muskets"]);
  await page.keyboard.press("Tab");
  await expect(button(page, "Move Cutter “Plain Kettle” down")).toBeFocused();
  await page.keyboard.press("Space");
  expect(await order()).toEqual(["Weave canvas", "Cutter “Plain Kettle”", "Muskets"]);
  await expect(button(page, "Move Cutter “Plain Kettle” down")).toBeFocused();
  // What is in hand has no place to be moved to.
  await expect(inHand(page).getByRole("button")).toHaveText(["Abandon"]);
});

test("take one off, and find what it cost back in the stores", async ({ page }) => {
  await toWorkshop(page, homeAt(2));
  await add(page, "Saw planks").click();
  await add(page, "Saw planks").click();
  await kind(page, "Weapons").click();
  await add(page, "Muskets").click();
  const { needs } = RECIPES.muskets;
  await expect(stores(page, "timber")).toHaveText("78");
  await expect(stores(page, "metal")).toHaveText(String(90 - needs.metal));

  await tabTo(page, button(page, "Take Saw planks off"));
  await page.keyboard.press("Enter");
  expect(await names(waiting(page))).toEqual(["Muskets"]);
  await expect(said(page)).toHaveText(
    "Saw planks is off the queue, and what it cost is back. 3 of 8 spaces.",
  );
  await expect(stores(page, "timber")).toHaveText("84");
  // The keyboard is on the next one, and takes that off as well.
  await expect(button(page, "Take Muskets off")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(queue(page).getByTestId("waiting")).toHaveCount(0);
  await expect(stores(page, "timber")).toHaveText("84");
  await expect(stores(page, "metal")).toHaveText("90");
  await expect(room(page)).toHaveText("1 of 8 spaces");
  // With nothing left to be on, it is on the queue's own heading, and Tab goes on from there.
  await expect(queue(page).getByRole("heading", { name: /^The queue/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Abandon Saw planks")).toBeFocused();
});

test("give up what is in hand, which is asked twice, and get nothing back", async ({ page }) => {
  await toWorkshop(page, homeAt(2));
  await add(page, "Saw planks").click();
  await add(page, "Weave canvas").click();
  await expect(stores(page, "timber")).toHaveText("84");
  // What is in hand can't be taken off for what it cost.
  await expect(inHand(page).getByRole("button")).toHaveText(["Abandon"]);

  await button(page, "Abandon Saw planks").click();
  await expect(inHand(page)).toContainText(QUEUE_WORDS.abandon.ask);
  // The safe answer has the keyboard, and takes it back.
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(inHand(page)).toContainText("Saw planks");
  await expect(inHand(page)).not.toContainText(QUEUE_WORDS.abandon.ask);

  await button(page, "Abandon Saw planks").click();
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Abandon Saw planks")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(said(page)).toHaveText(
    "Saw planks is abandoned, and nothing came back. 1 of 8 spaces.",
  );
  // The next is in hand, and the keyboard is on it.
  await expect(inHand(page)).toHaveCount(1);
  await expect(inHand(page)).toContainText("Weave canvas");
  await expect(queue(page).getByTestId("waiting")).toHaveCount(0);
  await expect(button(page, "Abandon Weave canvas")).toBeFocused();
  await expect(stores(page, "timber")).toHaveText("84");
  await expect(stores(page, "planks")).toHaveText("90");
});

test("the next level's recipes are listed, locked, and nothing beyond them", async ({ page }) => {
  await toWorkshop(page, homeAt(2));
  await kind(page, "Weapons").click();
  const lines = home(page).getByTestId("shelf").getByRole("listitem");
  // What can be made comes first, and what the next level brings after it.
  const all = await lines.locator("strong").allTextContents();
  expect(all.indexOf("Muskets")).toBeLessThan(all.indexOf(RECIPES.chaser.name));
  const chaser = home(page).getByTestId("recipe-chaser");
  await expect(chaser.getByTestId("locked")).toHaveText("Needs level 3");
  await expect(chaser.getByRole("button")).toHaveCount(0);
  await expect(chaser).toContainText("Needs");
  await expect(home(page).getByTestId("recipe-muskets").getByTestId("locked")).toHaveCount(0);
  // Level 4 is two away.
  await kind(page, "Fittings").click();
  await expect(home(page).getByTestId("recipe-hold")).toBeVisible();
  await expect(home(page).getByTestId("recipe-storm").getByTestId("locked")).toBeVisible();
  await expect(home(page).getByTestId("recipe-copper")).toHaveCount(0);
  await kind(page, "Boats").click();
  await expect(home(page).getByTestId("hull-sloop").getByTestId("locked")).toHaveText(
    "Needs level 3",
  );
  await expect(home(page).getByTestId("hull-brig")).toHaveCount(0);
});

test("a full queue says so, and takes nothing more", async ({ page }) => {
  const game = homeAt(1);
  game.jobs = Array.from({ length: 5 }, () => ({ recipe: "planks", ticks: ticksIn(0.4) }));
  await toWorkshop(page, game);
  await expect(room(page)).toHaveText("5 of 6 spaces");
  // Something that takes two spaces doesn't fit, and something that takes one does.
  await kind(page, "Weapons").click();
  const muskets = home(page).getByTestId("recipe-muskets");
  await expect(muskets.getByTestId("bar")).toHaveText(QUEUE_BARS["queue-full"]);
  await expect(add(page, "Muskets")).toHaveAttribute("aria-disabled", "true");
  await expect(add(page, "Muskets")).toHaveAccessibleDescription(QUEUE_BARS["queue-full"]);
  await kind(page, "Refined goods").click();
  await expect(home(page).getByTestId("recipe-planks").getByTestId("bar")).toHaveCount(0);
  await add(page, "Saw planks").click();
  await expect(room(page)).toHaveText("6 of 6 spaces");
  await expect(home(page).getByTestId("recipe-planks").getByTestId("bar")).toHaveText(
    QUEUE_BARS["queue-full"],
  );
  // Pressed anyway, with the mouse or without, it does nothing.
  await add(page, "Saw planks").click({ force: true });
  await add(page, "Saw planks").focus();
  await page.keyboard.press("Enter");
  await expect(room(page)).toHaveText("6 of 6 spaces");
  await expect(waiting(page)).toHaveCount(5);
  await expect(stores(page, "timber")).toHaveText("84");
  // What there isn't the goods for says that instead, once there is room.
  await button(page, "Take Saw planks off").first().click();
  await expect(home(page).getByTestId("recipe-planks").getByTestId("bar")).toHaveCount(0);
  await expect(add(page, "Saw planks")).toHaveAttribute("aria-disabled", "false");
});

test("what there aren't the goods for says so, and shows what is short", async ({ page }) => {
  const game = homeAt(2);
  for (const good of GOOD_IDS) game.stores[good] = 2;
  await toWorkshop(page, game);
  const planks = home(page).getByTestId("recipe-planks");
  await expect(planks.getByTestId("bar")).toHaveText(BARS.craft.short);
  await expect(planks.locator(".alarm")).toHaveText("Timber 2/6");
  await kind(page, "Boats").click();
  await expect(home(page).getByTestId("hull-cutter").getByTestId("bar")).toHaveText(
    BARS["build-ship"].short,
  );
});

test("queue a hull from the boats' tab, and find the ship laid up when it is launched", async ({
  page,
}) => {
  await toWorkshop(page, homeAt(2));
  await kind(page, "Boats").click();
  const cutter = home(page).getByTestId("hull-cutter");
  await expect(cutter).toContainText("The smallest that takes deck guns or plate.");
  await expect(cutter).toContainText(`${HULLS.cutter.days} days, ${HULLS.cutter.spaces} spaces`);
  // Its figures are there for the asking, next to the ship you have.
  await cutter.getByText(YARD.figures).click();
  await expect(cutter.getByRole("row", { name: /^Carries/ })).toContainText("better");
  await expect(cutter).toContainText(YARD.asBuilt);
  await tabTo(page, add(page, "Cutter"));
  await page.keyboard.press("Enter");
  await expect(inHand(page)).toContainText(/Cutter “.+”/);
  await expect(inHand(page)).toContainText("Ready in 2.0 days.");
  await expect(room(page)).toHaveText("3 of 8 spaces");
  await expect(said(page)).toHaveText(/^Cutter “.+” is on the queue\. 3 of 8 spaces\.$/);
  // The button is still there, and the keyboard is still on it.
  await expect(add(page, "Cutter")).toBeFocused();
  const called = /“(.+)”/.exec((await inHand(page).textContent()) ?? "")?.[1] ?? "";
  expect(called).not.toBe("");
  // It isn't a ship until the work is done.
  await home(page).getByRole("tab", { name: /^Ship/ }).click();
  await expect(home(page).getByTestId("laid-up")).toHaveCount(0);

  await page.keyboard.press("KeyF");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await page.evaluate(() => {
    const key = "sea-farer:save";
    const save = JSON.parse(localStorage.getItem(key) ?? "");
    for (const job of save.game.jobs) job.ticks = 20;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".notices")).toContainText(
    `The ${called} is finished, and waits for you at home`,
  );
  await page.keyboard.press("KeyF");
  const ship = home(page).getByRole("tab", { name: /^Ship/ });
  await expect(ship).toContainText("a ship waits");
  await ship.click();
  const laid = home(page).getByTestId("laid-up");
  await expect(laid.getByTestId("berthed")).toHaveCount(1);
  await expect(laid.getByTestId("picked")).toContainText(called);
  await expect(laid.getByTestId("picked")).toContainText("Ready to sail");
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
  await expect(room(page)).toHaveText("0 of 8 spaces");
});

test("queue home's next level from home's tab", async ({ page }) => {
  await toWorkshop(page, homeAt(2));
  await kind(page, "Home").click();
  await expect(home(page).getByTestId("level")).toHaveText("Landing");
  await expect(home(page).getByTestId("shelf")).toContainText("Level 1 of 5");
  const jetty = home(page).getByTestId("improve");
  await expect(jetty).toContainText("Jetty");
  await expect(jetty).toContainText("1.5 days, 3 spaces");
  await expect(jetty).toContainText("It brings richer sites at home (50% more).");
  await expect(jetty).toContainText("Planks 90/12");
  await add(page, "Jetty").click();
  await expect(inHand(page)).toContainText("Home: Jetty");
  await expect(inHand(page)).toContainText("Ready in 1.5 days.");
  await expect(said(page)).toHaveText("Home: Jetty is on the queue. 3 of 8 spaces.");
  await expect(stores(page, "planks")).toHaveText("78");
  // One step at a time: it says so, and the button is out of use.
  await expect(add(page, "Jetty")).toHaveAttribute("aria-disabled", "true");
  await expect(jetty.getByTestId("bar")).toContainText("They're building at home already.");
  await expect(
    home(page).getByRole("img", { name: "Home, a landing, with a jetty going up" }),
  ).toBeVisible();
});

test("ships laid up are on the ship's page, to change to or to sell", async ({ page }) => {
  const game = homeAt(3);
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  layUp(game, "cutter", {}, { called: "Prudent Offer" });
  await open(page, game);
  await page.keyboard.press("KeyF");
  await expect(home(page).getByRole("tab", { name: /^Ship/ })).toContainText("2 ships wait");
  const laid = home(page).getByRole("region", { name: YARD.laidUp });
  await expect(laid.getByRole("listbox", { name: YARD.title }).getByRole("option")).toHaveCount(2);
  const picked = laid.getByTestId("picked");
  await expect(picked).toContainText("Late Ledger");
  await expect(picked.getByRole("row", { name: /^Speed/ })).toContainText("better");
  await laid.getByTestId("berthed").filter({ hasText: "Prudent Offer" }).click();
  await picked.getByRole("button", { name: /^Sell it/ }).click();
  await picked.getByRole("button", { name: /^Sell it for/ }).click();
  await expect(laid.getByTestId("berthed")).toHaveCount(1);
  await picked.getByRole("button", { name: /^Change to it/ }).click();
  await expect(laid.getByTestId("berthed").locator("strong")).toHaveText(game.called);
  await expect(home(page)).toContainText("Late Ledger, sloop.");
});

test("the stores are at the top of the workshop, and move goods across", async ({ page }) => {
  const game = homeAt(2);
  Object.assign(game.ship.hold, { timber: 5, ore: 2 });
  await toWorkshop(page, game);
  const goods = home(page).getByRole("region", { name: "Goods" });
  // In a box of their own, which scrolls, over what can be made.
  const box = home(page).locator(".workshop > .stores");
  const [top, below] = [await box.boundingBox(), await recipes(page).boundingBox()];
  expect((top?.y ?? 0) + (top?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
  await expect(box).toHaveCSS("overflow-y", "auto");
  await goods.getByRole("button", { name: "Ashore: 1 Timber" }).click();
  await expect(stores(page, "timber")).toHaveText("91");
  await goods.getByRole("button", { name: "Aboard: 1 Planks" }).click();
  await expect(stores(page, "planks")).toHaveText("89");
  await goods.getByRole("button", { name: "Everything ashore" }).click();
  await expect(stores(page, "timber")).toHaveText("95");
  await expect(stores(page, "ore")).toHaveText("92");
  await expect(stores(page, "planks")).toHaveText("90");
  // What is put ashore is there to be made into something at once.
  await expect(home(page).getByTestId("recipe-planks")).toContainText("Timber 95/6");
  // There is no page of their own for them any more, nor for the yard or home's levels.
  await expect(home(page).locator(":scope > [role=tablist]").getByRole("tab")).toHaveText([
    /^Ship/,
    /^Crew/,
    /^Workshop/,
  ]);
});

test("an island with a yard and a workshop has the same page, with no tab for home", async ({
  page,
}) => {
  const { game, name } = withYard();
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  await ashore.getByRole("tab", { name: /^Workshop/ }).click();
  const tabs = ashore.getByRole("tablist", { name: QUEUE_WORDS.recipes });
  await expect(tabs.getByRole("tab")).toHaveText(["Refined goods", "Fittings", "Weapons", "Boats"]);
  await expect(ashore.getByTestId("stores-timber")).toHaveText("80");
  await tabs.getByRole("tab", { name: "Boats" }).click();
  await ashore.getByRole("button", { name: QUEUE_WORDS.addOne("Frigate") }).click();
  await expect(ashore.getByTestId("job")).toContainText(/Frigate “.+”/);
  // The stores are on that page, and not on the island's as well.
  await ashore.getByRole("tab", { name: /^The island/ }).click();
  await expect(ashore.getByTestId("stores-timber")).toHaveCount(0);
});

/** Whatever is cut off from side to side in the dialog, or lies over the column beside it. */
function sticksOut(): string[] {
  const dialog = document.querySelector("dialog[open]") as Element;
  const { top, bottom, left, right } = dialog.getBoundingClientRect();
  const fits = top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
  const wide = [...dialog.querySelectorAll("*"), dialog]
    .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
    .filter((el) => getComputedStyle(el).overflowX !== "visible" || el === dialog)
    // Words for a screen reader alone are a pixel wide on purpose.
    .filter((el) => !el.classList.contains("unseen"))
    .map((el) => `too wide: ${el.outerHTML.slice(0, 80)}`);
  // Nothing in a column reaches past the column.
  const over = [...dialog.querySelectorAll(".bench > *")].flatMap((column) => {
    const box = column.getBoundingClientRect();
    return [...column.querySelectorAll("*")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1);
      })
      .map((el) => `out of its column: ${el.outerHTML.slice(0, 80)}`);
  });
  return [...(fits ? [] : ["the dialog is too big for the screen"]), ...wide, ...over];
}

/** A picture of the whole page can take a while on a busy machine. */
const SLOW = 20_000;
const STILL = { animations: "disabled", timeout: SLOW } as const;

for (const [name, width, height, text] of [
  ["1280x800", 1280, 800, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 800, 200],
] as const)
  test(`the workshop fits, with nothing cut off: ${name}`, async ({ page }) => {
    test.setTimeout(40_000);
    await page.setViewportSize({ width, height });
    if (text === 200) await large(page);
    await toWorkshop(page, busy());
    const columns = async () => {
      const [left, right] = [await recipes(page).boundingBox(), await queue(page).boundingBox()];
      if (!left || !right) throw new Error("a column is missing");
      return { left, right };
    };
    const { left, right } = await columns();
    if (text === 100) {
      // Side by side, and level with each other.
      expect(left.x + left.width).toBeLessThanOrEqual(right.x);
      expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(2);
    } else {
      // One above the other, recipes first, where two columns would be too narrow to read.
      expect(left.y + left.height).toBeLessThanOrEqual(right.y);
    }
    // The stores don't push what can be made off the first screen.
    if (name === "1280x800") {
      await expect(recipes(page)).toBeInViewport({ ratio: 1 });
      await expect(home(page).getByTestId("recipe-planks")).toBeInViewport({ ratio: 1 });
      await expect(inHand(page)).toBeInViewport({ ratio: 1 });
    }
    for (const tab of await recipes(page).getByRole("tab").all()) {
      await tab.click();
      expect(await page.evaluate(sticksOut), await tab.innerText()).toEqual([]);
      await page.screenshot({
        path: `shots/workshop-${(await tab.innerText()).toLowerCase().replace(/\W+/g, "-")}-${name}.png`,
        animations: "disabled",
        timeout: SLOW,
      });
    }
    // Every button of the queue can be brought into view, and none is under another.
    for (const press of await queue(page).getByRole("button").all()) {
      await press.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(press).toBeInViewport({ ratio: 1 });
    }
    await page.screenshot({ path: `shots/workshop-queue-${name}.png`, ...STILL });
    await home(page).getByRole("tab", { name: /^Ship/ }).click();
    expect(await page.evaluate(sticksOut)).toEqual([]);
    await home(page).getByTestId("laid-up").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shots/workshop-ship-${name}.png`, ...STILL });
  });

test("the recipes' tabs go by the arrow keys, and are one stop for the keyboard", async ({
  page,
}) => {
  await toWorkshop(page, homeAt(2));
  await tabTo(page, kind(page, "Refined goods"));
  await page.keyboard.press("ArrowRight");
  await expect(kind(page, "Fittings")).toBeFocused();
  await expect(kind(page, "Fittings")).toHaveAttribute("aria-selected", "true");
  await expect(home(page).getByRole("tabpanel", { name: "Fittings" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(kind(page, "Home")).toBeFocused();
  // They don't go round.
  await page.keyboard.press("ArrowRight");
  await expect(kind(page, "Home")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(kind(page, "Boats")).toBeFocused();
  // Tab leaves them for what is under them.
  await page.keyboard.press("Tab");
  await expect(home(page).getByRole("tabpanel", { name: "Boats" }).locator(":focus")).toHaveCount(
    1,
  );
  await tabTo(page, add(page, "Skiff"), 3);
});
