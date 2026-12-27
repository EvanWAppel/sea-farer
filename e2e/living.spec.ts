import { expect, type Page, test } from "@playwright/test";
import { type Game, newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { anchorAt, anchorHome, siteOf } from "../test/helpers/game";

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page: Page, game: Game) {
  await page.goto("/");
  const buffer = Buffer.from(writeSave(game));
  const file = { name: "game.json", mimeType: "application/json", buffer };
  await page.getByLabel("Open a save file").setInputFiles(file);
  await expect(page.getByTestId("status")).toBeVisible();
}

const status = (page: Page) => page.getByTestId("status");

test("anchor beside a site, gather, and hear about it when it notices", async ({ page }) => {
  const game = newGame("Trivet Major");
  const site = siteOf(game, "timber");
  anchorAt(game, site);
  Object.assign(game.ship, { anchored: false, hands: 5 });
  site.known = true;
  site.unease = 0.35;
  await open(page, game);
  await expect(page.getByTestId("site")).toHaveText("Stand of timber");
  await page.keyboard.press("KeyE");
  await expect(status(page)).toHaveText("At work");
  await expect(page.getByTestId("hold-timber")).toBeVisible();
  await expect(page.getByText("The trees have stopped moving.").first()).toBeVisible();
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

  await port.getByRole("button", { name: "Everything ashore" }).click();
  await expect(port.getByTestId("stores-timber")).toHaveText("14");
  await expect(port.getByRole("button", { name: "Start: Smelt metal" })).toBeDisabled();
  await port.getByRole("button", { name: "Repair" }).click();
  await expect(port.getByTestId("stores-timber")).toHaveText("9");
  await port.getByRole("button", { name: "Start: Saw planks" }).click();
  await expect(port.getByTestId("job")).toContainText("Saw planks. Ready in 0.4 days.");
  await expect(port.getByTestId("stores-timber")).toHaveText("3");
  await port.getByRole("button", { name: "Sign on a hand" }).click();
  await expect(port.getByText("Crew: 4 hands")).toBeVisible();
  await page.screenshot({ path: "shots/port.png" });

  await page.keyboard.press("Escape");
  await expect(port).toBeHidden();
  await expect(page.getByTestId("crew")).toHaveText("4 hands");
});

test("the workshop hands over what it made", async ({ page }) => {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.job = { recipe: "muskets", ready: game.tick + 20 };
  await open(page, game);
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
  await expect(page.getByTestId("hull")).toHaveText("Holed: taking on water");
  await expect(page.getByTestId("day")).toContainText("night");
  await page.getByText("A debt to a hill").click();
  await expect(page.getByText("Settle at home for 6 ore.")).toBeVisible();
  await page.screenshot({ path: "shots/trouble.png" });
  await page.getByRole("button", { name: "Patch it" }).click();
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
