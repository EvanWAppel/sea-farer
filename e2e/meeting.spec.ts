import { expect, test } from "@playwright/test";
import { MEETING } from "../src/content/fight-words";
import type { Gear } from "../src/content/goods";
import { HULLS } from "../src/content/hulls";
import { TRADES, type Trade } from "../src/content/trades";
import { newGame } from "../src/sim/game";
import { islandById } from "../src/sim/world";
import { addBoat, meet } from "../test/helpers/fight";
import { anchorBy, anchorHome } from "../test/helpers/game";
import { gameInPort } from "../test/helpers/ports";
import { open, showFlagship } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Out at sea, stopped, with nobody else about. */
const atSea = (seed = "Trivet Major") => {
  const game = newGame(seed);
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 0, speed: 0 });
  game.coin = 40;
  return game;
};

test("the ship card says what it is, how the sails are, and who is missing", async ({ page }) => {
  const game = atSea();
  Object.assign(game.ship, { kind: "cutter", rig: 30, hands: 2 });
  await open(page, game);
  await expect(page.getByTestId("class")).toHaveText(HULLS.cutter.name);
  await showFlagship(page);
  await expect(page.getByTestId("sails")).toHaveText("In ribbons");
  await expect(page.getByTestId("short")).toHaveText("short-handed");
  await expect(page.getByTestId("coin")).toHaveText("40 coin");
});

test("hail a trader, buy and sell, talk, and leave", async ({ page }) => {
  const game = atSea();
  Object.assign(game.ship.hold, { timber: 6 });
  const boat = addBoat(game, "trader", { speed: 0, sail: 0, anchored: true });
  Object.assign(boat.ship.hold, { ore: 9, glow: 2, provisions: 5 });
  Object.assign(boat, { coin: 33 });
  Object.assign(boat.ship, { hull: 45, rig: 30 });
  await open(page, game);
  const card = page.getByRole("region", { name: boat.name });
  await expect(card.getByTestId("looks")).toBeVisible();
  await page.screenshot({ path: "shots/hail.png" });

  await page.keyboard.press("KeyH");
  const dialog = page.getByRole("dialog", { name: boat.name });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: "shots/meeting.png" });
  const side = (name: string) => dialog.getByRole("region", { name });
  await expect(side("Them").getByTestId("sails")).toHaveText("In ribbons");
  await expect(side("You").getByTestId("sails")).toHaveText("Sound");
  // The sea's keys are for the sea.
  for (const key of ["KeyW", "KeyM", "Digit3", "KeyP"]) await page.keyboard.press(key);

  await dialog.getByRole("button", { name: "Trade" }).click();
  await expect(dialog).toContainText("You have 40 coin, and they have 33.");
  await expect(dialog.getByRole("button", { name: "Buy 1 Timber, none left" })).toBeDisabled();
  await dialog.getByRole("button", { name: /^Buy 1 Ore/ }).click();
  await expect(dialog.getByTestId("yours-ore")).toHaveText("1");
  await expect(dialog.getByTestId("said")).toContainText("Bought 1 ore");
  await dialog
    .getByRole("button", { name: /^Sell \d+ Timber/ })
    .last()
    .click();
  await expect(dialog.getByTestId("said")).toContainText("Sold");
  await page.screenshot({ path: "shots/barter.png" });
  // Buying all there is takes the button away, but not the keyboard's place.
  const all = dialog.getByRole("button", { name: /^Buy \d+ Provisions/ }).last();
  await all.focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: /^Buy 1 Provisions/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("region", { name: "Them" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Trade" })).toBeFocused();

  // What they say is said here, and nowhere behind.
  await dialog.getByRole("button", { name: "Talk" }).click();
  await expect(dialog.getByTestId("said")).not.toContainText("Sold");
  await expect(dialog.getByRole("button", { name: /^Talk/ })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("status")).toHaveText("Sails furled");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Chart", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "1×" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  // Having said goodbye, they mean it.
  await page.keyboard.press("KeyH");
  await expect(page.locator(".notices")).toContainText("They've seen you already");
});

test("a pirate wants paying, and Escape doesn't answer for you", async ({ page }) => {
  const game = atSea();
  Object.assign(game.ship, { gear: ["muskets"] });
  meet(game, addBoat(game, "pirate"), { by: "them", toll: 16 });
  await open(page, game);
  const dialog = page.getByRole("dialog", { name: "Civil Apology" });
  await expect(dialog).toContainText("16 coin");
  await page.screenshot({ path: "shots/toll.png" });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Space");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Pay the 16 coin" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("coin")).toHaveText("24 coin");
});

test("refusing a pirate is a fight", async ({ page }) => {
  const game = atSea();
  Object.assign(game.ship, { gear: ["muskets"] });
  meet(game, addBoat(game, "pirate"), { by: "them", toll: 16 });
  await open(page, game);
  // A double click is one refusal, not that and a turn missed.
  await page.getByRole("button", { name: "Refuse" }).dblclick();
  await expect(page.getByTestId("turn")).toContainText("Their turn");
  await page.waitForTimeout(200);
  await expect(page.getByTestId("turn")).toContainText("Their turn");
});

test("a port away from home buys, sells, mends and hires for coin", async ({ page }) => {
  const game = newGame("Gasket Proper");
  const port = game.world.ports[0];
  if (!port) throw new Error("no ports");
  const island = islandById(game.world, port.island);
  island.seen = true;
  anchorBy(game, island);
  game.coin = 60;
  Object.assign(game.ship, { hull: 60, rig: 45 });
  Object.assign(game.ship.hold, { timber: 5, ore: 3 });
  await open(page, game);
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: island.name });
  await expect(dialog.getByTestId("purse")).toHaveText("You have 60 coin.");
  await page.screenshot({ path: "shots/market.png" });
  await dialog.getByRole("button", { name: /^Sell 5 Timber/ }).click();
  await expect(dialog.getByTestId("yours-timber")).toHaveText("0");
  await expect(dialog.getByTestId("said")).toContainText("Sold 5 timber");
  await dialog.getByRole("button", { name: /^Sign on a hand/ }).click();
  await expect(dialog.getByTestId("crew")).toHaveText("4 hands");
  await dialog.getByRole("button", { name: /^Have it mended/ }).click();
  await expect(dialog.getByTestId("hull")).toHaveText("Sound");
  // The stores and the workshop are at home, and stay there.
  await expect(dialog.getByRole("heading", { name: "Goods" })).toHaveCount(0);
  await expect(dialog.getByRole("heading", { name: "Workshop" })).toHaveCount(0);
});

test("a port turns down what it has too much of, and settles strange trades", async ({ page }) => {
  const { game, port } = gameInPort();
  const island = islandById(game.world, port.island);
  island.seen = true;
  port.stock.fibre = 90_000;
  port.stock.ore = 0;
  const { ending }: Trade = TRADES.debt;
  if (ending.how !== "pay") throw new Error("a debt should be paid");
  Object.assign(game.ship.hold, { fibre: 3, ...ending.goods });
  // Goods at home are no use here.
  game.stores.timber = 77;
  game.trades = [{ id: "debt", until: null, to: null }];
  await open(page, game);
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: island.name });
  await expect(dialog.getByRole("button", { name: "Sell 1 Fibre, not wanted" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Buy 1 Ore, none left" })).toBeDisabled();
  await expect(dialog).not.toContainText("77");
  await page.screenshot({ path: "shots/market-odd.png" });
  await dialog.getByRole("button", { name: "Settle" }).click();
  await expect(dialog.getByText(TRADES.debt.name)).toHaveCount(0);
});

test("home mends the sails with canvas, even with nothing wrong with the hull", async ({
  page,
}) => {
  const game = newGame("Awning Minor");
  anchorHome(game);
  game.ship.rig = 60;
  game.stores.canvas = 20;
  await open(page, game);
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: "Home port" });
  const mend = dialog.getByRole("button", { name: /^Have it mended/ });
  await expect(mend).toContainText(/\d+ canvas to make the hull and sails good/);
  await page.screenshot({ path: "shots/home.png" });
  await mend.click();
  await expect(dialog.getByTestId("sails")).toHaveText("Sound");
  await expect(mend).toBeDisabled();
  await expect(mend).toBeFocused();
});

for (const [width, height] of [
  [1280, 800],
  [1024, 700],
] as const)
  test(`the sea with company, close in and far out (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const game = newGame("Trivet Major");
    anchorHome(game);
    Object.assign(game.ship, { hull: 28, rig: 30, kind: "cutter", hands: 3 });
    for (const good of ["timber", "fibre", "ore", "glow", "planks", "metal"] as const)
      game.ship.hold[good] = 2;
    game.trades = [
      { id: "debt", until: null, to: null },
      { id: "passenger", until: null, to: game.world.islands[3]?.id ?? null },
    ];
    const { x, y } = game.ship;
    addBoat(game, "trader", { x: x + 200, y: y + 60, kind: "cutter" });
    addBoat(
      game,
      "trader",
      { x: x - 420, y: y + 60, rig: 40, heading: 1 },
      { name: "Late Ledger" },
    );
    addBoat(game, "pirate", { x: x + 330, y: y - 210, heading: 3 }, { name: "Sudden Heron" });
    for (const { island } of game.world.ports) islandById(game.world, island).seen = true;
    await open(page, game);
    for (const id of ["heading", "status", "speed", "region", "pause", "coin"])
      await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `shots/company-${width}.png` });
    await page.keyboard.press("KeyM");
    await page.waitForTimeout(700);
    await page.screenshot({ path: `shots/ports-${width}.png` });
  });

test("nobody is robbed by the unarmed, and the buttons say why", async ({ page }) => {
  const game = atSea();
  game.ship.gear = [];
  const boat = addBoat(game, "trader", { kind: "brig", gear: ["guns", "chaser", "netting"] });
  meet(game, boat);
  await open(page, game);
  const dialog = page.getByRole("dialog", { name: boat.name });
  // What each has to fight with is there to be read before it comes to that.
  await expect(dialog.getByTestId("arms")).toHaveText(["2 guns a side, chaser; nets", "Unarmed"]);
  for (const name of [/^Demand their coin/, /^Attack/]) {
    const button = dialog.getByRole("button", { name });
    await expect(button).toBeDisabled();
    await expect(button).toContainText(MEETING.unarmed);
  }
  await page.screenshot({ path: "shots/unarmed.png" });
});

test("hail by the button, and ask for their coin only once", async ({ page }) => {
  const game = atSea();
  Object.assign(game.ship, { gear: ["muskets"], hands: 1 });
  const guns = { kind: "cutter", hands: 10, gear: ["muskets"] as Gear[] } as const;
  const boat = addBoat(game, "trader", { ...guns, speed: 0, sail: 0, anchored: true });
  await open(page, game);
  await page.getByRole("button", { name: /^Hail them/ }).click();
  const dialog = page.getByRole("dialog", { name: boat.name });
  await expect(dialog).toBeVisible();
  const demand = dialog.getByRole("button", { name: /^Demand their coin/ });
  await demand.click();
  await expect(demand).toBeDisabled();
  await expect(demand).toContainText(MEETING.demanded);
});
