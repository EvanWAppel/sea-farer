import { expect, type Locator, type Page, test } from "@playwright/test";
import { ROLE_IDS } from "../src/content/crew";
import { CROSSINGS } from "../src/content/crossings";
import { BARS, WATER, YARD } from "../src/content/fleet-words";
import { GOOD_IDS } from "../src/content/goods";
import { HULL_IDS, HULLS, type HullId } from "../src/content/hulls";
import { QUEUE_WORDS } from "../src/content/levels";
import { LOCAL } from "../src/content/reasonable";
import { cargoWeight, roomIn } from "../src/sim/cargo";
import { type Game, newGame } from "../src/sim/game";
import type { Ship } from "../src/sim/sailing";
import { ticksIn } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { goAbroad } from "../test/helpers/deeps";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { gameAtHome, layDown, layUp } from "../test/helpers/fleet";
import { hold } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { lookRound, person, reopen, richHome, withYard } from "./harbour";
import { open, showFlagship } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const notices = (page: Page) => page.locator(".notices");
const picked = (page: Page) => page.getByTestId("picked");
/** Tab until something has the focus, as somebody without a mouse would. */
async function tabTo(page: Page, target: Locator, most = 40): Promise<void> {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("the keyboard never gets there");
}
const press = async (page: Page, target: Locator) => {
  await tabTo(page, target);
  await page.keyboard.press("Enter");
};
/** The pages of a harbour. The workshop has tabs of its own, for the kinds of thing it makes. */
const pages = (page: Page) => page.locator("dialog[open] > [role=tablist]");
const kinds = (page: Page) => page.getByRole("tablist", { name: QUEUE_WORDS.recipes });
const add = (page: Page, name: string) =>
  page.getByRole("button", { name: QUEUE_WORDS.addOne(name), exact: true });
/** Go along the tabs of a harbour to a page. */
async function turnTo(page: Page, name: RegExp): Promise<void> {
  const tab = pages(page).getByRole("tab", { name });
  await tabTo(page, pages(page).getByRole("tab", { selected: true }));
  // They don't go round: back to the first, and along from there.
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 6 && (await tab.getAttribute("aria-selected")) !== "true"; i++)
    await page.keyboard.press("ArrowRight");
  await expect(tab).toBeFocused();
}
/** Go along the workshop's own tabs to a kind of thing. */
async function turnToKind(page: Page, name: string): Promise<void> {
  const tab = kinds(page).getByRole("tab", { name, exact: true });
  await tabTo(page, kinds(page).getByRole("tab", { selected: true }));
  for (let i = 0; i < 6 && (await tab.getAttribute("aria-selected")) !== "true"; i++)
    await page.keyboard.press("ArrowRight");
  await expect(tab).toBeFocused();
}

/** Leave the game, move the day a ship is ready up to a moment from now, and come back. */
async function waitForShip(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await page.evaluate(() => {
    const key = "sea-farer:save";
    const save = JSON.parse(localStorage.getItem(key) ?? "");
    // Whatever is in hand anywhere has twenty ticks of work left in it.
    for (const place of [save.game, ...save.game.holdings])
      for (const job of place.jobs.slice(0, 1)) job.ticks = 20;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.getByRole("button", { name: "Continue" }).click();
}

test("build a sloop, wait for it, change to it, fit it out, sign somebody on and sail, by keyboard alone", async ({
  page,
}) => {
  test.setTimeout(30_000);
  const { game, name, nick } = withYard();
  Object.assign(game.ship, { hands: 5 });
  game.locker = ["storm"];
  await open(page, game);
  await expect(page.getByTestId("called")).toHaveText(game.called);
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name });
  await expect(page.getByRole("tab", { name: /^Ship 1 to fit/ })).toBeVisible();
  const shop = page.getByRole("tab", { name: /^Workshop/ });
  await expect(shop).toContainText("idle");

  // The yard is a tab of the workshop's, and a hull is one more thing on its queue.
  await turnTo(page, /^Workshop/);
  await turnToKind(page, "Boats");
  const line = page.getByTestId("hull-sloop");
  await expect(line).toContainText("The fastest there is");
  await press(page, line.locator("summary"));
  await expect(line.getByRole("row", { name: /^Speed/ })).toContainText("better");
  const build = add(page, "Sloop");
  await press(page, build);
  // It is on this island's queue, and in hand. It isn't a ship yet.
  const job = page.getByTestId("job");
  await expect(job).toContainText(/Sloop “.+”/);
  await expect(job).toContainText("Ready in 3.0 days.");
  // The button is still there, and the keyboard is still on it.
  await expect(build).toBeFocused();
  const sloop = /“(.+)”/.exec((await job.textContent()) ?? "")?.[1] ?? "";
  expect(sloop).not.toBe("");
  await turnTo(page, /^Ship/);
  await expect(page.getByTestId("laid-up")).toHaveCount(0);
  await page.keyboard.press("KeyF");
  await expect(dialog).toBeHidden();

  await waitForShip(page);
  await expect(notices(page)).toContainText(
    `The ${sloop} is finished, and waits for you at ${nick}`,
  );
  await page.keyboard.press("KeyF");
  // Ships laid up are on the ship's page, which opens first.
  await expect(page.getByRole("tab", { name: /^Ship/ })).toContainText("a ship waits");
  await expect(picked(page)).toContainText("Ready to sail");
  await press(page, picked(page).getByRole("button", { name: /^Change to it/ }));
  // The old one is laid up in its place.
  await expect(page.getByTestId("berthed").locator("strong")).toHaveText(game.called);

  await expect(dialog).toContainText(`${sloop}, sloop.`);
  await expect(page.getByTestId("slot-sails")).toContainText("0 of 2 filled");
  const fit = dialog.getByRole("button", { name: "Fit: Storm canvas" });
  await press(page, fit);
  await expect(page.getByTestId("slot-sails")).toContainText("1 of 2 filled");
  await expect(fit).toBeFocused();
  await expect(fit).toHaveAttribute("aria-disabled", "true");

  await turnTo(page, /^Crew/);
  await press(page, page.getByRole("button", { name: "Sign on Ada Gunner" }));
  await expect(page.getByTestId("person-gunner")).toBeVisible();
  await page.keyboard.press("KeyF");

  await expect(page.getByTestId("called")).toHaveText(sloop);
  await expect(page.getByTestId("class")).toHaveText("Sloop");
  await showFlagship(page);
  await expect(page.getByTestId("crew")).toContainText("6 hands");
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("speed")).not.toHaveText(/^0\.0/, { timeout: 10_000 });
});

const goTo = async (page: Page, game: Game, tab: RegExp) => {
  await open(page, game);
  await page.keyboard.press("KeyF");
  await pages(page).getByRole("tab", { name: tab }).click();
};

test("a ship laid up is weighed as it is fitted, and changing to it says what stays behind", async ({
  page,
}) => {
  const game = richHome({ kind: "cutter", hands: 8 });
  Object.assign(game.ship.hold, { provisions: 0, timber: 35 });
  layUp(game, "skiff", { gear: ["hold"] }, { called: "Late Ledger" });
  Object.assign(layDown(game, "sloop", 2), { called: "Prudent Offer" });
  await goTo(page, game, /^Ship/);
  // 40, and a second hold.
  await expect(picked(page).getByRole("row", { name: /^Carries/ })).toContainText("60 by weight");
  await expect(picked(page)).not.toContainText("with nothing fitted");
  const change = picked(page).getByRole("button", { name: /^Change to it/ });
  await expect(change).toContainText(
    `3 hands and 10 of the cargo by weight would stay here, in the ${game.called}.`,
  );
  // One on the queue is said to be, in the workshop, and isn't among the ships yet.
  await expect(page.getByTestId("berthed")).toHaveCount(1);
  await pages(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
  await expect(page.getByTestId("job")).toContainText("Sloop “Prudent Offer”");
  await expect(page.getByTestId("job")).toContainText("Ready in 2.0 days.");
  await kinds(page).getByRole("tab", { name: "Boats" }).click();
  const sloop = page.getByTestId("hull-sloop");
  await sloop.getByText(YARD.figures).click();
  await expect(sloop).toContainText("As it comes from the yard, with nothing fitted.");
});

test("selling the last ship on the list moves on to another", async ({ page }) => {
  const game = richHome();
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  layUp(game, "cutter", {}, { called: "Prudent Offer" });
  await goTo(page, game, /^Ship/);
  await page.getByTestId("berthed").filter({ hasText: "Prudent Offer" }).click();
  await picked(page)
    .getByRole("button", { name: /^Sell it/ })
    .click();
  await picked(page)
    .getByRole("button", { name: /^Sell it for/ })
    .click();
  await expect(page.getByTestId("berthed")).toHaveCount(1);
  await expect(picked(page)).toContainText("Late Ledger");
});

test("a list of ships is one stop for the keyboard", async ({ page }) => {
  const game = richHome();
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  layUp(game, "cutter", {}, { called: "Prudent Offer" });
  await goTo(page, game, /^Ship/);
  const cutter = page.getByTestId("berthed").filter({ hasText: "Prudent Offer" });
  await cutter.click();
  await cutter.focus();
  await page.keyboard.press("Tab");
  await expect(picked(page).getByRole("button", { name: /^Change to it/ })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cutter).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  // Before the list is whatever comes before it on the page, and not the other ship.
  await expect(page.getByTestId("berthed").locator(":focus")).toHaveCount(0);
  await expect(page.getByTestId("laid-up").locator(":focus")).toHaveCount(0);
});

test("the workshop says what would only wait in the locker, and queues one thing behind another", async ({
  page,
}) => {
  const game = richHome({ gear: ["sails"] });
  await goTo(page, game, /^Workshop/);
  const line = (id: string) => page.getByTestId(`recipe-${id}`);
  const start = (id: string) => line(id).getByRole("button");
  await kinds(page).getByRole("tab", { name: "Fittings" }).click();
  await expect(line("sails")).toContainText("Will wait in the locker.");
  await expect(line("hold")).not.toContainText("Will wait in the locker.");
  await kinds(page).getByRole("tab", { name: "Refined goods" }).click();
  await start("planks").click();
  await expect(page.getByTestId("job")).toContainText("Saw planks");
  await expect(page.getByTestId("waiting")).toHaveCount(0);
  // One thing is in hand at a time, and the next waits its turn.
  await kinds(page).getByRole("tab", { name: "Fittings" }).click();
  await expect(start("hold")).toHaveAttribute("aria-disabled", "false");
  await start("hold").click();
  await expect(page.getByTestId("job")).toHaveCount(1);
  await expect(page.getByTestId("waiting").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByTestId("queue")).toContainText("3 of 28 spaces");
});

test("the crew page marks a ship short of hands, and says where people with names are found", async ({
  page,
}) => {
  await goTo(page, richHome({ kind: "cutter", hands: 3 }), /^Crew/);
  const wants = page.getByText("It wants 4 to sail worth a damn.");
  await expect(wants).toHaveClass("alarm");
  await expect(page.getByTestId("seeking")).toContainText("They wait in ports with a market");
  await page.getByRole("button", { name: /^Sign on (a|one more) hand/ }).click();
  await expect(page.getByTestId("hands")).toContainText("4 hands aboard");
  await expect(wants).not.toHaveClass("alarm");
});

test("wages owed are on the card at sea, folded up or not", async ({ page }) => {
  const game = richHome();
  game.people = [person("cook", { owed: 1 })];
  await open(page, game);
  const company = page.getByTestId("company");
  await expect(company).toContainText("One with a name");
  await expect(company).not.toContainText("owed pay");
  game.coin = 0;
  game.people = [person("cook", { owed: 5 })];
  await reopen(page, game);
  await expect(company.locator("summary")).toContainText("owed pay");
});

test("the keyboard goes round a harbour and out again, however slowly", async ({ page }) => {
  await open(page, withYard().game);
  await page.keyboard.press("KeyF");
  await turnTo(page, /^Crew/);
  await page.getByRole("tabpanel").getByRole("button").last().focus();
  const back = page.getByRole("button", { name: "Back aboard" });
  // Past the end, the browser has the focus for a while. The page mustn't snatch it back.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(250);
    if (await back.evaluate((el) => el === document.activeElement)) break;
  }
  await expect(back).toBeFocused();
});

test("sign somebody on in port, pay them off again, and put a hand ashore", async ({ page }) => {
  const { game, port } = gameInPort("Trivet Major");
  islandById(game.world, port.island).seen = true;
  Object.assign(game, { coin: 100 });
  Object.assign(game.ship, { hands: 4 });
  game.people = [person("cook")];
  port.berth = { person: person("gunner", { trait: "hums" }), until: ticksIn(9) };
  await open(page, game);
  await expect(page.getByTestId("company")).toContainText("One with a name");
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("tab", { name: /^Crew/ })).toContainText("a gunner is looking");
  await turnTo(page, /^Crew/);
  const seeking = page.getByTestId("seeking");
  await expect(seeking).toContainText("32 coin now, then 4 coin a day");
  await expect(seeking).toContainText(
    "Your shots hit 15% more often. But places notice you 5% faster.",
  );
  await press(page, seeking.getByRole("button", { name: "Sign on Ada Gunner" }));
  await expect(page.getByTestId("said")).toContainText("Ada Gunner is aboard as gunner");
  await expect(page.getByTestId("wages")).toContainText("6 coin a day in all");
  await expect(page.getByTestId("hands")).toContainText("5 hands aboard");
  await expect(seeking).toContainText("Nobody here is looking for a berth");
  // The button went with them. The keyboard is still in the dialog.
  await expect(page.getByRole("tabpanel")).toBeFocused();

  await press(page, page.getByRole("button", { name: /^Put a hand ashore/ }));
  await expect(page.getByTestId("hands")).toContainText("4 hands aboard");
  await press(page, page.getByRole("button", { name: "Pay off Ada Cook" }));
  await expect(page.getByTestId("person-cook")).toHaveCount(0);
  await expect(page.getByTestId("hands")).toContainText("3 hands aboard");
  await page.keyboard.press("KeyF");
  await page.getByTestId("company").locator("summary").press("Enter");
  await expect(page.getByTestId("company")).toContainText("Ada Gunner, gunner");
});

test.describe("why not, in words", () => {
  const barred = async (button: Locator, why: string | RegExp) => {
    await expect(button).toContainText(why);
    await expect(button).toHaveAttribute("aria-disabled", "true");
    // Pressing it anyway does nothing at all.
    await button.click({ force: true });
    await expect(button).toBeFocused();
  };
  /** A line of the workshop's says why beside its button, and the button is tied to that. */
  const barredLine = async (page: Page, line: Locator, name: string, why: string | RegExp) => {
    await expect(line.getByTestId("bar")).toContainText(why);
    const says = (await line.getByTestId("bar").innerText()).trim();
    await expect(add(page, name)).toHaveAccessibleDescription(says);
    await expect(add(page, name)).toHaveAttribute("aria-disabled", "true");
    await add(page, name).click({ force: true });
    await expect(add(page, name)).toBeFocused();
    await expect(page.getByTestId("job")).toHaveCount(0);
  };
  const toBoats = async (page: Page, game: Game) => {
    await goTo(page, game, /^Workshop/);
    await kinds(page).getByRole("tab", { name: "Boats" }).click();
  };

  test("a hull there aren't the goods for, or the yard", async ({ page }) => {
    const game = richHome();
    game.stores.planks = 10;
    game.ship.hold.planks = 2;
    await toBoats(page, game);
    const cutter = page.getByTestId("hull-cutter");
    await barredLine(page, cutter, "Cutter", BARS["build-ship"].short);
    // What is short is marked, with how much there is of how much it takes.
    await expect(cutter.locator(".alarm")).toHaveText("Planks 12/16");
    await barredLine(page, page.getByTestId("hull-brig"), "Brig", "a harbour and a yard");
  });

  test("a harbour that is full", async ({ page }) => {
    const game = richHome();
    for (let i = 0; i < 4; i++) layUp(game, "skiff");
    await toBoats(page, game);
    await barredLine(page, page.getByTestId("hull-skiff"), "Skiff", "Every berth here is taken");
  });

  test("a ship that isn't here yet, or has somebody aboard", async ({ page }) => {
    const game = richHome();
    layUp(game, "brig", {}, { called: "Late Ledger", how: "coming", ready: ticksIn(1.5) });
    layUp(game, "cutter", { hands: 2 }, { called: "Prudent Offer" });
    await goTo(page, game, /^Ship/);
    const late = page.getByTestId("berthed").filter({ hasText: "Late Ledger" });
    await expect(late).toContainText("On its way, here in 1.5 days");
    await late.click();
    await barred(picked(page).getByRole("button", { name: /^Change/ }), "isn't ready to go");
    await page.getByTestId("berthed").filter({ hasText: "Prudent Offer" }).click();
    await expect(page.getByTestId("aboard")).toHaveText("2 hands");
    await barred(picked(page).getByRole("button", { name: /^Sell/ }), "clear it out");
  });

  test("a ship is sold only when asked twice, and the next one is picked", async ({ page }) => {
    const game = richHome();
    layUp(game, "sloop", {}, { called: "Late Ledger" });
    layUp(game, "cutter", {}, { called: "Prudent Offer" });
    await goTo(page, game, /^Ship/);
    const sell = picked(page).getByRole("button", { name: /^Sell it/ });
    await expect(sell).toContainText("They will give you 110 coin");
    await press(page, sell);
    await expect(picked(page).getByRole("button", { name: "Keep it" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(sell).toBeFocused();
    await page.keyboard.press("Enter");
    await press(page, picked(page).getByRole("button", { name: "Sell it for 110 coin" }));
    await expect(page.getByTestId("berthed")).toHaveCount(1);
    await expect(picked(page)).toContainText("Prudent Offer");
    await expect(page.getByRole("tabpanel")).toBeFocused();
    await page.keyboard.press("KeyF");
    await expect(page.getByTestId("coin")).toHaveText("170 coin");
  });

  test("a fitting with nowhere to go, or that something depends on", async ({ page }) => {
    const game = richHome({ gear: ["sails", "hold"], hands: 3 });
    // Keep the same 55 units of freight beyond the separate larder.
    game.ship.hold.provisions = LOCAL.provisions + 55;
    expect(cargoWeight(game.ship)).toBeGreaterThan(HULLS[game.ship.kind].hold);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(roomIn(game.ship));
    game.locker = ["lateen", "guns"];
    await goTo(page, game, /^Ship /);
    const line = (id: string) => page.getByTestId(`fitting-${id}`);
    await expect(line("lateen")).toContainText("There is no free place for it.");
    await expect(line("guns")).toContainText("too small for one");
    await expect(line("hold")).toContainText("Without it, the ship couldn't carry the cargo");
    for (const name of ["Fit: Lateen rig", "Fit: Deck guns", "Take off: A second hold"])
      await expect(page.getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    // Not even asked for: there is nothing new to be said about it.
    const said = await page.getByTestId("said").innerText();
    await page.getByRole("button", { name: "Fit: Deck guns" }).click({ force: true });
    await expect(page.getByTestId("said")).toHaveText(said);
    await expect(page.getByRole("button", { name: "Take off: Better sails" })).toHaveAttribute(
      "aria-disabled",
      "false",
    );
  });

  test("somebody there isn't the coin for", async ({ page }) => {
    const { game, port } = gameInPort("Trivet Major");
    game.coin = 5;
    port.berth = { person: person("surgeon"), until: ticksIn(9) };
    await goTo(page, game, /^Crew/);
    await expect(page.getByTestId("seeking")).toContainText("haven't the coin to sign them on");
    await expect(page.getByRole("button", { name: /^Sign on Ada/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("the last hands aboard have to stay", async ({ page }) => {
    const game = richHome({ hands: 1 });
    game.people = [person("bosun")];
    await goTo(page, game, /^Crew/);
    await barred(page.getByRole("button", { name: /^Put a hand ashore/ }), "Nobody can be spared");
    await expect(page.getByTestId("person-bosun")).toContainText("have to stay");
  });
});

/** A beaten cutter, with its captain waiting to hear. */
function beaten(hands: number, mine: Partial<Ship> = {}, theirs: Partial<Ship> = {}): Game {
  const game = newGame("Gasket Proper");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands, ...mine });
  const boat = addBoat(game, "trader", { kind: "cutter", hands: 2, ...theirs });
  const near = { at: { q: 1, r: -1 }, out: "struck" } as const;
  return joinBattle(game, boat, { at: { q: 0, r: -1 } }, near, { stage: "spoils" });
}

test("a beaten ship can be sent home, if there are hands to spare for it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, beaten(5), "turn");
  const spoils = page.getByRole("dialog", { name: /yours to decide about/ });
  await spoils.getByRole("radio", { name: /^Send it home/ }).check();
  await expect(spoils.getByTestId("sending")).toContainText(
    /^2 hands will sail it to your home port, and be there in [\d.]+ days?\. That leaves 3 with you\.$/,
  );
  await expect(spoils.getByRole("button", { name: "Send it home" })).toHaveAttribute(
    "aria-disabled",
    "false",
  );
  await page.screenshot({ path: "shots/spoils-send.png" });
  await spoils.getByRole("button", { name: "Send it home" }).click();
  await expect(spoils).toBeHidden();
  await expect(page.locator(".notices")).toContainText("Some of your crew take it home");
  await showFlagship(page);
  await expect(page.getByTestId("crew")).toContainText("3 hands");
  // It is on the books from then on, as on its way.
  await page.keyboard.press("KeyT");
  const fleet = page.getByTestId("fleet");
  await expect(fleet).toContainText("Prudent Offer");
  await expect(fleet).toContainText("Cutter, at home");
  await expect(fleet).toContainText(/On its way, there in [\d.]+ days?/);
  await page.screenshot({ path: "shots/spoils-sent.png" });

  await reopen(page, beaten(2), "turn");
  await spoils.getByRole("radio", { name: /^Send it home/ }).check();
  await expect(spoils.getByTestId("cant-send")).toContainText("You can't spare the hands");
  const send = spoils.getByRole("button", { name: "Send it home" });
  await send.click({ force: true });
  await expect(spoils).toBeVisible();
  await expect(send).toHaveAttribute("aria-disabled", "true");
});

const spoilsOf = async (page: Page, game: Game, way: RegExp) => {
  await open(page, game, "turn");
  const spoils = page.getByRole("dialog", { name: /yours to decide about/ });
  await spoils.getByRole("radio", { name: way }).check();
  return spoils;
};

test("a ship too small for everybody with a name can't be taken, and says so", async ({ page }) => {
  const game = beaten(9, { kind: "cutter" }, { kind: "skiff", hands: 1 });
  game.people = ROLE_IDS.slice(0, 6).map((role) => person(role));
  const spoils = await spoilsOf(page, game, /^Take the ship/);
  await expect(spoils.getByTestId("cant-commandeer")).toContainText(
    "hasn't berths for everyone aboard who has a name",
  );
  // Nobody is going anywhere, so nobody is left behind, and nothing is brought or got.
  await expect(spoils).not.toContainText("no room for");
  await expect(spoils).not.toContainText("What to bring across");
  await expect(spoils).not.toContainText("You get their");
  const take = spoils.getByRole("button", { name: "Take the ship" });
  await expect(take).toHaveAttribute("aria-disabled", "true");
  // Not even asked for: the answer would be given behind the dialog.
  const said = page.getByTestId("said");
  const before = await said.allInnerTexts();
  await take.click({ force: true });
  await expect(spoils).toBeVisible();
  expect(await said.allInnerTexts()).toEqual(before);
  await spoils.getByRole("radio", { name: /^Loot it/ }).check();
  await expect(spoils.getByRole("button", { name: "Loot it" })).toHaveAttribute(
    "aria-disabled",
    "false",
  );
});

test("taking a ship is weighed in the shipyard's figures, and says where every fitting goes", async ({
  page,
}) => {
  const game = beaten(
    8,
    { kind: "cutter", gear: ["muskets", "sails", "hold"] },
    { gear: ["guns", "strakes"] },
  );
  game.people = [person("cook")]; // and tidy with it, which makes room for 5 more
  const spoils = await spoilsOf(page, game, /^Take the ship/);
  const column = (name: string) => spoils.getByRole("region", { name });
  await expect(column("Yours").locator(".figures")).toHaveText(
    "Speed15.2 knotsCarries100 by weightRim crossings1Away from the rimShallow water onlyHands4 to 10Crew counts asGreen",
  );
  await expect(column("Theirs").locator(".figures")).toHaveText(
    "Speed12.8 knotsCarries80 by weightRim crossings1 to 2Away from the rimShallow water onlyHands4 to 10Crew counts asGreen",
  );
  await expect(column("Theirs").getByTestId("arms")).toHaveText("Muskets, 2 guns a side; strakes");
  await expect(spoils).toContainText("Stays in your old boat: better sails and a second hold.");
  await expect(spoils).not.toContainText("locker");

  const full = beaten(8, { kind: "cutter" }, { gear: ["guns", "chaser"] });
  await reopen(page, full, "turn");
  await spoils.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(column("Theirs").getByTestId("arms")).toHaveText("2 guns a side, chaser");
  await expect(spoils).toContainText("no place for the muskets, so they go to the locker");
  await expect(spoils).not.toContainText("Stays in your old boat");
});

for (const [name, width, height, text] of [
  ["1280x720", 1280, 720, 1],
  ["1024x700", 1024, 700, 1],
  ["text-200", 1280, 720, 2],
  ["zoom-200", 640, 360, 1],
] as const)
  test(`deciding about a beaten ship fits from side to side: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const mine = { kind: "brig", hull: 70, gear: ["muskets", "guns", "sails", "hold"] } as const;
    const theirs = { kind: "leviathan", hull: 30, rig: 20, hands: 9 } as const;
    const game = beaten(24, { ...mine, gear: [...mine.gear] }, theirs);
    for (const good of GOOD_IDS) game.ship.hold[good] = 4;
    const [boat] = game.boats;
    for (const good of GOOD_IDS) if (boat) boat.ship.hold[good] = 6;
    await open(page, game, "turn");
    await page.addStyleTag({ content: `:root { font-size: ${16 * text}px !important; }` });
    const spoils = page.getByRole("dialog", { name: /yours to decide about/ });
    for (const way of [/^Loot it/, /^Take the ship/, /^Send it home/]) {
      const radio = spoils.getByRole("radio", { name: way });
      await radio.check();
      await page.screenshot({ path: `shots/spoils-${name}-${way.source.slice(1, 5)}.png` });
      const wide = await spoils.evaluate((el) =>
        [el, ...el.querySelectorAll("*")]
          .filter(
            (e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline",
          )
          .filter((e) => !e.matches(".unseen"))
          .map((e) => e.outerHTML.slice(0, 80)),
      );
      expect(wide).toEqual([]);
      await spoils.locator("button.primary").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `shots/spoils-${name}-${way.source.slice(1, 5)}-end.png` });
    }
  });

test("ships laid up are found from the empire screen, and shown on the chart", async ({ page }) => {
  const { game, port, name } = withYard();
  layUp(game, "brig", {}, { called: "Late Ledger", island: port.island });
  layUp(game, "sloop", {}, { called: "Prudent Offer", how: "coming", ready: ticksIn(2) });
  await open(page, game);
  await page.keyboard.press("KeyT");
  const fleet = page.getByTestId("fleet");
  await expect(page.getByRole("dialog")).toContainText("2 ships laid up.");
  await expect(fleet).toContainText(`Brig, at ${name}`);
  await expect(fleet).toContainText("Sloop, at home");
  await expect(fleet).toContainText("On its way, there in 2 days");
  await page.screenshot({ path: "shots/fleet-empire.png" });
  await press(page, fleet.getByRole("button", { name: "Show it on the chart: Late Ledger" }));
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
});

test("ships laid up at home are found with no islands held", async ({ page }) => {
  const game = richHome();
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  await open(page, game);
  await page.keyboard.press("KeyT");
  await expect(page.getByTestId("fleet")).toContainText("Sloop, at home");
  await press(page, page.getByRole("button", { name: "Show it on the chart: Late Ledger" }));
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
});

test("with a bosun aboard, a ship isn't called short of hands until it is", async ({ page }) => {
  // A cutter wants four, and three with a bosun.
  const game = richHome({ kind: "cutter", hands: 3 });
  await open(page, game);
  await expect(page.getByTestId("short")).toBeVisible();
  game.people = [person("bosun")];
  await reopen(page, game);
  await showFlagship(page);
  await expect(page.getByTestId("crew")).toHaveText("3 hands");
  await expect(page.getByTestId("short")).toHaveCount(0);
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("dialog").getByTestId("short")).toHaveCount(0);
});

test("the last ordinary hand can be landed, and people with names can't", async ({ page }) => {
  test.setTimeout(30_000);
  const { game } = withYard();
  Object.assign(game.ship, { hands: 3 });
  game.people = [person("cook"), person("bosun")];
  await open(page, game);
  await page.keyboard.press("KeyF");
  await turnTo(page, /^The island/);
  const land = page.getByRole("button", { name: /^Land a hand/ });
  await press(page, land);
  await expect(page.getByTestId("garrison")).toContainText("3 hands here");
  await expect(land).toBeFocused();
  await expect(land).toContainText("The rest have names");
  await expect(land).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("garrison")).toContainText("3 hands here");
});

for (const [name, width, height, text] of [
  ["1280x720", 1280, 720, 1],
  ["1024x700", 1024, 700, 1],
  ["text-200", 1280, 720, 2],
  // What the page is told when the browser is zoomed to 200%.
  ["zoom-200", 640, 360, 1],
] as const)
  test(`every page of a harbour fits: ${name}`, async ({ page }) => {
    // Three harbours, every page of each, and every tab of a workshop's.
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await lookRound(page, name, text);
  });

test("a ship laid up abroad that can't get home says so on its button", async ({ page }) => {
  const game = gameAtHome("Gasket Proper");
  const { id } = goAbroad(game, "deep");
  hold(game, id, { buildings: ["harbour"] });
  Object.assign(game.ship, { kind: "sloop", hands: 6 });
  layUp(game, "skiff", {}, { island: id });
  await reopen(page, game);
  await page.keyboard.press("KeyF");
  const laid = page.getByTestId("laid-up");
  const cut = CROSSINGS.cut(2, islandById(game.world, game.home).name);
  await expect(laid.getByRole("button", { name: /^Change to it/ })).toContainText(cut);
  const row = laid.getByRole("row", { name: new RegExp(WATER.name) });
  await expect(row).toHaveText(/Shallow and deep\s*Shallow water only.*worse/);
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/laid-up-cut-off.png" });
});

test("pictures of every hull, near and far, the player's and everybody else's", async ({
  page,
}) => {
  // Many pictures, and a busy computer draws slowly.
  test.slow();
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: true, sail: 0 });
  fillSea(game);
  await reopen(page, game);
  await page.keyboard.press("Space");
  await page.screenshot({ path: "shots/hulls-near.png" });
  for (let i = 0; i < 4; i++) await page.keyboard.press("Minus");
  await page.waitForTimeout(200);
  await page.screenshot({ path: "shots/hulls-mid.png" });
  for (let i = 0; i < 6; i++) await page.keyboard.press("Minus");
  await page.waitForTimeout(200);
  await page.screenshot({ path: "shots/hulls-far.png" });
  for (const kind of HULL_IDS) {
    Object.assign(game.ship, { kind, hands: HULLS[kind].minHands });
    await reopen(page, game);
    await page.keyboard.press("Space");
    await page.screenshot({
      path: `shots/hull-${kind}.png`,
      clip: { x: 480, y: 250, width: 320, height: 300 },
    });
  }
});

/** One of each hull in a row, honest above and pirates below. */
function fillSea(game: Game): void {
  const { x, y } = game.ship;
  HULL_IDS.forEach((kind: HullId, i) => {
    const hands = HULLS[kind].minHands;
    const at = { kind, x: x - 620 + i * 240, heading: 0.4, speed: 40, sail: 2 as const, hands };
    addBoat(game, "trader", { ...at, y: y - 230 }, { name: HULLS[kind].name });
    addBoat(game, "pirate", { ...at, y: y + 230 }, { name: `Bad ${HULLS[kind].name}` });
  });
}
