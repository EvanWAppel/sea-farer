import { expect, type Page, test } from "@playwright/test";
import { officialName } from "../src/app/places";
import { settled } from "../src/bot/powers";
import { HULLS } from "../src/content/hulls";
import {
  ATTACK,
  DEALING,
  ENVOY,
  FLAG,
  OWNED,
  POWER_WORDS,
  VOICES,
} from "../src/content/power-words";
import { NEWS, OPINION, POWER_IDS, POWERS } from "../src/content/powers";
import { PLACE } from "../src/content/text";
import { type Game, obey, step } from "../src/sim/game";
import { powerOf } from "../src/sim/powers";
import { landOf } from "../src/sim/regions";
import { type GameEvent, ticksIn } from "../src/sim/state";
import { agreed, atWar, neighbours } from "../test/helpers/dealings";
import { addBoat } from "../test/helpers/fight";
import { emptyIslands, hold } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { afloat, give } from "../test/helpers/powers";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/powers-${name}.png`, animations: "disabled" });
const screen = (page: Page) => page.getByRole("dialog", { name: POWER_WORDS.title });
const bigText = (page: Page) => page.addStyleTag({ content: ":root { font-size: 32px; }" });

/** A planet a hundred days on, seen all over, with an empire of the player's on it. */
function hundredDays(): Game {
  const game = settled("Trivet Major", 100);
  for (const power of game.powers) agreed(game, power.id, {});
  for (const island of game.world.islands) island.seen = true;
  const home = landOf(game, game.home);
  const near = emptyIslands(game)
    .filter((i) => i.region === home.region)
    .slice(0, 4);
  for (const { id } of near) hold(game, id, { garrison: 3 });
  const [first] = game.holdings;
  const [domain] = game.domains.filter((d) => d.by === "salvage");
  if (!first || !domain) throw new Error("nothing to attack, or nobody to do it");
  first.raid = { lands: game.tick + ticksIn(1.5), strength: 6, by: "salvage" };
  const fleet = { by: "salvage", why: "attack", to: first.island, from: domain.island } as const;
  afloat(game, { ...fleet, left: game.tick - ticksIn(1), lands: game.tick + ticksIn(1.5) });
  game.coin = 600;
  return game;
}

/** Nothing on the page is off the screen, and the page doesn't scroll. */
const isWhole = (page: Page) =>
  page.evaluate(() => {
    const { scrollHeight, scrollWidth } = document.documentElement;
    const dialog = document.querySelector("dialog[open]");
    const box = dialog?.getBoundingClientRect();
    const fits =
      !box ||
      (box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth);
    const wide = [
      ...document.querySelectorAll("dialog[open], dialog[open] .more, dialog[open] .picks"),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.className);
    return { fits, wide, scrolls: scrollHeight > innerHeight || scrollWidth > innerWidth };
  });
const WHOLE = { fits: true, wide: [], scrolls: false };

test("a planet a hundred days on, on the chart and on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, hundredDays());
  await shot(page, "sea");
  await page.keyboard.press("KeyM");
  const legend = page.getByRole("region", { name: "Whose is whose" });
  for (const id of POWER_IDS) await expect(legend).toContainText(POWERS[id].name);
  await page.waitForTimeout(700);
  await shot(page, "chart");
  expect(await isWhole(page)).toEqual(WHOLE);
  await page.keyboard.press("KeyO");
  await expect(screen(page).getByRole("option")).toHaveCount(4);
  await shot(page, "screen");
  expect(await isWhole(page)).toEqual(WHOLE);
  await page.keyboard.press("KeyO");
  await expect(screen(page)).toBeHidden();
});

test("everything still fits with text twice the size", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const game = hundredDays();
  powerOf(game, "bureau").wants = { what: "tribute", coin: 40, until: game.tick + ticksIn(1.5) };
  await open(page, game);
  await bigText(page);
  await shot(page, "big-sea");
  const envoy = await page.getByTestId("envoy").boundingBox();
  expect(envoy && envoy.x >= 0 && envoy.x + envoy.width <= 1280).toBe(true);
  await page.getByRole("button", { name: /^Refuse/ }).click();
  await expect(page.getByTestId("envoy")).toBeHidden();
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(700);
  await shot(page, "big-chart");
  // The sea has more on it than fits at this size, legend or no legend. The legend adds nothing.
  const [tall, without] = await page.evaluate(() => {
    const height = () => document.documentElement.scrollHeight;
    const legend = document.querySelector<HTMLElement>(".legend");
    if (!legend) throw new Error("no legend");
    const all = height();
    legend.style.display = "none";
    const rest = height();
    legend.style.display = "";
    return [all, rest];
  });
  expect(tall).toBe(without);
  await page.keyboard.press("KeyO");
  await shot(page, "big-screen");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
});

test("the chart waits until there is somewhere to draw it", async ({ page }) => {
  await open(page, neighbours());
  const none = await page.addStyleTag({ content: ".sea canvas { height: 0 !important; }" });
  // Long enough for a few frames, which would complain.
  await page.waitForTimeout(300);
  await none.evaluate((style) => (style as HTMLElement).remove());
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.querySelector("canvas")?.height)).toBeGreaterThan(0);
});

test("a gift, a pact and a war, by keyboard alone", async ({ page }) => {
  const game = neighbours();
  powerOf(game, "bureau").view = 58;
  await open(page, game);
  await page.keyboard.press("KeyO");
  const powers = screen(page);
  await expect(powers.getByTestId("power-bureau")).toBeFocused();
  await expect(powers.getByTestId("paper")).toContainText("peace treaty");
  await powers.getByRole("button", { name: /^Give 100 coin/ }).press("Enter");
  await expect(powers.getByTestId("said")).toContainText(VOICES.bureau.thanks);
  await expect(powers.getByTestId("coin-left")).toContainText("900 coin");
  await expect(powers.getByTestId("why")).toContainText("What you gave them");

  await powers.getByRole("button", { name: /^Offer a pact/ }).press("Enter");
  await expect(powers.getByTestId("said")).toContainText(VOICES.bureau.agrees);
  await expect(powers.getByTestId("paper")).toContainText("A pact.");
  await expect(powers.getByRole("button", { name: /^Offer a pact/ })).toBeFocused();
  await shot(page, "pact");

  await powers.getByRole("button", { name: /^Declare war/ }).press("Enter");
  await expect(powers).toContainText(`cheat, and think ${OPINION.breach} points less of you`);
  await expect(powers.getByTestId("paper")).toContainText("A pact.");
  await shot(page, "war-asked");
  await powers.getByRole("button", { name: DEALING.warSure }).press("Enter");
  await expect(powers.getByTestId("paper")).toContainText("War.");
  await expect(powers.getByTestId("power-salvage")).toContainText("Peace");
  await shot(page, "war");
  await page.keyboard.press("Escape");
  await expect(powers).toBeHidden();
});

test("the same by mouse, with a no on the way", async ({ page }) => {
  await open(page, neighbours());
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: POWER_WORDS.open, exact: true }).click();
  const powers = screen(page);
  await powers.getByTestId("power-unmoored").click();
  const pact = powers.getByRole("button", { name: /^Offer a pact/ });
  await expect(pact).toHaveAttribute("aria-disabled", "true");
  await expect(pact).toContainText("They would refuse.");
  await powers.getByRole("button", { name: /^Declare war/ }).click();
  await powers.getByRole("button", { name: DEALING.warKeep }).click();
  await expect(powers.getByTestId("paper")).toContainText("peace treaty");
  await powers.getByRole("tab", { name: POWER_WORDS.pages.news }).click();
  await expect(powers).toContainText("No news has reached you");
  await powers.getByRole("button", { name: /Back to sea/ }).click();
  await expect(powers).toBeHidden();
});

/** Somebody from the Company alongside, for this many more days. */
function visited(days: number): Game {
  const game = neighbours();
  const until = game.tick + Math.round(ticksIn(days));
  powerOf(game, "salvage").wants = { what: "tribute", coin: 20, until };
  return game;
}

test("an envoy answered with a key, while the ship sails on", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, visited(1.5));
  const envoy = page.getByTestId("envoy");
  await expect(envoy).toContainText("An envoy from the Company");
  await expect(envoy).toContainText("20 coin a day");
  await expect(envoy).toContainText(`${OPINION.refused} points less of you`);
  await shot(page, "envoy");
  await page.keyboard.press("KeyY");
  await expect(envoy).toBeHidden();
  await expect(page.locator(".notices")).toContainText(VOICES.salvage.agrees);
});

test("an envoy put aside, found on the screen, and refused there", async ({ page }) => {
  await open(page, visited(1.5));
  await page.getByRole("button", { name: ENVOY.later }).click();
  await expect(page.getByTestId("envoy")).toBeHidden();
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: POWER_WORDS.envoy }).click();
  const powers = screen(page);
  await expect(powers.getByTestId("power-salvage")).toBeFocused();
  await shot(page, "envoy-on-screen");
  // The second click of the two lands on whatever has moved up under it, which is a gift.
  await powers.getByRole("button", { name: /^Refuse/ }).dblclick();
  await expect(powers.getByTestId("envoy")).toBeHidden();
  await expect(powers.getByTestId("why")).toContainText("Turning down their envoy");
  await expect(powers.getByTestId("coin-left")).toContainText("1000 coin");
  // It doesn't last.
  await page.waitForTimeout(450);
  await powers.getByRole("button", { name: /^Give 100 coin/ }).click();
  await expect(powers.getByTestId("coin-left")).toContainText("900 coin");
});

test("an envoy out of sight isn't answered by a key, and is said to be waiting", async ({
  page,
}) => {
  const game = visited(1.5);
  await open(page, game);
  await expect(page.getByRole("status")).toContainText("An envoy from the Company is alongside.");
  // Read out in one line, not as a card full of buttons.
  await expect(page.getByRole("status").getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: ENVOY.later }).press("Enter");
  const powers = page.getByRole("button", { name: POWER_WORDS.envoy });
  await expect(powers).toBeFocused();
  // Until then a key could have been meant for the card that has just gone.
  await page.waitForTimeout(450);
  for (const key of ["KeyY", "KeyN"]) {
    await page.keyboard.press(key);
    await expect(page.getByRole("status")).toContainText(ENVOY.hidden("the Company"));
    await expect(powers).toBeVisible();
  }
});

test("an envoy answered on the screen by key leaves the keyboard beside what is left", async ({
  page,
}) => {
  await open(page, visited(1.5));
  await page.keyboard.press("KeyO");
  const powers = screen(page);
  await powers.getByRole("button", { name: /^Refuse/ }).press("Enter");
  await expect(powers.getByTestId("envoy")).toBeHidden();
  await expect(powers.getByTestId("power")).toBeFocused();
});

test("an envoy answered at sea leaves the keyboard somewhere", async ({ page }) => {
  await open(page, visited(1.5));
  await page.getByRole("button", { name: /^Refuse/ }).press("Enter");
  await expect(page.getByTestId("envoy")).toBeHidden();
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
});

test("the second of two presses on an envoy isn't for what was under it", async ({ page }) => {
  await open(page, visited(1.5));
  // As fast as a double click, without waiting on how busy the machine is.
  const again = await page.evaluate(async (later) => {
    const button = (name: string) =>
      [...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith(name));
    button(later)?.click();
    button("Menu")?.click();
    await new Promise((done) => setTimeout(done, 450));
    const early = document.querySelector("dialog[open]") !== null;
    button("Menu")?.click();
    await new Promise((done) => setTimeout(done, 100));
    return [early, document.querySelector("dialog[open]") !== null];
  }, ENVOY.later);
  expect(again).toEqual([false, true]);
});

test("an envoy never covers the toolbar, whatever the size of the text", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, visited(1.5));
  for (const size of [16, 20, 24, 28, 32]) {
    await page.addStyleTag({ content: `:root { font-size: ${size}px; }` });
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll(".hud header button")]
        .filter((button) => {
          const { x, y, width, height } = button.getBoundingClientRect();
          return !button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        })
        .map((button) => button.textContent),
    );
    expect([size, covered]).toEqual([size, []]);
    const gap = await page.evaluate(() => {
      const box = (at: string) => document.querySelector(at)?.getBoundingClientRect();
      const envoy = box(".notices .envoy");
      return {
        above: (envoy?.top ?? 0) - (box(".hud header nav")?.bottom ?? 0),
        below: innerHeight - (envoy?.bottom ?? 0),
      };
    });
    expect(gap.above).toBeGreaterThanOrEqual(0);
    expect(gap.below).toBeGreaterThanOrEqual(0);
    await shot(page, `envoy-${size}px`);
  }
});

test("in the player's own colours, the page and the opinion can still be told", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, neighbours());
  await page.keyboard.press("KeyO");
  const colour = (at: string) =>
    screen(page)
      .locator(at)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await colour('[role="tab"][aria-selected="true"]')).not.toBe(
    await colour('[role="tab"][aria-selected="false"]'),
  );
  // Chosen or not, a power in the list has to be readable.
  for (const at of [
    '[role="option"][aria-selected="true"]',
    '[role="tab"][aria-selected="true"]',
  ]) {
    const [text, back] = await screen(page)
      .locator(at)
      .evaluate((el) => {
        const { color, backgroundColor } = getComputedStyle(el);
        const light = (c: string) =>
          (c.match(/[\d.]+/g) ?? []).slice(0, 3).reduce((sum, n) => sum + Number(n), 0);
        return [light(color), light(backgroundColor)] as const;
      });
    expect(Math.abs(text - back)).toBeGreaterThan(250);
  }
  // The bar itself is see-through, so what it is on is what shows.
  const [filled, notch] = [await colour(".opinion .filled"), await colour(".opinion i")];
  const behind = await screen(page).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(new Set([filled, notch, behind]).size).toBe(3);
  await shot(page, "forced-colours");
});

test("coming up to an island of a power's, the card says whose it is", async ({ page }) => {
  const game = neighbours(0);
  const ports = new Set(game.world.ports.map((p) => p.island));
  const theirs = game.domains.find((d) => d.by === "bureau" && !ports.has(d.island));
  if (!theirs) throw new Error("the Bureau has only ports");
  game.world.sites = [];
  const land = landOf(game, theirs.island);
  land.seen = true;
  const off = { x: land.x + land.reach + 40, y: land.y, anchored: false, sail: 0, speed: 0 };
  Object.assign(game.ship, off);
  await open(page, game);
  await expect(page.locator(".here")).toContainText(OWNED.island("the Bureau"));
  await expect(page.locator(".here")).toContainText(OWNED.anchor);
  await shot(page, "coming-up");
});

test("the empire's screen says whose attack it is", async ({ page }) => {
  const game = hundredDays();
  await open(page, game);
  await page.keyboard.press("KeyT");
  const empire = page.getByRole("dialog");
  await empire
    .getByRole("option", {
      name: new RegExp(officialName(game, game.holdings[0]?.island as number)),
    })
    .click();
  await expect(empire).toContainText(ATTACK.title("the Company"));
  await expect(empire).not.toContainText("Raiders");
  await shot(page, "empire-attack");
});

test("an envoy ignored goes home, and it is written down", async ({ page }) => {
  await open(page, visited(0.004));
  await expect(page.locator(".notices")).toContainText("gone home without an answer");
  await expect(page.getByTestId("envoy")).toBeHidden();
  await page.keyboard.press("KeyO");
  await screen(page).getByTestId("power-salvage").click();
  await expect(screen(page).getByTestId("why")).toContainText(
    "Leaving their envoy without an answer",
  );
  await screen(page).getByRole("tab", { name: POWER_WORDS.pages.news }).click();
  const gone = { hasText: "gone home without an answer" };
  await expect(screen(page).getByTestId("heard").filter(gone)).toHaveCount(1);
  await shot(page, "news");
});

/** At anchor in a port of the Bureau's, armed, with nothing to gather beside it. */
function theirPort() {
  const { game, port } = gameInPort();
  game.world.sites = [];
  give(game, "bureau", port.island, 0.2);
  landOf(game, port.island).seen = true;
  Object.assign(game.ship, { kind: "frigate", hands: 34, gear: ["muskets", "guns", "guns"] });
  return { game, name: officialName(game, port.island) };
}

test("taking an island from a power is asked twice, and is a war", async ({ page }) => {
  const { game, name } = theirPort();
  await open(page, game);
  await expect(page.getByRole("region", { name })).toContainText("The Bureau holds this.");
  await shot(page, "their-port");
  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog", { name: `Claiming ${name}` });
  await expect(claim).toContainText("so it means war");
  await claim.getByRole("button", { name: `Take ${name} by force` }).click();
  await expect(claim).toContainText("War with the Bureau.");
  await shot(page, "claim-asked");
  await claim.getByRole("button", { name: "Attack it anyway" }).click();
  await expect(page.getByTestId("turn")).toBeVisible();
  await expect(
    page.getByText("The Bureau has sent out whoever was guarding the place."),
  ).toBeVisible();
});

test("a port closed by a war says why, and lets nobody ashore", async ({ page }) => {
  const { game, name } = theirPort();
  atWar(game, "bureau");
  await open(page, game);
  await expect(page.getByRole("region", { name })).toContainText("you are at war");
  await shot(page, "shut-port");
  await page.keyboard.press("KeyF");
  await expect(page.locator(".notices")).toContainText(OWNED.refused("the Bureau"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("tribute and a truce say when they end", async ({ page }) => {
  const game = neighbours();
  const until = game.tick + ticksIn(4);
  agreed(game, "bureau", { kind: "truce", until });
  agreed(game, "salvage", { tribute: { by: "you", coin: 9, until } });
  await open(page, game);
  await page.keyboard.press("KeyO");
  await expect(screen(page).getByTestId("paper")).toContainText("another 4 days");
  await page.keyboard.press("ArrowDown");
  await expect(screen(page).getByTestId("paper")).toContainText("You pay them 9 coin a day");
});

/** Out at sea, stopped and armed, with a boat of the Bureau's in reach. */
function besideBureau(kind: "trader" | "patrol" = "trader") {
  const game = neighbours();
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 0, speed: 0 });
  const boat = addBoat(game, kind, { speed: 0, sail: 0, anchored: true }, { flag: "bureau" });
  Object.assign(boat.ship.hold, { ore: 9, provisions: 5 });
  return { game, boat };
}

test("a flagged boat: whose it is, and what laying hands on it would cost", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const { game, boat } = besideBureau();
  await open(page, game);
  const card = page.getByRole("region", { name: boat.name });
  await expect(card.getByTestId("flag")).toHaveText(FLAG.sails("the Bureau"));
  await expect(card.getByTestId("flag")).toBeVisible();
  await shot(page, "boat-card");
  await page.keyboard.press("KeyH");
  const dialog = page.getByRole("dialog", { name: boat.name });
  await expect(dialog.getByTestId("flag")).toHaveText(FLAG.sails("the Bureau"));
  await expect(dialog.getByRole("button", { name: "Trade" })).toBeFocused();
  const attack = dialog.getByRole("button", { name: /^Attack/ });
  await expect(attack).toContainText(FLAG.cost("the Bureau", OPINION.attacked));
  await expect(dialog.getByRole("button", { name: /^Demand/ })).toContainText(
    FLAG.costIf("the Bureau", OPINION.robbed),
  );
  await shot(page, "meeting");
  expect(await isWhole(page)).toEqual(WHOLE);
  await bigText(page);
  await shot(page, "big-meeting");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
  await attack.press("Enter");
  await expect(page.getByTestId("turn")).toBeVisible();
});

test("a trader of the other side's, in a war, which won't trade", async ({ page }) => {
  const { game, boat } = besideBureau();
  atWar(game, "bureau");
  await open(page, game);
  await page.getByRole("button", { name: /^Hail/ }).click();
  const dialog = page.getByRole("dialog", { name: boat.name });
  await expect(dialog.getByTestId("flag")).toHaveText(FLAG.war("the Bureau"));
  const trade = dialog.getByRole("button", { name: /^Trade/ });
  await expect(trade).toBeDisabled();
  await expect(dialog.getByRole("button", { name: /^Talk/ })).toBeFocused();
  await trade.click({ force: true });
  await expect(dialog.getByRole("region", { name: "Them" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Attack/ })).toContainText(
    FLAG.free("the Bureau"),
  );
  await shot(page, "meeting-war");
});

test("a patrol in a war opens fire, and the fight says whose it is and why", async ({ page }) => {
  const { game, boat } = besideBureau("patrol");
  atWar(game, "bureau");
  // It has to like its chances.
  Object.assign(boat.ship, { kind: "sloop", hands: 14, gear: ["muskets", "guns"] });
  boat.mood = "chasing";
  await open(page, game, "turn");
  await expect(page.getByTestId("said")).toContainText(ATTACK.patrol("the Bureau"));
  await shot(page, "patrol");
});

/** Anchored in a port where the gardens have failed. */
function blighted() {
  const { game, port } = gameInPort();
  port.news = { what: "blight", good: "fibre", times: 1.8, until: game.tick + ticksIn(3) };
  game.coin = 200;
  return game;
}

test("a port with news says what, which good, which way and for how long", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, blighted());
  await page.keyboard.press("KeyF");
  const market = page.getByRole("region", { name: "Market" });
  const news = market.getByTestId("news");
  for (const part of [NEWS.blight.about, "Fibre is dearer", "about 3 days"])
    await expect(news).toContainText(part);
  await expect(market.getByRole("row", { name: /^Fibre/ })).toContainText("risen");
  await expect(market.getByText(/^(risen|fallen)$/)).toHaveCount(1);
  await shot(page, "news");
  expect(await isWhole(page)).toEqual(WHOLE);
  await bigText(page);
  await shot(page, "big-news");
  expect(await isWhole(page)).toMatchObject({ fits: true, wide: [] });
});

/** The same game with its luck set so that this is what comes of it. */
function lucky(game: Game, happens: (game: Game) => GameEvent[], is: (e: GameEvent) => boolean) {
  for (let s = 0; s < 1000; s++)
    if (happens(structuredClone({ ...game, rng: { s } })).some(is)) return { ...game, rng: { s } };
  throw new Error("no luck will do it");
}

/** Stopped at sea off a port the player has been to. */
function offPort() {
  // Nothing to raid, or word of that would come first.
  const game = neighbours(0);
  const [port] = game.world.ports;
  if (!port) throw new Error("no ports");
  const land = landOf(game, port.island);
  land.seen = true;
  Object.assign(game.ship, { x: land.x, y: land.y + land.reach + 500, anchored: false, sail: 0 });
  // At home in deep water, or warnings about the hull would come first.
  Object.assign(game.ship, { speed: 0, kind: "frigate", hands: HULLS.frigate.minHands });
  return { game, port, land };
}

test("news of a port, heard at sea, names it and is on the page", async ({ page }) => {
  const { game, port, land } = offPort();
  // Just before the next round of news.
  game.tick = Math.ceil(game.tick / ticksIn(0.25)) * ticksIn(0.25) + ticksIn(0.25) - 20;
  // As it will be on the page, or its luck would run differently.
  game.nextEvent = game.tick + ticksIn(6);
  const here = (e: GameEvent) => e.type === "port-news" && e.island === port.island;
  const soon = (g: Game) => Array.from({ length: 40 }, () => step(g, [])).flat();
  await open(page, lucky(game, soon, here));
  await expect(page.getByText(`Word from ${PLACE.charted(land.nick, land.name)}:`)).toBeVisible();
  await shot(page, "port-news");
  await page.keyboard.press("KeyO");
  await screen(page).getByRole("tab", { name: POWER_WORDS.pages.news }).click();
  await expect(screen(page).getByTestId("heard").first()).toContainText(land.name);
});

test("a trader with news of a port names it", async ({ page }) => {
  const { game, port, land } = offPort();
  for (const other of game.world.ports) delete other.news;
  port.news = { what: "wreck", good: "metal", times: 0.5, until: game.tick + ticksIn(3) };
  game.meeting = {
    boat: addBoat(game, "trader", { speed: 0, sail: 0 }).id,
    by: "you",
    toll: null,
    talked: false,
    demanded: false,
  };
  const talk = (g: Game) => obey(g, { type: "talk" });
  await open(
    page,
    lucky(game, talk, (e) => e.type === "gossip" && e.news !== undefined),
  );
  await page.getByRole("button", { name: /^Talk/ }).click();
  await expect(page.getByTestId("said")).toContainText(
    `They were at ${PLACE.charted(land.nick, land.name)} lately.`,
  );
  await expect(page.getByTestId("said")).toContainText(
    "made metal cheap there, so it's a good place to buy",
  );
});
