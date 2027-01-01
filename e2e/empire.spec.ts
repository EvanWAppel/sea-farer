import { expect, type Page, test } from "@playwright/test";
import { officialName } from "../src/app/places";
import { ASHORE, CLAIMING, SENT_WORDS } from "../src/content/empire-words";
import { GOOD_IDS } from "../src/content/goods";
import { CLAIM } from "../src/content/holdings";
import { HULLS } from "../src/content/hulls";
import { NOTICE } from "../src/content/text";
import { DISC } from "../src/content/tuning";
import { windAt } from "../src/sim/fields";
import { type Game, newGame, secondsOf, step } from "../src/sim/game";
import { dist, polar, TAU, type Vec } from "../src/sim/geometry";
import { regionOf } from "../src/sim/regions";
import { seedRng } from "../src/sim/rng";
import { ticksIn } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { goAbroad } from "../test/helpers/deeps";
import { empireOf } from "../test/helpers/empire";
import { anchorBy, anchorClear, noPowers } from "../test/helpers/game";
import { bringAlongside, emptyIslands, hold } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { hurry, open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const SIZES = [
  [1280, 800],
  [1024, 700],
] as const;
const notices = (page: Page) => page.locator(".notices");
const picked = (page: Page) => page.getByTestId("picked");

/** Start again on another game. The page asks before replacing a saved one, so there mustn't be one. */
async function reopen(page: Page, game: Game) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await open(page, game);
}

/** At anchor beside an empty island, clear of its sites, carrying what an outpost and a storehouse take. */
function readyToClaim() {
  const game = newGame("Gasket Proper");
  const island = emptyIslands(game).find((i) => anchorClear(game, i));
  if (!island) throw new Error("no island with a side clear of its sites");
  island.seen = true;
  const { planks, canvas, provisions } = CLAIM.outpost;
  Object.assign(game.ship.hold, { canvas, metal: 6 });
  Object.assign(game.ship.hold, { planks: (planks ?? 0) + 18, provisions: (provisions ?? 0) + 6 });
  return { game, island };
}

test("claim an outpost, build there, land a hand and see it in the empire, by keyboard alone", async ({
  page,
}) => {
  const { game, island } = readyToClaim();
  await open(page, game);
  await expect(page.getByTestId("empire")).toBeHidden();
  await expect(page.getByRole("region", { name: island.name })).toContainText("and you could");

  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog", { name: `Claiming ${island.name}` });
  await expect(claim).toContainText("6 planks, 3 canvas and 4 provisions, and one hand who stays");
  await page.keyboard.press("Tab");
  await expect(claim.getByRole("button", { name: /^Found an outpost/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(claim).toBeHidden();
  // The log's, so it is the crew's name for the place.
  await expect(notices(page)).toContainText(`${island.nick} is yours.`);
  await expect(page.getByTestId("empire")).toContainText("1 island");

  // No harbour here, and still somewhere to go ashore.
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name: island.name });
  await expect(ashore).toContainText("One hand here. It wants 2 to feel safe.");
  await ashore.getByRole("button", { name: /^Land a hand/ }).press("Enter");
  await expect(ashore.getByTestId("garrison")).toContainText("2 hands here. It feels safe.");
  await expect(ashore.getByRole("button", { name: /^Land a hand/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await ashore.getByRole("button", { name: "Ashore: All Provisions" }).press("Enter");
  await expect(ashore.getByTestId("stores-provisions")).toHaveText("6");
  await expect(ashore.getByRole("button", { name: "Build: Fort" })).toBeEnabled();
  await ashore.getByRole("button", { name: "Build: Storehouse" }).press("Enter");
  await expect(ashore.getByTestId("building-storehouse")).toContainText("Ready in 1 day");
  // There are goods enough for a fort as well, but only one hammer.
  await expect(ashore.getByTestId("building-fort")).toContainText(/Planks 10\/10\s*Metal 5\/5/);
  await expect(ashore.getByRole("button", { name: "Build: Fort" })).toBeDisabled();
  await page.keyboard.press("KeyF");
  await expect(ashore).toBeHidden();

  await page.keyboard.press("KeyT");
  const empire = page.getByRole("dialog", { name: "Your islands" });
  await expect(empire.getByTestId("island")).toHaveCount(1);
  await expect(empire.getByTestId("island")).toBeFocused();
  await expect(empire.getByTestId("island")).toContainText(island.name);
  await expect(picked(page)).toContainText("Storehouse, ready in 1 day");
  await expect(picked(page)).toContainText("2, which is enough");
  await page.keyboard.press("KeyT");
  await expect(empire).toBeHidden();
});

test("the same by mouse, and back again: take the hand back and let the island go", async ({
  page,
}) => {
  const { game, island } = readyToClaim();
  await open(page, game);
  await page.getByRole("button", { name: "Claim it (C)" }).click();
  await page.getByRole("button", { name: /^Found an outpost/ }).click();
  await page.getByRole("button", { name: "Go ashore (F)" }).click();
  const ashore = page.getByRole("dialog", { name: island.name });
  await ashore.getByRole("button", { name: /^Take one back/ }).click();
  await expect(ashore.getByTestId("garrison")).toContainText("Nobody here.");

  await ashore.getByRole("button", { name: "Let this island go" }).click();
  await expect(ashore.getByRole("button", { name: "Keep it" })).toBeFocused();
  await ashore.getByRole("button", { name: "Keep it" }).click();
  await expect(ashore.getByRole("button", { name: "Let this island go" })).toBeFocused();
  await ashore.getByRole("button", { name: "Let this island go" }).click();
  await ashore.getByRole("button", { name: "Let it go for good" }).click();
  await expect(ashore).toBeHidden();
  await expect(notices(page)).toContainText(`You have let ${island.nick} go.`);
  await expect(page.getByTestId("empire")).toBeHidden();
  await expect(page.getByRole("button", { name: "Claim it (C)" })).toBeVisible();
});

test("a neglected island gives warning, says why, and is lost", async ({ page }) => {
  const game = newGame("Trivet Major");
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  game.tick = ticksIn(12);
  const long = { since: 0, visited: ticksIn(2), warned: ticksIn(11), meal: 1 };
  const holding = hold(game, island.id, { ...long, garrison: 0, stability: 55.02 });
  await open(page, game);
  await expect(notices(page)).toContainText(
    `${island.name} is grumbling: there is nothing to eat.`,
  );
  await expect(notices(page)).toContainText("Bring provisions.");
  await expect(page.getByTestId("empire")).toContainText(`${island.name}: Hungry`);

  await page.getByTestId("empire").click();
  await expect(page.getByTestId("island")).toContainText("Grumbling");
  await expect(page.getByTestId("island")).toContainText(/Lost in \d days? if you leave it/);
  await page.getByRole("button", { name: "Back to sea (T)" }).click();

  Object.assign(holding, { stability: 0.01, stage: "unrest" });
  await reopen(page, game);
  await expect(notices(page)).toContainText(`${island.name} has revolted`);
  await expect(page.getByTestId("empire")).toBeHidden();
});

test("with nothing held, the empire screen says how to begin", async ({ page }) => {
  await open(page, newGame("Trivet Major"));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Empire", exact: true }).click();
  const empire = page.getByRole("dialog", { name: "Your islands" });
  await expect(empire).toContainText("6 planks, 3 canvas, 4 provisions");
  await expect(empire).toContainText("1 of the 3 it takes, with home");
  await page.screenshot({ path: "shots/empire-0.png" });
  await page.keyboard.press("Escape");
  await expect(empire).toBeHidden();
});

test("islands come worst first, and the arrow keys go through them", async ({ page }) => {
  const game = empireOf(6);
  await open(page, game);
  await page.keyboard.press("KeyT");
  const rows = page.getByTestId("island");
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(0)).toContainText("Raiders land in 0.8 days");
  await expect(rows.nth(1)).toContainText("Open unrest");
  const second = await rows.nth(1).locator("strong").textContent();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await expect(picked(page)).toContainText(second ?? "nothing");
  await page.keyboard.press("End");
  await expect(rows.nth(5)).toBeFocused();
  // It stops at both ends.
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(5)).toBeFocused();
  await expect(rows.nth(5)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toBeFocused();
  await expect(picked(page).getByTestId("raid")).toContainText(
    /^Lands in 0\.8 days\. Strength 5\.5 against 1: \d+% it holds without you$/,
  );
  await expect(rows.nth(0)).not.toContainText("Safe");
});

/** Remember the words on the chart, a frame at a time. */
const watchChart = (page: Page) =>
  page.addInitScript(() => {
    const words: string[] = [];
    const { fillRect, fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      words.push(args[0]);
      fillText.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      // Each frame begins by painting all of it.
      if (args[0] === 0 && args[1] === 0) {
        document.documentElement.dataset.chart = words.join("|");
        words.length = 0;
      }
      fillRect.apply(this, args);
    };
  });
const onChart = async (page: Page) =>
  ((await page.locator("html").getAttribute("data-chart")) ?? "").split("|");

test("shows the island picked on the chart, and not another", async ({ page }) => {
  await watchChart(page);
  const game = empireOf(6);
  await open(page, game);
  await page.keyboard.press("KeyT");
  await page.getByTestId("island").nth(2).click();
  const name = await page.getByTestId("island").nth(2).locator("strong").innerText();
  // A landmark that has been seen keeps its name on the whole chart, whoever is picked.
  const marks = game.world.landmarks.map((l) => officialName(game, l.island));
  const all = await page.getByTestId("island").locator("strong").allInnerTexts();
  const others = all.filter((o) => !marks.includes(o));
  expect(others).toContain(name);
  await picked(page).getByRole("button", { name: "Show it on the chart" }).click();
  // Close in, every island has its name. On the whole chart only this one does.
  const named = async () => {
    const words = await onChart(page);
    return others.filter((o) => words.includes(o));
  };
  await expect.poll(named).toEqual([name]);
});

/** Raiders on their way to an island in another sea, as none come to the home one (P2). */
function raidedAbroad(): Game {
  const game = empireOf(6);
  const [from, to] = [
    game.holdings.find((h) => h.raid),
    game.holdings.find((h) => game.world.regions[regionOf(game, h.island)]?.difficulty),
  ];
  if (!from || !to) throw new Error("no raid to move, or nowhere to move it");
  [to.raid, from.raid] = [from.raid, null];
  return game;
}

test("shows on the chart where raiders are headed", async ({ page }) => {
  await open(page, raidedAbroad());
  await page.keyboard.press("KeyV");
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
  // Nothing in front of what is being pointed out.
  await expect(notices(page)).toBeHidden();
  await page.keyboard.press("KeyM");
  await expect(notices(page)).toBeVisible();
  await page.keyboard.press("KeyT");
  await picked(page).getByRole("button", { name: "Show it on the chart" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
});

/** Twelve badly kept islands, about to hear of raiders. */
function aboutToBeRaided(): Game {
  const game = empireOf(12);
  // Or it is one of the powers that comes.
  noPowers(game);
  for (const h of game.holdings) {
    Object.assign(h, { raid: null, jobs: [], building: null, buildings: [], garrison: 0 });
    Object.assign(h, { stage: "raids", stability: 32, meal: 0, visited: game.tick });
  }
  for (const h of game.holdings) h.stores.provisions = 20;
  // One planet for all of the tries, as making one takes longer than the rest.
  for (let n = 0; n < 500; n++) {
    const rng = seedRng(`raiders ${n}`);
    const later = structuredClone({ ...game, rng });
    for (let i = 0; i < 40; i++) step(later, []);
    if (later.holdings.some((h) => h.raid)) return { ...game, rng };
  }
  throw new Error("nobody is coming");
}

test("a warning of raiders can show where they are going", async ({ page }) => {
  await open(page, aboutToBeRaided());
  const raiders = page.getByTestId("raiders");
  await expect(raiders).toContainText("Raiders are making for");
  // No muskets aboard, so there is no use in going there.
  await expect(raiders).not.toContainText("be there to meet them");
  await page.screenshot({ path: "shots/raiders.png" });
  await raiders.getByRole("button", { name: "Show me (V)" }).click();
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
  await expect(raiders).toBeHidden();
});

/** Somewhere too near the rim to get back from, with nothing else there to be warned of. */
function openRim({ world }: Game): Vec {
  const far = DISC.radius - 2000;
  for (let turn = 0; turn < 64; turn++) {
    const at = polar((turn / 64) * TAU, far);
    const isClear = (n: Vec & { reach?: number }) => dist(n, at) > (n.reach ?? 0) + 1000;
    if ([...world.hazards, ...world.islands, ...world.relics].every(isClear)) return at;
  }
  throw new Error("there is something all along the rim");
}

test("the rim warning stays up while raiders are pointed out", async ({ page }) => {
  const game = raidedAbroad();
  Object.assign(game.ship, { ...openRim(game), anchored: true });
  game.world.wind = { heading: 0, phases: [0, 0, 0, 0] };
  // Whatever the wind does there, it blows straight out.
  const out = Math.atan2(game.ship.y, game.ship.x);
  game.world.wind.heading = out - windAt(game.world.wind, game.ship, secondsOf(game)).to;
  await open(page, game);
  await expect(notices(page)).toContainText(NOTICE.rim.stuck);
  await page.keyboard.press("KeyV");
  await expect(page.getByRole("button", { name: "Close chart" })).toBeVisible();
  await expect(notices(page)).toHaveText(NOTICE.rim.stuck);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "shots/rim-pointing.png" });
});

test("a raid that lands beside you is a fight, which a reload doesn't get you out of", async ({
  page,
}) => {
  const game = newGame("Gasket Proper");
  const island = goAbroad(game, "deep");
  Object.assign(game.ship, { kind: "cutter", hands: 10, gear: ["muskets"] });
  hold(game, island.id, { raid: { lands: game.tick + 60, strength: 4 } });
  await open(page, game);
  const turn = page.getByTestId("turn");
  await expect(turn).toBeVisible();
  await expect(page.getByText(SENT_WORDS.raider)).toBeVisible();
  await page.screenshot({ path: "shots/raid.png" });
  // Saved as it began, before anybody has given an order. Nobody gets out of it by closing the page.
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(turn).toContainText("Your turn");
  await page.waitForTimeout(450);
  // The keys go to the fight, though the player never asked for one.
  await page.keyboard.press("Space");
  await expect(turn).toContainText("Their turn");
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(turn).toBeVisible();
});

/** A port, first somebody else's and then the player's. */
function atPort(): { game: Game; name: string; take: () => void } {
  const { game, port } = gameInPort("Trivet Major");
  islandById(game.world, port.island).seen = true;
  Object.assign(game.ship, { hull: 60, rig: 70 });
  Object.assign(game.ship.hold, { timber: 5, canvas: 4 });
  game.coin = 90;
  port.goodwill = 41;
  const take = () => {
    const holding = hold(game, port.island, { how: "agreement", garrison: 1, stability: 71 });
    holding.buildings.push("workshop");
    for (const good of GOOD_IDS) holding.stores[good] = 5;
  };
  return { game, name: officialName(game, port.island), take };
}

test("a show of arms claims an empty shore without a fight", async ({ page }) => {
  const { game } = readyToClaim();
  game.ship.gear = ["muskets"];
  await open(page, game);
  await page.keyboard.press("KeyC");
  const force = page.getByTestId("claim-force");
  await expect(force).toContainText("A show of arms");
  await expect(force.getByTestId("defenders")).toHaveCount(0);
  await force.getByRole("button").click();
  await expect(page.getByTestId("empire")).toContainText("1 island");
});
test("a port says what each way of claiming it takes", async ({ page }) => {
  const { game, name } = atPort();
  await open(page, game);
  await page.keyboard.press("KeyC");
  const ask = page.getByTestId("claim-agreement");
  await expect(ask).toContainText("250 coin");
  await expect(ask.getByTestId("bar")).toContainText("Their goodwill is 41, and they want 60.");
  const force = page.getByTestId("claim-force");
  await expect(force).toContainText("40 goodwill at every port in the region");
  await expect(force).toContainText("makes and pays nothing until it settles");
  await expect(force.getByTestId("bar")).toContainText("You have no muskets");
  // What can't be done can't be pressed, but can be read.
  await ask.getByRole("button").click({ force: true });
  await expect(page.getByRole("dialog", { name: `Claiming ${name}` })).toBeVisible();
});

test("a port can be taken by force, once its defenders have been looked at", async ({ page }) => {
  const { game, name } = atPort();
  Object.assign(game.ship, { hands: 3, gear: ["muskets"] });
  await open(page, game);
  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog", { name: `Claiming ${name}` });
  await page.keyboard.press("KeyC");
  await expect(claim).toBeHidden();
  await page.keyboard.press("KeyC");
  await expect(claim.getByTestId("defenders")).toHaveText(
    new RegExp(`^(${CLAIMING.looks.map(([, words]) => words).join("|")})\\.$`),
  );
  await claim.getByRole("button", { name: `Take ${name} by force` }).click();
  await expect(page.getByTestId("turn")).toBeVisible();
  await expect(page.getByText(SENT_WORDS.militia)).toBeVisible();
});

test("a port that beats you off says for how long it will", async ({ page }) => {
  const { game, name } = atPort();
  // With Trivet Major's usual luck the skiff wins on the automatic shot and failed boardings.
  game.rng = seedRng("port held");
  Object.assign(game.ship, { hull: 3, hands: 1, gear: ["muskets"] });
  await open(page, game);
  await page.keyboard.press("KeyC");
  await page.getByRole("button", { name: `Take ${name} by force` }).click();
  await expect(page.getByTestId("turn")).toBeVisible();
  await page.waitForTimeout(450);
  const back = page.getByRole("button", { name: /^Swim/ });
  for (let i = 0; i < 20 && !(await back.isVisible()); i++) {
    await page.keyboard.press("Space");
    await hurry(page);
  }
  await expect(back).toBeVisible();
  await back.click();
  await expect(notices(page)).toContainText(`${name} held.`);
  await expect(notices(page)).toContainText("no attacking it again for 3 days");
  await page.screenshot({ path: "shots/port-held.png" });
});

test("letting a port go warns of what it will think, and a full crew takes nobody back", async ({
  page,
}) => {
  const { game, name, take } = atPort();
  take();
  game.ship.hands = HULLS[game.ship.kind].maxHands;
  const [holding] = game.holdings;
  if (!holding) throw new Error("not taken");
  holding.stores.timber = 30;
  Object.assign(game.ship.hold, { provisions: 12 });
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  await ashore.getByRole("tab", { name: /^The island/ }).click();
  const back = ashore.getByRole("button", { name: /^Take one back/ });
  await expect(back).toContainText("There is no room for another aboard");
  await expect(back).toHaveAttribute("aria-disabled", "true");
  await back.click({ force: true });
  await expect(ashore.getByTestId("garrison")).toContainText("One hand here");

  // There is timber aboard, and no room for it ashore. A port's stores are in its workshop.
  await ashore.getByRole("tab", { name: /^Workshop/ }).click();
  await expect(ashore.getByRole("button", { name: "Ashore: All Timber" })).toBeDisabled();
  await expect(ashore.getByRole("button", { name: "Ashore: All Canvas" })).toBeEnabled();
  await page.screenshot({ path: "shots/before-ashore.png" });
  const stays = await ashore.getByTestId("stays").innerText();
  const kept = Number(stays.match(/^(\d+) provisions stay aboard, for the crew\.$/)?.[1]);
  expect(kept).toBeGreaterThan(0);
  await ashore.getByRole("button", { name: "Everything ashore" }).click();
  await expect(ashore.getByTestId("stores-provisions")).toHaveText(String(5 + 12 - kept));
  await expect(ashore.getByTestId("stores-canvas")).toHaveText("9");
  // Whatever is said goes across the top, and leaves both columns where they were.
  await ashore.getByRole("tab", { name: "Market" }).click();
  await ashore.getByRole("button", { name: /^Sell 1 Timber/ }).click();
  await ashore.getByRole("tab", { name: /^The island/ }).click();
  await expect(ashore.getByTestId("said")).toBeVisible();
  const left = (name: string) =>
    ashore.getByRole("region", { name, exact: true }).evaluate((e) => e.getBoundingClientRect().x);
  expect(await left(ASHORE.hands)).toBeLessThan(await left("Buildings"));

  await ashore.getByRole("button", { name: "Let this island go" }).click();
  await expect(ashore.getByRole("region", { name: "Let this island go" })).toContainText(
    ASHORE.letGoPort,
  );
  await page.screenshot({ path: "shots/let-go-port.png" });
});

test("a harbour you built sees to the ship, and a market across the water keeps its name", async ({
  page,
}) => {
  const { game, name } = atPort();
  const mine = emptyIslands(game)[0];
  if (!mine) throw new Error("no empty islands");
  mine.seen = true;
  hold(game, mine.id, { buildings: ["harbour"] });
  // Nearer than the port, so this is the one gone ashore on.
  bringAlongside(game, mine.id, 20);
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name: mine.name });
  await expect(ashore.getByRole("tab", { name: `Market: ${name}` })).toBeVisible();
  await page.screenshot({ path: "shots/two-in-reach.png" });

  // Without the port, there is only what was built.
  game.world.ports = game.world.ports.filter((p) => officialName(game, p.island) !== name);
  await reopen(page, game);
  await page.keyboard.press("KeyF");
  await expect(ashore.getByRole("tab", { name: /^Ship/ }).first()).toBeVisible();
  await expect(ashore.getByRole("tab", { name: /^Market/ })).toHaveCount(0);
  await expect(ashore.getByRole("button", { name: /^Have it mended/ })).toBeVisible();
  await expect(ashore.getByRole("button", { name: /^Sign on a hand/ })).toBeVisible();
});

test("a port of your own has its stores, its market and its workshop", async ({ page }) => {
  const { game, name, take } = atPort();
  take();
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  // Paid in goods while there are enough of them.
  await expect(ashore.getByRole("button", { name: /^Have it mended/ })).toContainText("5 timber");
  await ashore.getByRole("button", { name: /^Have it mended/ }).click();
  await expect(ashore.getByTestId("hull")).toHaveText("Sound");

  // The ship comes first, and the arrow keys go along the rest.
  await ashore.getByRole("tab", { selected: true }).focus();
  for (const next of [/^Crew/, /^The island/]) {
    await page.keyboard.press("ArrowRight");
    await expect(ashore.getByRole("tab", { name: next })).toBeFocused();
  }
  await expect(ashore.getByTestId("building-harbour")).toContainText("Came with the place");
  // The stores are in the workshop, where there is one, and not here as well.
  await expect(ashore.getByTestId("stores-timber")).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(ashore.getByRole("tab", { name: /^Workshop/ })).toBeFocused();
  await expect(ashore.getByTestId("stores-timber")).toBeVisible();
  await expect(ashore.getByRole("button", { name: "Queue Saw planks" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await ashore.getByRole("button", { name: /^Buy 1 Timber/ }).click();
  await expect(ashore.getByTestId("said")).toContainText("Bought 1 timber");
});

for (const [width, height] of SIZES)
  test(`pictures of the empire (${width}x${height})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    const shot = (name: string) =>
      page.screenshot({ path: `shots/${name}-${width}.png`, animations: "disabled" });

    const free = readyToClaim();
    await reopen(page, free.game);
    await shot("island-card");
    await page.keyboard.press("KeyC");
    await shot("claim-outpost");

    const port = atPort();
    await reopen(page, port.game);
    await shot("port-card");
    await page.keyboard.press("KeyC");
    await shot("claim-port");
    port.take();
    await reopen(page, port.game);
    await shot("held-card");
    await page.keyboard.press("KeyF");
    await shot("ashore-port");
    await page.getByRole("tab", { name: "Market" }).click();
    await shot("ashore-harbour");

    const mine = readyToClaim();
    const holding = hold(mine.game, mine.island.id, { garrison: 1, stability: 63 });
    Object.assign(holding.stores, { provisions: 9, planks: 4, timber: 12 });
    await reopen(page, mine.game);
    await page.keyboard.press("KeyF");
    await shot("ashore-outpost");

    for (const count of [1, 6, 20]) {
      const game = empireOf(count);
      const [first] = game.holdings;
      await reopen(page, game);
      if (count === 6 && first) await shot("hud");
      await page.keyboard.press("KeyT");
      for (const id of ["island", "picked"])
        await expect(page.getByTestId(id).first()).toBeInViewport({ ratio: 0.9 });
      await shot(`empire-${count}`);
      await page.keyboard.press("KeyT");
      await page.keyboard.press("KeyV");
      await page.waitForTimeout(800);
      await shot(`chart-${count}`);
    }
    // Close in, beside an island about to be raided.
    const game = raidedAbroad();
    const raided = game.holdings.find((h) => h.raid);
    if (!raided) throw new Error("no raid");
    anchorBy(game, islandById(game.world, raided.island));
    game.ship.anchored = false;
    await reopen(page, game);
    await shot("raided-close");
  });
