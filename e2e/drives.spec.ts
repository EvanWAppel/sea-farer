import { expect, test } from "@playwright/test";
import { DRIVES, type StarterId } from "../src/content/drives";
import { FITTINGS } from "../src/content/fittings";
import { BARS, PAGES, REFIT } from "../src/content/fleet-words";
import { GOOD_IDS } from "../src/content/goods";
import { QUEUE_WORDS } from "../src/content/levels";
import { HUD, NOTICE, SHIP, TITLE } from "../src/content/text";
import { noGoods } from "../src/sim/cargo";
import { embark, type Game, newGame } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { awayYard } from "../test/helpers/fleet";
import { seasoned } from "../test/helpers/queue";
import { reopen, richHome } from "./harbour";
import { open, showFlagship, startGame } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

test("only sail at home, kept after saving", async ({ page }) => {
  await page.goto("/");
  const choice = page.getByRole("group", { name: TITLE.drive });
  await expect(choice).toHaveCount(0);
  await page.screenshot({ path: "shots/drives-title.png", animations: "disabled" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "shots/drives-title-phone.png", animations: "disabled" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await startGame(page);
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(choice).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  const text = await page.evaluate(() => localStorage.getItem("sea-farer:save") ?? "");
  const { started, ship } = parseSave(text);
  expect([started, ship.drive]).toEqual(["sail", "sail"]);
  expect(ship.hold.coal).toBe(0);
});

test("another drive is ordered in the workshop, under Boats, and goes on the queue", async ({
  page,
}) => {
  const { game, holding } = awayYard();
  for (const good of GOOD_IDS) holding.stores[good] = 50;
  await open(page, game);
  await page.keyboard.press("KeyF");
  // The ship's page says what drives it, and where to go for something else.
  await page.getByRole("tab", { name: PAGES.ship }).click();
  await expect(page.getByTestId("drive")).toContainText(DRIVES.sail.about);
  await expect(page.getByTestId("drive")).toContainText(REFIT.elsewhere);
  await page.screenshot({ path: "shots/drives-ship.png", animations: "disabled" });
  await page.getByRole("tab", { name: PAGES.workshop }).click();
  await page.getByRole("tab", { name: QUEUE_WORDS.categories.boats }).click();
  const steam = page.getByTestId("refit-steam");
  await expect(steam).toContainText(DRIVES.steam.about);
  await expect(page.getByTestId("refit-sail")).toHaveCount(0);
  await expect(page.getByTestId("refit-nuclear")).toContainText(REFIT.yard);
  await expect(page.getByTestId("refit-nuclear")).toContainText(FITTINGS.core.name);
  await steam.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/drives-refit.png", animations: "disabled" });
  await steam.getByRole("button", { name: QUEUE_WORDS.addOne("Refit: steam") }).click();
  await expect(steam.getByTestId("bar")).toHaveText(BARS.refit.busy);
  await expect(page.getByTestId("in-hand")).toContainText("Refit: steam “");
  await page.screenshot({ path: "shots/drives-refit-ordered.png", animations: "disabled" });
});

test("a drive that is made and finds no ship can be taken off the queue", async ({ page }) => {
  const game = seasoned(richHome());
  game.ship.drive = "steam";
  game.jobs = [{ drive: "steam", for: game.called, ticks: 0 }];
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: PAGES.workshop }).click();
  const made = page.getByTestId("made");
  await expect(made).toContainText(REFIT.same(game.called));
  await page.screenshot({ path: "shots/drives-refit-spare.png", animations: "disabled" });
  await made
    .getByRole("button", {
      name: QUEUE_WORDS.takeOff.made(QUEUE_WORDS.refitFor("Steam", game.called)),
    })
    .click();
  await expect(made).toHaveCount(0);
  await expect(page.getByTestId("queue")).toContainText(QUEUE_WORDS.empty);
});

test("the gauge and the helm are in the words of what drives the ship", async ({ page }) => {
  const out = (drive: StarterId): Game => {
    const game = newGame("Trivet Major", drive);
    Object.assign(game.ship, { x: 0, y: 3200, anchored: false });
    return game;
  };
  const [sail, steam, solar] = [out("sail"), out("steam"), out("solar")];
  await open(page, sail);
  await showFlagship(page);
  await expect(page.getByTestId("gauge")).toHaveCount(0);

  Object.assign(steam.ship.hold, { coal: 10, timber: 6 });
  await reopen(page, steam);
  await expect(page.getByTestId("status")).toHaveText(HUD.engine[0]);
  await showFlagship(page);
  await expect(page.getByTestId("gauge")).toContainText("Coal, then timber, for about 8 minutes");
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText(HUD.engine[1]);
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText(HUD.engine[2]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "shots/drives-steam.png", animations: "disabled" });

  Object.assign(solar.ship, { charge: 0.5, sail: 2 });
  await reopen(page, solar);
  await showFlagship(page);
  await expect(page.getByTestId("gauge")).toContainText("About half");
  await page.screenshot({ path: "shots/drives-solar.png", animations: "disabled" });

  // Out of coal: it says so, and the crew rows.
  Object.assign(steam.ship, { sail: 2, fire: 0.01 });
  steam.ship.hold = noGoods({ provisions: 6 });
  await reopen(page, steam);
  await expect(page.locator(".hud")).toContainText(NOTICE.supply.out.fuel);
  await expect(page.getByTestId("status")).toHaveText(HUD.rowing);
  await showFlagship(page);
  await expect(page.getByTestId("gauge")).toHaveClass("alarm");
  await page.screenshot({ path: "shots/drives-out.png", animations: "disabled" });
});

test("a fight draws a steamer as one, and calls its engine one", async ({ page }) => {
  const game = newGame("Trivet Major", "steam");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands: 4 });
  joinBattle(game, addBoat(game, "pirate"), { at: { q: -3, r: 1 }, facing: 3 });
  await open(page, game, "turn");
  await expect(page.locator(".battle")).toContainText(SHIP.works);
  await page.screenshot({ path: "shots/drives-battle.png", animations: "disabled" });
});

test("buy a sailing skiff at home and change to it", async ({ page }) => {
  const game = embark("Market");
  game.coin = 500;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: PAGES.workshop }).click();
  await page.getByRole("tab", { name: QUEUE_WORDS.categories.boats }).click();
  await page.getByText("Buy a skiff for coin").click();
  await expect(page.getByRole("button", { name: /Buy (solar|steam) skiff/ })).toHaveCount(0);
  await expect(page.locator('[data-testid^="refit-"]')).toHaveCount(0);
  await page.getByRole("button", { name: /Buy sail skiff/ }).click();
  await page.getByRole("tab", { name: PAGES.ship }).click();
  const laid = page.getByTestId("laid-up");
  await expect(laid).toContainText(DRIVES.sail.name);
  await laid.getByRole("button", { name: /^Change to it/ }).click();
  await expect(laid).toContainText(game.called);
});
