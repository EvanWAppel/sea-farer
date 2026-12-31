import { expect, type Page, test } from "@playwright/test";
import { bearing } from "../src/app/words";
import { GOOD_IDS } from "../src/content/goods";
import { windAt } from "../src/sim/fields";
import { type Game, newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { anchorAt, anchorBy, anchorHome, clearTheSky, siteOf } from "../test/helpers/game";
import { showFlagship } from "./open";

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page: Page, game: Game) {
  await page.goto("/");
  const buffer = Buffer.from(writeSave(clearTheSky(game)));
  const file = { name: "game.json", mimeType: "application/json", buffer };
  await page.getByLabel("Open a save file").setInputFiles(file);
  await expect(page.getByTestId("status")).toBeVisible();
}

const status = (page: Page) => page.getByTestId("status");

test("anchor beside a site, gather, and hear about it when it notices", async ({ page }) => {
  const game = newGame("Trivet Major");
  // Not at a harbour, where the card is the harbour's.
  const { sites, ports } = game.world;
  const site = sites.find(
    (s) => s.kind === "timber" && !s.home && !ports.some((p) => p.island === s.island),
  );
  if (!site) throw new Error("no timber away from a harbour");
  anchorAt(game, site);
  Object.assign(game.ship, { anchored: false, hands: 5 });
  site.known = true;
  site.unease = 0.3;
  await open(page, game);
  await expect(page.getByTestId("site")).toHaveText("Stand of timber");
  await page.keyboard.press("KeyE");
  await expect(status(page)).toHaveText("At work");
  await showFlagship(page);
  await expect(page.getByTestId("hold-timber")).toBeVisible();
  // In the notices and on the card.
  await expect(page.getByRole("status")).toContainText("The trees have quit moving.");
  const card = page.getByRole("region", { name: "Stand of timber" });
  await expect(card).toContainText("The trees have quit moving.");
  await page.screenshot({ path: "shots/gathering.png" });

  await page.keyboard.press("KeyG");
  await expect(status(page)).toHaveText("At anchor");
  await page.getByRole("button", { name: "Throw one timber overboard" }).click();
});

test("go ashore, store the cargo, start a job, and collect one", async ({ page }) => {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  Object.assign(game.ship.hold, { timber: 14, ore: 2, provisions: 6 });
  game.ship.hull = 60;
  game.stores.ore = 1;
  await open(page, game);
  await page.keyboard.press("KeyF");
  const port = page.getByRole("dialog", { name: "Home port" });
  await expect(port.getByRole("button", { name: "Back aboard" })).toBeFocused();

  const turnTo = (name: RegExp) => port.getByRole("tab", { name }).click();
  // The stores are at the top of the workshop, over what it makes.
  await turnTo(/^Workshop/);
  await port.getByRole("button", { name: "Everything ashore" }).click();
  await expect(port.getByTestId("stores-timber")).toHaveText("14");
  await turnTo(/^Ship /);
  await port.getByRole("button", { name: /^Have it mended/ }).click();
  await turnTo(/^Workshop/);
  await expect(port.getByTestId("stores-timber")).toHaveText("9");
  await expect(port.getByRole("button", { name: "Queue Smelt metal" })).toBeDisabled();
  await port.getByRole("button", { name: "Queue Saw planks" }).click();
  await expect(port.getByTestId("job")).toContainText("Saw planks");
  await expect(port.getByTestId("job")).toContainText("Ready in 0.4 days.");
  await expect(port.getByTestId("stores-timber")).toHaveText("3");
  await turnTo(/^Crew/);
  await port.getByRole("button", { name: /^Sign on a hand/ }).click();
  await expect(port.getByTestId("hands")).toContainText("4 hands aboard");
  await page.screenshot({ path: "shots/port.png" });

  // The world waits: the game saves on opening and on closing, and no time passes between.
  const tick = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("sea-farer:save") ?? "").game.tick);
  const before = await tick();
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
  await expect(port).toBeHidden();
  expect(await tick()).toBe(before);
  await showFlagship(page);
  await expect(page.getByTestId("crew")).toHaveText("4 hands");
});

test("the workshop hands over what it made", async ({ page }) => {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.jobs = [{ recipe: "muskets", ticks: 20 }];
  await open(page, game);
  await showFlagship(page);
  await expect(page.getByTestId("crew")).toHaveText("3 hands, 3 muskets");
  await expect(page.getByText("The workshop has finished: muskets.")).toBeVisible();
});

test("a ship in a bad way, with strange company, by night", async ({ page }) => {
  const game = newGame("Colander Again");
  const wreck = siteOf(game, "wreck");
  anchorAt(game, wreck);
  game.tick = Math.round(240 * 30 * 1.8);
  Object.assign(game.ship, { hull: 28, hungry: true, meal: 1 });
  Object.assign(game.ship.hold, { provisions: 0, timber: 2, salvage: 3 });
  game.trades = [
    { id: "debt", until: null, to: null },
    { id: "ballast", until: game.tick + 20_000, to: null },
  ];
  await open(page, game);
  await showFlagship(page);
  await expect(page.getByTestId("hull")).toHaveText("Holed: taking on water");
  await expect(page.getByTestId("day")).toContainText("night");
  await page.getByText("A debt to a hill").click();
  await expect(page.getByText("Settle in any port for 6 ore.")).toBeVisible();
  await page.screenshot({ path: "shots/trouble.png" });
  await page.keyboard.press("KeyP");
  await showFlagship(page);
  await expect(page.getByTestId("hull")).toHaveText("Sprung a plank");
});

test("sails go slack into the wind, and the boat says so", async ({ page }) => {
  const game = newGame("Ladle Minor");
  const { wind } = game.world;
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 2 });
  Object.assign(wind, { heading: 0, phases: [0, 0, 0, 0] });
  // Wind from ahead: the bow points where it comes from.
  const swing = 1.1 * Math.sin(0) + 0.7 * Math.sin(3200 / 5500);
  game.ship.heading = swing - Math.PI;
  await open(page, game);
  await expect(status(page)).toHaveText("Sails slack");
  await expect(page.getByTestId("wind")).toHaveText("ahead: no use");
  await page.screenshot({ path: "shots/slack.png" });
});

test("says to anchor where anchoring is what's left to do", async ({ page }) => {
  const game = newGame("Ladle Minor");
  anchorHome(game);
  game.ship.anchored = false;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("status")).toContainText("Anchor in a port first.");
  await page.getByRole("button", { name: "Anchor here (E)" }).click();
  await expect(page.getByRole("button", { name: "Go ashore (F)" })).toBeVisible();
});

test("a passenger's island offers the anchor, and the passenger leaves", async ({ page }) => {
  const game = newGame("Ladle Minor");
  const island = game.world.islands.find((i) => i.region === 2);
  if (!island) throw new Error("no island");
  anchorBy(game, island);
  game.ship.anchored = false;
  game.trades = [{ id: "passenger", until: null, to: island.id }];
  await open(page, game);
  await showFlagship(page);
  await expect(page.getByTestId("trades")).toBeVisible();
  await expect(page.getByRole("region", { name: "A passenger" })).toContainText(island.name);
  await page.getByRole("button", { name: "Anchor here (E)" }).click();
  await expect(page.getByRole("status")).toContainText("doesn't thank you");
  await expect(page.getByTestId("trades")).toBeHidden();
});

test("space presses the button in focus, and pauses otherwise", async ({ page }) => {
  const game = newGame("Trivet Major");
  anchorAt(game, siteOf(game, "timber"));
  await open(page, game);
  const pause = page.getByTestId("pause");
  await page.getByRole("button", { name: "Get to work (G)" }).focus();
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("At work");
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  // After a click with the mouse, the next Space is for the game.
  await page.getByRole("button", { name: "Stop work (G)" }).click();
  await expect(status(page)).toHaveText("At anchor");
  await page.keyboard.press("Space");
  await expect(pause).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveText("At anchor");
});

test("space pauses after closing the port or menu with the mouse", async ({ page }) => {
  const game = newGame("Trivet Major");
  anchorHome(game);
  await open(page, game);
  const pause = page.getByTestId("pause");
  for (const [opener, closer] of [
    ["Go ashore (F)", "Back aboard (F)"],
    ["Menu", "Back to sea"],
  ] as const) {
    await page.getByRole("button", { name: opener }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: closer }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(pause).toHaveAttribute("aria-pressed", "false");
  }
});

test("focus comes back to the button that opened the port", async ({ page }) => {
  const game = newGame("Trivet Major");
  anchorHome(game);
  await open(page, game);
  await page.getByRole("button", { name: "Go ashore (F)" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Go ashore (F)" })).toBeFocused();
});

for (const [width, height] of [
  [1280, 800],
  [1024, 700],
] as const)
  test(`everything stays on screen at its fullest (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const game = newGame("Trivet Major");
    anchorHome(game);
    Object.assign(game.ship, { hull: 28, hands: 5 });
    for (const good of GOOD_IDS) {
      game.ship.hold[good] = 1;
      game.stores[good] = 40;
    }
    game.trades = [
      { id: "debt", until: null, to: null },
      { id: "passenger", until: null, to: game.world.islands[3]?.id ?? null },
      { id: "engine", until: null, to: game.world.islands[4]?.id ?? null },
    ];
    await open(page, game);
    await showFlagship(page);
    for (const name of ["A debt to a hill", "A passenger", "Something under the deck"])
      await page.locator("summary", { hasText: name }).press("Enter");
    for (const id of ["heading", "status", "speed", "region", "pause"])
      await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `shots/full-${width}.png` });
    await page.keyboard.press("KeyF");
    await expect(page.getByRole("button", { name: "Settle" })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `shots/full-port-${width}.png` });
  });

test("the compass points the way the ship and the wind are going", async ({ page }) => {
  const game = newGame("Trivet Major");
  anchorHome(game);
  game.ship.heading = 0.7;
  const wind = bearing(windAt(game.world.wind, game.ship, 0).to);
  await open(page, game);
  const turned = async (arrow: string) => {
    const transform = await page
      .locator(`svg[aria-label^="Compass"] g.${arrow}`)
      .getAttribute("transform");
    return Number(transform?.match(/rotate\((\d+)\)/)?.[1]);
  };
  expect(await turned("heading")).toBe(bearing(0.7));
  await expect(page.getByTestId("heading")).toHaveText(`${bearing(0.7)}°`);
  // The wind shifts slowly, and a second or two has passed.
  expect(
    Math.abs((((((await turned("wind")) - wind + 540) % 360) + 360) % 360) - 180),
  ).toBeLessThan(4);
});
