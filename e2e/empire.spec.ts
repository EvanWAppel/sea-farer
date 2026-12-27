import { expect, type Page, test } from "@playwright/test";
import { nameOf } from "../src/app/empire";
import { SENT_WORDS } from "../src/content/empire-words";
import { GOOD_IDS } from "../src/content/goods";
import { CLAIM } from "../src/content/holdings";
import { type Game, newGame } from "../src/sim/game";
import { ticksIn } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { empireOf } from "../test/helpers/empire";
import { anchorBy } from "../test/helpers/game";
import { emptyIslands, hold } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { open } from "./open";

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

/** At anchor beside an empty island, carrying what an outpost and a storehouse take. */
function readyToClaim() {
  const game = newGame("Gasket Proper");
  const island = emptyIslands(game).find(
    (i) => !game.world.sites.some((s) => s.island === i.id && s.shutUntil === null),
  );
  if (!island) throw new Error("no island without a site");
  anchorBy(game, island);
  island.seen = true;
  const { planks, canvas, provisions } = CLAIM.outpost;
  Object.assign(game.ship.hold, { canvas, metal: 1 });
  Object.assign(game.ship.hold, { planks: (planks ?? 0) + 8, provisions: (provisions ?? 0) + 6 });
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
  await expect(notices(page)).toContainText(`${island.name} is yours.`);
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
  await ashore.getByRole("button", { name: "Build: Storehouse" }).press("Enter");
  await expect(ashore.getByTestId("building-storehouse")).toContainText("Ready in 1 day");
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
  await expect(notices(page)).toContainText(`You have let ${island.name} go.`);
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
});

test("shows on the chart where raiders are headed", async ({ page }) => {
  await open(page, empireOf(6));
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

test("a raid that lands beside you is a fight, which a reload doesn't get you out of", async ({
  page,
}) => {
  const game = newGame("Gasket Proper");
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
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
  return { game, name: nameOf(game, port.island), take };
}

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
  await expect(force.getByTestId("bar")).toContainText("no muskets");
  // What can't be done can't be pressed, but can be read.
  await ask.getByRole("button").click({ force: true });
  await expect(page.getByRole("dialog", { name: `Claiming ${name}` })).toBeVisible();
});

test("a port of your own has its stores, its market and its workshop", async ({ page }) => {
  const { game, name, take } = atPort();
  take();
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  await expect(ashore.getByTestId("building-harbour")).toContainText("Came with the place");
  await ashore.getByRole("tab", { name: "The island" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(ashore.getByRole("tab", { name: "Harbour" })).toBeFocused();
  // Paid in goods while there are enough of them.
  await expect(ashore.getByRole("button", { name: /^Have it mended/ })).toContainText("5 timber");
  await ashore.getByRole("button", { name: /^Have it mended/ }).click();
  await expect(ashore.getByTestId("hull")).toHaveText("Sound");

  await ashore.getByRole("button", { name: /^Buy 1 Timber/ }).click();
  await expect(ashore.getByTestId("said")).toContainText("Bought 1 timber");
  await page.keyboard.press("Tab");
  await ashore.getByRole("tab", { name: "Workshop" }).click();
  await expect(ashore.getByRole("button", { name: "Start: Saw planks" })).toBeVisible();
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
    await page.getByRole("tab", { name: "Harbour" }).click();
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
    const game = empireOf(6);
    const raided = game.holdings.find((h) => h.raid);
    if (!raided) throw new Error("no raid");
    anchorBy(game, islandById(game.world, raided.island));
    game.ship.anchored = false;
    await reopen(page, game);
    await shot("raided-close");
  });
