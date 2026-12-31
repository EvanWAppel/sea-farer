import { expect, type Page, test } from "@playwright/test";
import { officialName, officialRegion } from "../src/app/places";
import {
  AT_SEA,
  CAPTAIN_WORDS,
  COMMAND,
  HIRING,
  OFFER,
  ORDERING,
} from "../src/content/captain-words";
import { inside } from "../src/content/empire-words";
import type { Game } from "../src/sim/game";
import { dist } from "../src/sim/geometry";
import { powerOf } from "../src/sim/powers";
import { landOf, regionOf } from "../src/sim/regions";
import { type Captain, ticksIn } from "../src/sim/state";
import { alongside } from "../test/helpers/captains";
import { atWar, neighbours } from "../test/helpers/dealings";
import { layUp } from "../test/helpers/fleet";
import { anchorHome } from "../test/helpers/game";
import { gameInPort } from "../test/helpers/ports";
import { archipelago, commission } from "../test/helpers/routes";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/captains-${name}.png`, animations: "disabled" });
const screen = (page: Page) => page.getByRole("dialog", { name: CAPTAIN_WORDS.title });
const notices = (page: Page) => page.locator(".notices");
/** What takes the place of something just pressed can't be pressed at once. */
const settled = (page: Page) => page.waitForTimeout(450);
const bigText = (page: Page) => page.addStyleTag({ content: ":root { font-size: 32px; }" });

/** Nothing on the page is off the screen, and nothing in a dialog is too wide for its place. */
const isWhole = (page: Page) =>
  page.evaluate(() => {
    const { scrollHeight, scrollWidth } = document.documentElement;
    const box = document.querySelector("dialog[open]")?.getBoundingClientRect();
    const fits =
      !box ||
      (box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth);
    const wide = [
      ...document.querySelectorAll(
        "dialog[open], dialog[open] .more, dialog[open] .picks, dialog[open] .page > *",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.className);
    return { fits, wide, scrolls: scrollHeight > innerHeight || scrollWidth > innerWidth };
  });
const WHOLE = { fits: true, wide: [], scrolls: false };

/** Home, a few islands of the player's, and three captains doing different things. */
function threeCaptains(): Game {
  const game = neighbours(5);
  anchorHome(game);
  for (const island of game.world.islands) island.seen = true;
  const [a, b, c] = game.holdings as [Held, Held, Held];
  game.stores.provisions = 60;
  game.stores.timber = 40;
  [a, b, c].forEach((h, i) => {
    h.stores.provisions = [9, 1, 14][i] ?? 0;
  });
  const armed = { hands: 9, gear: ["muskets" as const] };
  // Far enough off for the route to be seen on the whole chart, and not the middle, which nobody can hold.
  const home = landOf(game, game.home);
  const isTaken = (id: number) => [...game.domains, ...game.holdings].some((d) => d.island === id);
  const [far] = game.world.islands
    .filter((i) => i.region !== home.region && !isTaken(i.id))
    .filter((i) => game.world.regions[i.region]?.ring === "rim")
    .sort((a, b) => dist(a, home) - dist(b, home));
  if (!far) throw new Error("nowhere is far enough");
  a.island = far.id;
  const run = { kind: "supply", from: game.home, to: a.island } as const;
  const sailing = {
    from: game.home,
    left: game.tick - ticksIn(0.2),
    lands: game.tick + ticksIn(0.3),
  };
  commission(game, a.island, {
    name: "Ada Quill",
    habit: "packs",
    called: "Late Ledger",
    order: run,
    leg: sailing,
  });
  const patrol = { kind: "patrol", region: regionOf(game, c.island) } as const;
  const sloop = { ...armed, kind: "sloop" as const, hull: 71 };
  const bo = { name: "Bo Marl", habit: "grand", called: "Civil Apology", order: patrol } as const;
  commission(game, c.island, { ...bo, loyalty: 31, owed: 9 }, sloop);
  const cass = { name: "Cass Wren", habit: "duels", called: "Small Beer" } as const;
  commission(game, game.home, { ...cass, loyalty: 24 }, armed);
  layUp(game, "brig", { hands: 4 }, { called: "Prudent Offer" });
  layUp(game, "skiff", {}, { called: "Minor Point" });
  return game;
}
type Held = Game["holdings"][number];
const only = (game: Game) => game.captains[0] as Captain;

test("three captains and a route, on the screen, on the chart and on the islands", async ({
  page,
}) => {
  test.slow();
  const game = threeCaptains();
  atWar(game, "salvage");
  await open(page, game);
  await shot(page, "sea");
  await page.keyboard.press("KeyK");
  const captains = screen(page);
  await expect(captains.getByRole("option")).toHaveCount(3);
  await expect(captains.getByTestId("fact-orders")).toContainText("Supply run, home to");
  await expect(captains.getByTestId("fact-where")).toContainText("On the way to");
  await shot(page, "screen");
  expect(await isWhole(page)).toEqual(WHOLE);
  await page.keyboard.press("ArrowDown");
  await expect(captains.getByTestId("mood")).toContainText("Unhappy");
  await shot(page, "unhappy");
  await page.keyboard.press("ArrowDown");
  await shot(page, "idle");
  await page.keyboard.press("KeyK");
  await expect(captains).toBeHidden();

  await page.keyboard.press("KeyM");
  await expect(page.getByRole("region", { name: "Whose is whose" })).toContainText("A supply run");
  await page.waitForTimeout(700);
  await shot(page, "chart");
  expect(await isWhole(page)).toEqual(WHOLE);
  await page.keyboard.press("KeyT");
  const empire = page.getByRole("dialog", { name: "Your islands" });
  const name = officialName(game, game.holdings[0]?.island ?? 0);
  await empire.getByRole("option", { name }).click();
  await expect(empire.getByTestId("callers")).toContainText("Ada Quill brings supplies from home");
  await shot(page, "empire");
});

test("everything still fits with text twice the size", async ({ page }) => {
  const game = threeCaptains();
  const cass = game.captains[2] as Captain;
  cass.loyalty = 10;
  cass.offer = { by: "bureau", coin: 60, until: game.tick + ticksIn(1.4) };
  await open(page, game);
  await bigText(page);
  await shot(page, "big-sea");
  const offer = await page.getByTestId("offer").boundingBox();
  expect(offer && offer.x >= 0 && offer.x + offer.width <= 1280).toBe(true);
  await page.keyboard.press("KeyK");
  await shot(page, "big-screen");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
  await page.getByRole("button", { name: /^Supply run/ }).click();
  await shot(page, "big-supply");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
});

/** In somebody else's port, with a brig laid up and somebody who wants it. */
function applying(): Game {
  const { game, port } = gameInPort();
  port.bridge = { captain: { name: "Dov Pike", habit: "grand" }, until: ticksIn(9) };
  game.coin = 300;
  layUp(game, "brig", { hands: 5 }, { called: "Late Ledger" });
  layUp(game, "sloop", {}, { called: "Slow Reply", how: "coming", ready: ticksIn(3) });
  return game;
}

test("a captain hired in port, by keyboard alone", async ({ page }) => {
  await open(page, applying());
  await page.keyboard.press("KeyF");
  const tab = page.getByRole("tab", { name: /Crew/ });
  await expect(tab).toContainText("a captain is looking");
  await page.getByRole("tab").first().focus();
  await page.keyboard.press("ArrowRight");
  const bridge = page.getByTestId("bridge");
  await expect(bridge).toContainText("Dov Pike");
  await expect(bridge).toContainText("Has a uniform");
  await shot(page, "hiring");
  expect(await isWhole(page)).toEqual(WHOLE);
  const slow = bridge.getByRole("button", { name: /Slow Reply/ });
  await expect(slow).toHaveAttribute("aria-disabled", "true");
  await expect(slow).toContainText("It isn't ready");
  await bridge.getByRole("button", { name: /Late Ledger/ }).press("Enter");
  await expect(page.getByTestId("said")).toContainText("Dov Pike has the Late Ledger");
  await expect(bridge).toContainText("Nobody here is looking for a ship");
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyK");
  await expect(screen(page).getByTestId("fact-ship")).toContainText("Late Ledger, a brig");
});

test("hiring still fits with text twice the size", async ({ page }) => {
  await open(page, applying());
  await bigText(page);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: /Crew/ }).click();
  await shot(page, "big-hiring");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
});

/** Two hungry islands, one of them a short way from home, and a captain at home. */
function hungry(): { game: Game; near: string } {
  const { game, holdings } = archipelago(2);
  anchorHome(game);
  const [near, far] = holdings as [Held, Held];
  near.stores.provisions = 1;
  far.stores.provisions = 9;
  game.stores.provisions = 80;
  // Or the crew would stop the hurry to say so.
  game.ship.hold.provisions = 20;
  const home = landOf(game, game.home);
  const land = landOf(game, near.island);
  Object.assign(land, { x: home.x + home.reach + land.reach + 60, y: home.y, seen: true });
  commission(game, game.home, { name: "Ada Quill" });
  return { game, near: land.name };
}

test("a supply run ordered in a few keys, and carried out", async ({ page }) => {
  // It is a tenth of a day each way, and a busy computer plays slowly.
  test.slow();
  const { game, near } = hungry();
  await open(page, game);
  await page.keyboard.press("KeyK");
  const captains = screen(page);
  const supply = captains.getByRole("button", { name: /^Supply run/ });
  await expect(supply).toContainText(`${near} needs food most`);
  // From the list, past the page itself, and there it is.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(supply).toBeFocused();
  await page.keyboard.press("Enter");
  const go = captains.getByRole("button", { name: `Carry from home to ${near}` });
  await expect(go).toBeFocused();
  await shot(page, "supply");
  expect(await isWhole(page)).toEqual(WHOLE);
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(captains.getByTestId("said")).toContainText("Ada Quill has your letter");
  await expect(supply).toBeFocused();
  await expect(supply).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyK");

  const food = async () => {
    // News of anything else slows the clock again.
    await page.keyboard.press("Digit3");
    await page.waitForTimeout(1200);
    await page.keyboard.press("KeyT");
    const empire = page.getByRole("dialog", { name: "Your islands" });
    await empire.getByRole("option", { name: near }).click();
    const says = await empire.getByTestId("island-food").textContent();
    await page.keyboard.press("KeyT");
    return Number.parseFloat(says ?? "");
  };
  await expect.poll(food, { timeout: 40_000, intervals: [100] }).toBeGreaterThan(4);
});

test("the other end of a run picked by mouse, and turned round", async ({ page }) => {
  const { game } = hungry();
  const far = game.holdings[1]?.island ?? 0;
  await open(page, game);
  await page.getByRole("button", { name: CAPTAIN_WORDS.openIdle(1) }).click();
  const captains = screen(page);
  await captains.getByRole("button", { name: /^Supply run/ }).click();
  await settled(page);
  await captains.getByTestId(`to-${far}`).click();
  const name = inside(officialName(game, far));
  await expect(captains.getByRole("button", { name: `Carry from home to ${name}` })).toBeVisible();
  await captains.getByTestId(`from-${far}`).click();
  await captains.getByRole("button", { name: `Carry from ${name} to home` }).click();
  await expect(captains.getByTestId("fact-orders")).toContainText(`Supply run, ${name} to home`);
  await settled(page);
  await captains.getByRole("button", { name: /^Nothing for now/ }).click();
  await expect(captains.getByTestId("fact-orders")).toContainText(CAPTAIN_WORDS.idle);
});

test("a patrol over a region with a raid on its way, and a raid of the player's own", async ({
  page,
}) => {
  const game = neighbours(4);
  anchorHome(game);
  const [first] = game.holdings;
  if (!first) throw new Error("nothing to defend");
  first.raid = { lands: game.tick + ticksIn(1.4), strength: 6 };
  commission(game, game.home, { name: "Bo Marl" }, { kind: "sloop", hands: 9, gear: ["muskets"] });
  atWar(game, "salvage");
  await open(page, game);
  await page.keyboard.press("KeyK");
  const captains = screen(page);
  await captains.getByRole("button", { name: /^Patrol/ }).press("Enter");
  // As it is in the middle of a sentence: "the Damp Quarter".
  const region = inside(officialRegion(game, regionOf(game, first.island)));
  const go = captains.getByRole("button", { name: `Patrol ${region}` });
  await expect(go).toContainText(`${officialName(game, first.island)} would hold off its raid`);
  await shot(page, "patrol");
  await settled(page);
  await go.press("Enter");
  await expect(captains.getByTestId("fact-orders")).toContainText(`Patrol, ${region}`);
  await settled(page);
  await captains.getByRole("button", { name: /^Raiding/ }).press("Enter");
  const raid = captains.getByRole("button", { name: /^Raid the Company/ });
  await expect(raid).toContainText(/\d+% that they win, and \d+ coin if they do/);
  await shot(page, "raid");
  await settled(page);
  await captains.getByRole("button", { name: ORDERING.never }).press("Enter");
  await expect(captains.getByTestId("fact-orders")).toContainText(`Patrol, ${region}`);
});

/** One captain at home that a power would like, with this many days to answer. */
function wanted(days: number): Game {
  const game = neighbours();
  anchorHome(game);
  const captain = commission(game, game.home, { name: "Cass Wren", loyalty: 5, called: "Ship" });
  captain.offer = { by: "bureau", coin: 60, until: game.tick + Math.round(ticksIn(days)) };
  return game;
}

test("an offer matched with a key", async ({ page }) => {
  await open(page, wanted(1.5));
  const offer = page.getByTestId("offer");
  await expect(offer).toContainText("The Bureau would like Cass Wren");
  await shot(page, "offer");
  await page.keyboard.press("KeyY");
  await expect(offer).toBeHidden();
  await expect(notices(page)).toContainText("Cass Wren is staying");
});

test("an offer isn't answered by whatever was meant for the envoy before it", async ({ page }) => {
  const game = wanted(1.5);
  const until = game.tick + Math.round(ticksIn(1.5));
  powerOf(game, "salvage").terms.kind = "neutral";
  powerOf(game, "salvage").wants = { what: "tribute", coin: 20, until };
  await open(page, game);
  await expect(page.getByTestId("envoy")).toBeVisible();
  await expect(page.getByTestId("offer")).toBeHidden();
  const press = () => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyY" }));
  await page.evaluate(`(${press})(); (${press})();`);
  const offer = page.getByTestId("offer");
  await expect(offer).toBeVisible();
  await expect(page.getByTestId("envoy")).toBeHidden();
  // The card isn't read out whole, buttons and all, each time it changes.
  await expect(page.getByRole("status")).toContainText("The Bureau would like Cass Wren.");
  await expect(page.getByRole("status").getByRole("button")).toHaveCount(0);
  await page.waitForTimeout(450);
  await expect(offer).toBeVisible();
  await page.getByRole("button", { name: OFFER.later }).press("Enter");
  await expect(offer).toBeHidden();
  await expect(page.getByRole("button", { name: CAPTAIN_WORDS.openOffer })).toBeFocused();
  await settled(page);
  await page.keyboard.press("KeyY");
  await expect(notices(page)).toContainText(OFFER.hidden);
});

test("pausing by mouse works while a card settles, and a second Enter doesn't press the toolbar", async ({
  page,
}) => {
  await open(page, wanted(1.5));
  await settled(page);
  const on = (id: string) => page.getByTestId("offer").getByRole("button", { name: id });
  await on(OFFER.later).focus();
  // Pressed with a key, a button clicks with no mouse in it. The second goes to whatever has the focus.
  await page.evaluate(() => {
    const press = () => (document.activeElement as HTMLElement).click();
    press();
    return new Promise<void>((done) =>
      requestAnimationFrame(() => {
        press();
        const pause = document.querySelector<HTMLElement>("[data-testid=pause]");
        pause?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        done();
      }),
    );
  });
  await expect(page.getByTestId("offer")).toBeHidden();
  await expect(screen(page)).toBeHidden();
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "true");
});

test("an offer put aside is still on the screen, and one ignored is taken", async ({ page }) => {
  // The offer has to run out, and a busy computer plays slowly.
  test.slow();
  await open(page, wanted(0.012));
  await page.keyboard.press("KeyN");
  await expect(page.getByTestId("offer")).toBeHidden();
  await settled(page);
  await page.getByRole("button", { name: CAPTAIN_WORDS.openOffer }).click();
  const captains = screen(page);
  await expect(captains.getByTestId("offer")).toContainText("60 coin");
  await expect(captains.getByRole("button", { name: OFFER.match })).toBeVisible();
  await shot(page, "offer-on-screen");
  await page.keyboard.press("Escape");
  await expect(captains).toBeHidden();
  await page.keyboard.press("Digit3");
  await expect(notices(page)).toContainText("Cass Wren has gone over to the Bureau", {
    timeout: 20_000,
  });
  await shot(page, "gone");
});

test("a bigger ship, a smaller one asked twice, and paid off", async ({ page }) => {
  const game = neighbours();
  anchorHome(game);
  commission(game, game.home, { name: "Ada Quill", called: "Late Ledger", owed: 5 });
  layUp(game, "brig", { hands: 9 }, { called: "Prudent Offer" });
  await open(page, game);
  await page.keyboard.press("KeyK");
  const captains = screen(page);
  const ship = captains.getByTestId("fact-ship");
  await expect(captains.getByRole("button", { name: /Prudent Offer/ })).toContainText("Costs");
  await captains.getByRole("button", { name: /^Move them to the Prudent Offer/ }).press("Enter");
  await expect(ship).toContainText("Prudent Offer, a brig");
  await expect(captains.getByTestId("captain")).toBeFocused();
  // The second half of a double click would have been for the last ship.
  await page.waitForTimeout(450);
  await captains.getByRole("button", { name: /^Move them to the Late Ledger/ }).press("Enter");
  await expect(captains.getByRole("button", { name: COMMAND.smallerKeep })).toBeFocused();
  await shot(page, "demotion");
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(ship).toContainText("Prudent Offer, a brig");
  await settled(page);
  await captains.getByRole("button", { name: /^Pay them off/ }).press("Enter");
  await settled(page);
  await captains.getByRole("button", { name: COMMAND.payOffSure }).press("Enter");
  await expect(captains).toContainText("Ada Quill has been paid off");
  await expect(captains).toContainText(CAPTAIN_WORDS.none);
  await shot(page, "nobody");
});

test("somebody who has had enough can be told nothing, and says so", async ({ page }) => {
  const game = neighbours();
  anchorHome(game);
  const to = game.holdings[0]?.island ?? 0;
  const leg = { from: game.home, left: game.tick, lands: game.tick + ticksIn(1) };
  commission(game, to, { name: "Cass Wren", loyalty: 0, leg });
  await open(page, game);
  await page.keyboard.press("KeyK");
  const orders = screen(page).getByRole("region", { name: ORDERING.title });
  await expect(orders).toContainText("They have had enough of you");
  await expect(orders.getByRole("button")).toHaveCount(5);
  await expect(orders.locator("button:not([aria-disabled=true])")).toHaveCount(0);
  await expect(orders.locator("[aria-pressed=true]")).toHaveCount(0);
  await orders.getByRole("button", { name: /^Supply run/ }).press("Enter");
  await expect(orders).toContainText(ORDERING.title);
  await shot(page, "enough");
});

test("a captain met at sea is friendly, and can be told something else", async ({ page }) => {
  const game = neighbours();
  const { ship } = game;
  Object.assign(ship, { x: ship.x + 1800, anchored: true, sail: 0, speed: 0 });
  game.ship.hold.provisions = 30;
  const captain = commission(game, game.home, {
    name: "Ada Quill",
    called: "Late Ledger",
    order: { kind: "escort" },
  });
  alongside(game, captain, -130, 60);
  await open(page, game);
  await expect(page.getByRole("region", { name: "Ada Quill" })).toContainText(
    "One of yours, in the Late Ledger",
  );
  await shot(page, "alongside");
  await page.keyboard.press("KeyH");
  const meeting = page.getByRole("dialog", { name: "Ada Quill" });
  await expect(meeting.getByTestId("looks")).toHaveText(AT_SEA.looks);
  await expect(meeting.getByRole("button", { name: /Attack|Demand/ })).toHaveCount(0);
  await meeting.getByRole("button", { name: /^Talk/ }).press("Enter");
  await shot(page, "meeting");
  await meeting.getByRole("button", { name: AT_SEA.orders }).press("Enter");
  await expect(meeting).toBeHidden();
  await expect(screen(page).getByTestId(`captain-${only(game).id}`)).toBeFocused();
});

test("nobody is mentioned before there could be a captain", async ({ page }) => {
  await open(page, gameInPort().game);
  await expect(page.getByRole("button", { name: CAPTAIN_WORDS.open })).toHaveCount(0);
  await page.keyboard.press("KeyK");
  await expect(notices(page)).toContainText("Hold 3 islands");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: /Crew/ }).click();
  await expect(page.getByText(HIRING.title)).toHaveCount(0);
});

test("a crewed ship takes timber out and ore home", async ({ page }) => {
  const { game, near } = hungry();
  await open(page, game);
  await page.keyboard.press("KeyK");
  const captains = screen(page);
  await settled(page);
  await captains.getByRole("button", { name: /^Supply run/ }).click();
  await captains.getByLabel("Choose cargo").check();
  await captains.getByLabel("Outward 1").selectOption("timber");
  await captains.getByLabel("Return 1").selectOption("ore");
  await settled(page);
  await captains
    .getByRole("button", { name: new RegExp(`Carry from home to ${inside(near)}`) })
    .click();
  await expect(captains.getByTestId("fact-orders")).toContainText("Timber");
  await expect(captains.getByTestId("fact-orders")).toContainText("Ore");
});
