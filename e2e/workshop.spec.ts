import { expect, type Locator, type Page, test } from "@playwright/test";
import { ASHORE } from "../src/content/empire-words";
import { BARS, YARD } from "../src/content/fleet-words";
import { GOOD_IDS, GOODS, RECIPES } from "../src/content/goods";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import { HULLS } from "../src/content/hulls";
import { QUEUE, QUEUE_BARS, QUEUE_WORDS } from "../src/content/levels";
import { PORT } from "../src/content/text";
import { xpFor } from "../src/sim/experience";
import { type Game, newGame } from "../src/sim/game";
import { roomAt } from "../src/sim/holdings";
import { ticksIn } from "../src/sim/state";
import { layUp } from "../test/helpers/fleet";
import { anchorHome } from "../test/helpers/game";
import { setHome } from "../test/helpers/harbour";
import { emptyIslands, gameAtHolding, hold } from "../test/helpers/holdings";
import { seasoned } from "../test/helpers/queue";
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
  game.industry.push({ island: game.home, warehouses: 1, collectors: [] });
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
const storesBox = (page: Page) => home(page).locator(".workshop > .stores");
const recipes = (page: Page) => home(page).getByRole("tablist", { name: QUEUE_WORDS.recipes });
const kind = (page: Page, name: string) => recipes(page).getByRole("tab", { name, exact: true });
const add = (page: Page, name: string) =>
  home(page).getByRole("button", { name: QUEUE_WORDS.addOne(name), exact: true });
const button = (page: Page, name: string) => queue(page).getByRole("button", { name, exact: true });
/** A button of a row of the queue, whatever its place there, which is part of its name. */
const rowButton = (page: Page, does: "Move" | "Take" | "Abandon", rest: string) =>
  queue(page).getByRole("button", { name: new RegExp(`^${does} item \\d+, ${rest}$`) });
const moveUp = (page: Page, name: string) => rowButton(page, "Move", `${name}, up`);
const moveDown = (page: Page, name: string) => rowButton(page, "Move", `${name}, down`);
const takeOff = (page: Page, name: string) => rowButton(page, "Take", `${name}, off`);
const abandon = (page: Page, name: string) => rowButton(page, "Abandon", name);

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
  await expect(moveUp(page, "Muskets")).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page, "Weave canvas")).toHaveAttribute("aria-disabled", "true");
  await moveUp(page, "Muskets").click({ force: true });
  expect(await order()).toEqual(["Muskets", "Cutter “Plain Kettle”", "Weave canvas"]);

  // By mouse.
  await moveUp(page, "Weave canvas").click();
  expect(await order()).toEqual(["Muskets", "Weave canvas", "Cutter “Plain Kettle”"]);
  await expect(said(page)).toHaveText("Weave canvas is number 2 of 3 waiting.");
  await expect(moveUp(page, "Weave canvas")).toBeFocused();
  await moveDown(page, "Muskets").click();
  expect(await order()).toEqual(["Weave canvas", "Muskets", "Cutter “Plain Kettle”"]);
  await expect(moveDown(page, "Muskets")).toBeFocused();

  // By keyboard: the focus goes with whatever is moved, so the same key moves it again.
  await tabTo(page, moveUp(page, "Cutter “Plain Kettle”"));
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Weave canvas", "Cutter “Plain Kettle”", "Muskets"]);
  await expect(moveUp(page, "Cutter “Plain Kettle”")).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Cutter “Plain Kettle”", "Weave canvas", "Muskets"]);
  await expect(said(page)).toHaveText("Cutter “Plain Kettle” is number 1 of 3 waiting.");
  // At the top it is still where the keyboard is, and does nothing more.
  await expect(moveUp(page, "Cutter “Plain Kettle”")).toBeFocused();
  await expect(moveUp(page, "Cutter “Plain Kettle”")).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  expect(await order()).toEqual(["Cutter “Plain Kettle”", "Weave canvas", "Muskets"]);
  await page.keyboard.press("Tab");
  await expect(moveDown(page, "Cutter “Plain Kettle”")).toBeFocused();
  await page.keyboard.press("Space");
  expect(await order()).toEqual(["Weave canvas", "Cutter “Plain Kettle”", "Muskets"]);
  await expect(moveDown(page, "Cutter “Plain Kettle”")).toBeFocused();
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

  await tabTo(page, takeOff(page, "Saw planks"));
  await page.keyboard.press("Enter");
  expect(await names(waiting(page))).toEqual(["Muskets"]);
  await expect(said(page)).toHaveText(
    "Saw planks is off the queue, and what it cost is back. 3 of 8 spaces.",
  );
  await expect(stores(page, "timber")).toHaveText("84");
  // The keyboard is on the next one, and takes that off as well.
  await expect(takeOff(page, "Muskets")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(queue(page).getByTestId("waiting")).toHaveCount(0);
  await expect(stores(page, "timber")).toHaveText("84");
  await expect(stores(page, "metal")).toHaveText("90");
  await expect(room(page)).toHaveText("1 of 8 spaces");
  // With nothing left to be on, it is on the queue's own heading, and Tab goes on from there.
  const heading = queue(page).getByRole("heading", { name: /^The queue/ });
  await expect(heading).toBeFocused();
  // It shows there, as it does on anything else the keyboard is on.
  await expect(heading).toHaveCSS("outline-style", "solid");
  await expect(heading).toHaveCSS("outline-width", "3px");
  await page.keyboard.press("Tab");
  await expect(abandon(page, "Saw planks")).toBeFocused();
});

test("give up what is in hand, which is asked twice, and get nothing back", async ({ page }) => {
  await toWorkshop(page, homeAt(2));
  await add(page, "Saw planks").click();
  await add(page, "Weave canvas").click();
  await expect(stores(page, "timber")).toHaveText("84");
  // What is in hand can't be taken off for what it cost.
  await expect(inHand(page).getByRole("button")).toHaveText(["Abandon"]);

  await abandon(page, "Saw planks").click();
  await expect(inHand(page)).toContainText(QUEUE_WORDS.abandon.ask);
  // The safe answer has the keyboard, and takes it back.
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(inHand(page)).toContainText("Saw planks");
  await expect(inHand(page)).not.toContainText(QUEUE_WORDS.abandon.ask);

  await abandon(page, "Saw planks").click();
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(abandon(page, "Saw planks")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(said(page)).toHaveText(
    "Saw planks is abandoned, and nothing came back. 1 of 8 spaces.",
  );
  // The next is in hand, and the keyboard is on it.
  await expect(inHand(page)).toHaveCount(1);
  await expect(inHand(page)).toContainText("Weave canvas");
  await expect(queue(page).getByTestId("waiting")).toHaveCount(0);
  await expect(abandon(page, "Weave canvas")).toBeFocused();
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
  // Pressed anyway, with the mouse or without, it does nothing but say why, where it is read out.
  await expect(said(page)).toHaveText("Saw planks is on the queue. 6 of 6 spaces.");
  await add(page, "Saw planks").click({ force: true });
  await expect(said(page)).toHaveText(QUEUE_BARS["queue-full"]);
  await add(page, "Saw planks").focus();
  await page.keyboard.press("Enter");
  await expect(room(page)).toHaveText("6 of 6 spaces");
  await expect(waiting(page)).toHaveCount(5);
  await expect(stores(page, "timber")).toHaveText("84");
  // What there isn't the goods for says that instead, once there is room.
  await takeOff(page, "Saw planks").first().click();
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
  // A press says the same in the page's own line, and nothing is put on the queue.
  await add(page, "Saw planks").focus();
  await page.keyboard.press("Enter");
  await expect(said(page)).toHaveText(BARS.craft.short);
  await kind(page, "Boats").click();
  await expect(home(page).getByTestId("hull-cutter").getByTestId("bar")).toHaveText(
    BARS["build-ship"].short,
  );
  await add(page, "Cutter").click({ force: true });
  await expect(said(page)).toHaveText(BARS["build-ship"].short);
  await expect(room(page)).toHaveText("0 of 8 spaces");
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
  // What the crew makes of home as it is, over the step up from it.
  await expect(home(page).getByTestId("level-about")).toHaveText(HARBOUR_LEVELS[0].about);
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
  // In a box of their own, over what can be made.
  const [top, below] = [await storesBox(page).boundingBox(), await recipes(page).boundingBox()];
  expect((top?.y ?? 0) + (top?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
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
  // What came of it is said in the island's own line, as it is at home.
  await expect(ashore.getByTestId("said")).toHaveText(
    /^Frigate “.+” is on the queue\. \d+ of \d+ spaces\.$/,
  );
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
  ["1280x720-200", 1280, 720, 200],
  ["800x600-200", 800, 600, 200],
] as const)
  test(`the workshop fits, with nothing cut off: ${name}`, async ({ page }) => {
    test.setTimeout(60_000);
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
    await page.screenshot({ path: `shots/workshop-top-${name}.png`, ...STILL });
    const goods = storesBox(page).locator("tbody tr");
    await expect(goods).toHaveCount(GOOD_IDS.length);
    if (text === 100) {
      // Every good is in sight in the stores, in two lists side by side, and nothing there scrolls.
      await expect(storesBox(page).getByRole("grid")).toHaveCount(2);
      expect(await storesBox(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
      for (const row of await goods.all()) await expect(row).toBeInViewport({ ratio: 1 });
      const lists = await storesBox(page).getByRole("grid").all();
      const [first, second] = [await lists[0]?.boundingBox(), await lists[1]?.boundingBox()];
      expect((first?.x ?? 0) + (first?.width ?? 0)).toBeLessThanOrEqual(second?.x ?? 0);
    } else {
      // One list under the other, in a box that scrolls by itself, with its headings over it.
      await expect(storesBox(page)).toHaveCSS("overflow-y", "auto");
      expect(
        await storesBox(page).evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBeGreaterThan(0);
    }
    // The stores don't push what can be made off the first screen, nor the queue.
    if (name === "1280x800") {
      await expect(recipes(page)).toBeInViewport({ ratio: 1 });
      const lines = home(page).getByTestId("shelf").getByRole("listitem");
      for (const line of (await lines.all()).slice(0, 3))
        await expect(line).toBeInViewport({ ratio: 1 });
      await expect(queue(page).getByRole("heading", { name: /^The queue/ })).toBeInViewport({
        ratio: 1,
      });
      await expect(inHand(page)).toBeInViewport({ ratio: 1 });
    }
    // Every button of the stores is big enough to hit.
    for (const press of await storesBox(page).getByRole("button").all()) {
      const box = await press.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(24);
    }
    await storesBox(page).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: `shots/workshop-stores-${name}.png`, ...STILL });
    await storesBox(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.screenshot({ path: `shots/workshop-stores-end-${name}.png`, ...STILL });
    await storesBox(page).evaluate((el) => el.scrollTo(0, 0));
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
  // Each says which part of the page it turns.
  const shelf = await home(page).getByTestId("shelf").getAttribute("id");
  expect(shelf).toBeTruthy();
  for (const tab of await recipes(page).getByRole("tab").all())
    await expect(tab).toHaveAttribute("aria-controls", shelf ?? "");
  // End and Home go to the last and the first.
  await page.keyboard.press("End");
  await expect(kind(page, "Home")).toBeFocused();
  await expect(kind(page, "Home")).toHaveAttribute("aria-selected", "true");
  await expect(home(page).getByRole("tabpanel", { name: "Home" })).toBeVisible();
  await page.keyboard.press("Home");
  await expect(kind(page, "Refined goods")).toBeFocused();
  await expect(kind(page, "Refined goods")).toHaveAttribute("aria-selected", "true");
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

/** Home with this many benches in its workshop, and somebody who can make anything on them. */
function benches(n: 2 | 3): Game {
  const game = homeAt(8);
  setHome(game, HARBOUR_LEVELS.findIndex((level) => level.benches === n) + 1);
  return game;
}

/** The button of a row in hand that gives it up, or goes through with that once it is asked. */
const giveUp = (page: Page, row: number) =>
  inHand(page)
    .nth(row)
    .getByRole("button", { name: /^Abandon/ });

test("a question about one item is put away when the queue changes, and isn't left on another", async ({
  page,
}) => {
  await toWorkshop(page, benches(2));
  for (const name of ["Saw planks", "Saw planks", "Weave canvas", "Smelt metal"])
    await add(page, name).click();
  expect(await names(inHand(page))).toEqual(["Saw planks", "Saw planks"]);
  expect(await names(waiting(page))).toEqual(["Weave canvas", "Smelt metal"]);
  // Asked about the second, and then the first is given up instead.
  await giveUp(page, 1).click();
  await expect(inHand(page).nth(1)).toContainText(QUEUE_WORDS.abandon.ask);
  await giveUp(page, 0).click();
  await giveUp(page, 0).click();
  await expect(said(page)).toHaveText(/^Saw planks is abandoned/);
  expect(await names(inHand(page))).toEqual(["Saw planks", "Weave canvas"]);
  // The canvas has the place of what was asked about, and nobody has asked about the canvas.
  await expect(queue(page)).not.toContainText(QUEUE_WORDS.abandon.ask);
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toHaveCount(0);
  // So one press on it asks, and gives nothing up.
  await giveUp(page, 1).click();
  await expect(inHand(page).nth(1)).toContainText(QUEUE_WORDS.abandon.ask);
  expect(await names(inHand(page))).toEqual(["Saw planks", "Weave canvas"]);
  expect(await names(waiting(page))).toEqual(["Smelt metal"]);
  // Putting one more on the queue puts the question away as well.
  await add(page, "Saw planks").click();
  await expect(queue(page)).not.toContainText(QUEUE_WORDS.abandon.ask);
});

test("give up the last of several in hand, and the keyboard goes to the one before", async ({
  page,
}) => {
  await toWorkshop(page, benches(3));
  for (const name of ["Saw planks", "Weave canvas", "Smelt metal"]) await add(page, name).click();
  expect(await names(inHand(page))).toEqual(["Saw planks", "Weave canvas", "Smelt metal"]);
  await giveUp(page, 2).focus();
  await page.keyboard.press("Enter");
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  expect(await names(inHand(page))).toEqual(["Saw planks", "Weave canvas"]);
  await expect(giveUp(page, 1)).toBeFocused();
  // One in the middle leaves it on whatever takes its place.
  await add(page, "Smelt metal").click();
  await giveUp(page, 1).focus();
  await page.keyboard.press("Enter");
  await expect(button(page, QUEUE_WORDS.abandon.keep)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  expect(await names(inHand(page))).toEqual(["Saw planks", "Smelt metal"]);
  await expect(giveUp(page, 1)).toBeFocused();
});

test("take one off from the middle, and the keyboard is on the one that takes its place", async ({
  page,
}) => {
  await toWorkshop(page, busy());
  expect(await names(waiting(page))).toEqual(["Muskets", "Cutter “Plain Kettle”", "Weave canvas"]);
  await takeOff(page, "Cutter “Plain Kettle”").focus();
  await page.keyboard.press("Enter");
  expect(await names(waiting(page))).toEqual(["Muskets", "Weave canvas"]);
  await expect(takeOff(page, "Weave canvas")).toBeFocused();
  // And from the end, on the one before.
  await page.keyboard.press("Enter");
  expect(await names(waiting(page))).toEqual(["Muskets"]);
  await expect(takeOff(page, "Muskets")).toBeFocused();
});

test("two of one thing have buttons of different names, by their place in the queue", async ({
  page,
}) => {
  const game = homeAt(4);
  const planks = { recipe: "planks", ticks: ticksIn(RECIPES.planks.days) } as const;
  game.jobs = [
    { ...planks },
    { ...planks },
    { recipe: "muskets", ticks: ticksIn(RECIPES.muskets.days) },
    { ...planks },
  ];
  await toWorkshop(page, game);
  const labels = await queue(page)
    .getByRole("button")
    .evaluateAll((all) => all.map((b) => b.getAttribute("aria-label") ?? b.textContent));
  expect(labels).toEqual([
    "Abandon item 1, Saw planks",
    "Move item 2, Saw planks, up",
    "Move item 2, Saw planks, down",
    "Take item 2, Saw planks, off",
    "Move item 3, Muskets, up",
    "Move item 3, Muskets, down",
    "Take item 3, Muskets, off",
    "Move item 4, Saw planks, up",
    "Move item 4, Saw planks, down",
    "Take item 4, Saw planks, off",
  ]);
  // Its name goes with its place.
  await button(page, "Move item 4, Saw planks, up").click();
  await expect(button(page, "Move item 3, Saw planks, up")).toBeFocused();
  await expect(button(page, "Take item 4, Muskets, off")).toBeVisible();
  // The question says which one it is about too.
  await button(page, "Abandon item 1, Saw planks").click();
  await expect(button(page, "Abandon item 1, Saw planks")).toBeVisible();
  // The rows are a list, and none of them is a region of the page by itself.
  await expect(queue(page).getByRole("region")).toHaveCount(0);
});

test("the bar under the queue's name shows how much of its room is taken", async ({ page }) => {
  await toWorkshop(page, busy());
  const filled = () =>
    queue(page)
      .locator(".bar")
      .first()
      .evaluate(
        (bar) =>
          (bar.querySelector(".filled")?.getBoundingClientRect().width ?? 0) / bar.clientWidth,
      );
  const taken = 1 + RECIPES.muskets.spaces + HULLS.cutter.spaces + 1;
  await expect(room(page)).toHaveText(`${taken} of ${QUEUE.room(3)} spaces`);
  await expect.poll(filled).toBeCloseTo(taken / QUEUE.room(3), 1);
  await takeOff(page, "Cutter “Plain Kettle”").click();
  await expect.poll(filled).toBeCloseTo((taken - HULLS.cutter.spaces) / QUEUE.room(3), 1);
});

test("the stores are one stop for the keyboard, and the arrow keys go about them", async ({
  page,
}) => {
  const game = homeAt(2);
  Object.assign(game.ship.hold, { timber: 5, ore: 2 });
  await toWorkshop(page, game);
  const goods = home(page).getByRole("region", { name: PORT.goods });
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el?.getAttribute("aria-label") ?? el?.textContent ?? "";
    });
  const press = (way: string, amount: string, good: number) =>
    `${way}: ${amount} ${GOODS[GOOD_IDS[good] ?? "timber"].name}`;

  // From the page's own tab, what can be made is a handful of presses of Tab away.
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .focus();
  const stops: string[] = [];
  while (stops.at(-1) !== "Refined goods" && stops.length < 12) {
    await page.keyboard.press("Tab");
    stops.push(await focused());
  }
  expect(stops.length).toBeLessThanOrEqual(5);
  // On the way are the button that puts everything ashore, and one button of the lists.
  expect(stops).toContain(PORT.allAshore);
  expect(stops.filter((stop) => /^(Ashore|Aboard): /.test(stop))).toEqual([
    press("Ashore", "1", 0),
  ]);
  await expect(goods.locator("table button:not([tabindex='-1'])")).toHaveCount(1);

  // Every button of the lists is reached with the arrows, the ones out of use as well.
  await goods.getByRole("button", { name: press("Ashore", "1", 0) }).focus();
  const reached: string[] = [];
  for (const _ of GOOD_IDS) {
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "Home"]) {
      reached.push(await focused());
      await page.keyboard.press(key);
    }
    await page.keyboard.press("ArrowDown");
  }
  expect(reached).toEqual(
    GOOD_IDS.flatMap((_, good) => [
      press("Ashore", "1", good),
      press("Ashore", "All", good),
      press("Aboard", "1", good),
      press("Aboard", "All", good),
    ]),
  );
  // Down from the last good goes nowhere, and neither does the page.
  expect(await focused()).toBe(press("Ashore", "1", GOOD_IDS.length - 1));
  // End and Home go to the ends of a good's own buttons, and up goes to the good before.
  await page.keyboard.press("End");
  expect(await focused()).toBe(press("Aboard", "All", GOOD_IDS.length - 1));
  await page.keyboard.press("ArrowUp");
  expect(await focused()).toBe(press("Aboard", "All", GOOD_IDS.length - 2));
  await page.keyboard.press("Home");
  expect(await focused()).toBe(press("Ashore", "1", GOOD_IDS.length - 2));

  // Side by side, the arrows go across from one list to the good beside it in the other.
  const half = Math.ceil(GOOD_IDS.length / 2);
  await goods.getByRole("button", { name: press("Aboard", "All", 0) }).focus();
  await page.keyboard.press("ArrowRight");
  expect(await focused()).toBe(press("Ashore", "1", half));
  await page.keyboard.press("ArrowLeft");
  expect(await focused()).toBe(press("Aboard", "All", 0));

  // They are pressed from the keyboard, and it stays where it was.
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(stores(page, "timber")).toHaveText("91");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(stores(page, "timber")).toHaveText("95");
  expect(await focused()).toBe(press("Ashore", "All", 0));
  // Tab leaves the lists for the recipes, and comes back to the button it left.
  await page.keyboard.press("Tab");
  await expect(kind(page, "Refined goods")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await focused()).toBe(press("Ashore", "All", 0));
  await page.keyboard.press("Shift+Tab");
  expect(await focused()).toBe(PORT.allAshore);
});

// Too narrow for two lists side by side, so the stores scroll by themselves: at the usual size of
// text, and at twice that, where a good takes two lines.
for (const text of [100, 200] as const)
  test(`the stores' headings stay over whatever scrolls under them: ${text}%`, async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 600 });
    if (text === 200) await large(page);
    // With nothing aboard, the buttons that put things ashore are out of use, and faded.
    await toWorkshop(page, homeAt(2));
    await expect(storesBox(page)).toHaveCSS("overflow-y", "auto");
    const { held, through } = await storesBox(page).evaluate((box) => {
      const shown: string[] = [];
      let held = 0;
      // The page scrolls too, and how far down the stores begin goes by the fonts of the machine:
      // bring them into view first, or what is found at a heading's place is the page's own edge.
      box.scrollIntoView({ block: "start" });
      for (let top = 0; top <= box.scrollHeight - box.clientHeight; top += 5) {
        box.scrollTop = top;
        const within = box.getBoundingClientRect();
        for (const head of box.querySelectorAll("thead th")) {
          const { left, right, top: y, height } = head.getBoundingClientRect();
          // Only while it is held at the top of the box, with its own list passing under it.
          const list = head.closest("table")?.getBoundingClientRect();
          if (height === 0 || Math.abs(y - within.top) > 1 || !list || list.top > within.top - 4)
            continue;
          held++;
          for (let x = left + 2; x < right - 2; x += 3) {
            const at = document.elementFromPoint(x, y + height / 2);
            if (at && !head.contains(at)) shown.push(`${at.tagName} ${at.textContent} at ${top}`);
          }
        }
      }
      return { held, through: [...new Set(shown)] };
    });
    // The headings of both lists are held there for a while, and nothing shows through them.
    expect(held).toBeGreaterThan(10);
    expect(through).toEqual([]);
    await storesBox(page).evaluate((box) => {
      box.scrollTop = box.clientHeight / 2;
    });
    await storesBox(page).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: `shots/workshop-stores-scrolled-${text}.png`, ...STILL });
  });

test("the workshop's own tab is still open after a look at another page", async ({ page }) => {
  await toWorkshop(page, busy());
  await kind(page, "Weapons").click();
  await home(page).getByRole("tab", { name: /^Ship/ }).click();
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
  await expect(kind(page, "Weapons")).toHaveAttribute("aria-selected", "true");
  await expect(home(page).getByTestId("recipe-muskets")).toBeVisible();
  // For as long as the harbour's screen is open, and no longer.
  await page.keyboard.press("KeyF");
  await expect(home(page)).toBeHidden();
  await page.keyboard.press("KeyF");
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
  await expect(kind(page, "Refined goods")).toHaveAttribute("aria-selected", "true");
});

test("what is built at home has a heading with room over it, under home's next level", async ({
  page,
}) => {
  const game = homeAt(3);
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  hold(game, island.id);
  await toWorkshop(page, game);
  await kind(page, "Home").click();
  const shelf = home(page).getByTestId("shelf");
  await expect(shelf.getByRole("heading", { name: ASHORE.buildings })).toBeVisible();
  const gap = await shelf.evaluate((el) => {
    const list = el.querySelector(":scope > ul");
    const heading = el.querySelector("section h3");
    if (!list || !heading) throw new Error("no list, or no heading");
    return heading.getBoundingClientRect().top - list.getBoundingClientRect().bottom;
  });
  // As much as there is over the queue's heading, or the stores'.
  expect(gap).toBeGreaterThanOrEqual(16);
  await shelf.getByRole("heading", { name: ASHORE.buildings }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/workshop-home-tab.png", ...STILL });
});

test("what is made and waits for room in the stores is listed as made", async ({ page }) => {
  const { game, holding } = gameAtHolding({ buildings: ["workshop", "harbour"] });
  seasoned(game, 2);
  // The stores have all the planks they can hold, so the ones just made have nowhere to go.
  for (const good of GOOD_IDS) holding.stores[good] = roomAt(holding);
  holding.jobs = [
    { recipe: "planks", ticks: 0, left: RECIPES.planks.makes.amount },
    { recipe: "canvas", ticks: ticksIn(RECIPES.canvas.days) },
  ];
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.locator("dialog[open]");
  await ashore.getByRole("tab", { name: /^Workshop/ }).click();
  const made = ashore.getByTestId("queue").getByTestId("made").getByRole("listitem");
  await expect(made).toHaveCount(1);
  await expect(made).toContainText("Saw planks");
  await expect(made).toContainText(ASHORE.noRoom);
  // It still takes its room on the queue, and has no buttons: there is nothing to be done to it.
  await expect(made.getByRole("button")).toHaveCount(0);
  await expect(ashore.getByTestId("room")).toHaveText(`2 of ${QUEUE.room(2)} spaces`);
  await expect(ashore.getByTestId("job")).toContainText("Weave canvas");
});

test("an island with a harbour and no workshop has the page, to build hulls on", async ({
  page,
}) => {
  const { game, holding } = gameAtHolding({ buildings: ["harbour"] });
  seasoned(game, 6);
  for (const good of GOOD_IDS) holding.stores[good] = 25;
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.locator("dialog[open]");
  await ashore.getByRole("tab", { name: /^Workshop/ }).click();
  // Boats, and nothing else: there is no bench to make anything at.
  const tabs = ashore.getByRole("tablist", { name: QUEUE_WORDS.recipes });
  await expect(tabs.getByRole("tab")).toHaveText(["Boats"]);
  await expect(ashore.getByTestId("stores-timber")).toHaveText("25");
  await ashore.getByRole("button", { name: QUEUE_WORDS.addOne("Skiff"), exact: true }).click();
  await expect(ashore.getByTestId("job")).toContainText(/Skiff “.+”/);
  await expect(ashore.getByTestId("said")).toHaveText(/^Skiff “.+” is on the queue\./);
  await expect(ashore.getByTestId("room")).toHaveText(
    `${HULLS.skiff.spaces} of ${QUEUE.room(6)} spaces`,
  );
});

test("the stores of an island with no workshop are one list, with one set of headings", async ({
  page,
}) => {
  const { game, holding } = gameAtHolding({ buildings: [] });
  // Numbers of one figure and of three, in both halves of the list.
  Object.assign(holding.stores, { timber: 120, provisions: 9, planks: 4, metal: 250 });
  Object.assign(game.ship.hold, { timber: 2, canvas: 11 });
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.locator("dialog[open]");
  const lists = ashore.getByRole("grid", { name: PORT.goods });
  await expect(lists).toHaveCount(2);
  const [first, second] = [await lists.nth(0).boundingBox(), await lists.nth(1).boundingBox()];
  expect(second?.y).toBeGreaterThan(first?.y ?? 0);
  // One row of headings to look at, over columns that are the same all the way down.
  const heads = await ashore
    .locator(".goods thead")
    .evaluateAll((all) => all.map((head) => head.getBoundingClientRect().height > 4));
  expect(heads).toEqual([true, false]);
  const edges = (cell: string) =>
    ashore
      .locator(`.goods tbody tr > ${cell}`)
      .evaluateAll((all) => [
        ...new Set(all.map((el) => Math.round(el.getBoundingClientRect().right))),
      ]);
  for (const cell of ["td:nth-child(2)", "td:nth-child(3)", "td:nth-child(4)", "td:nth-child(5)"])
    expect(await edges(cell), cell).toHaveLength(1);
  await page.screenshot({ path: "shots/stores-one-list.png", ...STILL });
});

test("queue slips take one line, drag by their actual heights and refund on release outside", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await toWorkshop(page, busy());
  const list = waiting(page);
  await queue(page)
    .getByTestId("waiting")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  const heights = await list.evaluateAll((rows) =>
    rows.map((row) => row.getBoundingClientRect().height),
  );
  const unit = heights[2] ?? 0;
  expect(unit).toBeGreaterThan(0);
  expect(heights[0]).toBeCloseTo(2 * unit, 1);
  expect(heights[1]).toBeCloseTo(3 * unit, 1);
  for (const slip of await list.all()) {
    const line = slip.locator(".queue-line");
    await expect(line).toHaveCSS("white-space", "nowrap");
    expect(await line.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  const centre = async (el: Locator) => {
    const box = await el.boundingBox();
    if (!box) throw Error("Missing queue row");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const from = await centre(list.last().locator(".queue-line"));
  const to = await centre(list.first().locator(".queue-line"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y - 2, { steps: 8 });
  await expect(list.first()).toHaveAttribute("data-drop", "before");
  await page.mouse.up();
  expect(await names(list)).toEqual(["Weave canvas", "Muskets", "Cutter “Plain Kettle”"]);
  const fibre = stores(page, "fibre");
  const before = Number(await fibre.textContent());
  const task = list.first().locator(".queue-line");
  await task.scrollIntoViewIfNeeded();
  const begin = await centre(task);
  await page.mouse.move(begin.x, begin.y);
  await page.mouse.down();
  await page.mouse.move(begin.x - 400, begin.y, { steps: 8 });
  await expect(list.first()).toHaveAttribute("data-drop", "off");
  await expect(list).toHaveCount(3);
  await page.mouse.up();
  expect(await names(list)).toEqual(["Muskets", "Cutter “Plain Kettle”"]);
  await expect(fibre).toHaveText(String(before + (RECIPES.canvas.needs.fibre ?? 0)));
});
