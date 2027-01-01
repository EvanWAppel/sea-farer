import { expect, test } from "@playwright/test";
import { EDGE_CARD, EDGE_WORDS } from "../src/content/edge-words";
import { FOLLOWER, RELICS } from "../src/content/rim";
import { addBeast, addRelic, outThere, siteBy } from "../test/helpers/edge";
import { withMiddle } from "../test/helpers/hub";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Out at the rim, with an island for home, which a save has to have, and one in the middle. */
const afar = () => {
  const game = withMiddle(outThere());
  game.ship.hold.metal = RELICS.stiller.amount * 2;
  game.ship.hold.provisions = 20;
  return game;
};

test("anchor beside old machinery and feed it, by key and by button", async ({ page }) => {
  const game = afar();
  addRelic(game, "stiller", { x: game.ship.x + 60 });
  await open(page, game);
  const card = page.getByRole("region", { name: RELICS.stiller.name });
  await expect(card).toContainText(EDGE_CARD.idle);
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyB");
  await expect(page.getByText(EDGE_WORDS.relicFed.stiller)).toBeVisible();
  await expect(page.getByTestId("edge-now")).toHaveText("Going, for 4 days more.");
  await card.getByRole("button", { name: "Feed it 4 metal (B)" }).click();
  await expect(page.getByTestId("edge-now")).toHaveText("Going, for 8 days more.");
  await expect(page.getByTestId("edge-bar")).toBeVisible();
  await expect(card.getByRole("button")).toBeDisabled();
});

for (const [what, share, times] of [
  ["a rich place is said to be rich", 1, 1],
  ["a place like any other isn't", 0.2, 0],
] as const)
  test(what, async ({ page }) => {
    const game = afar();
    const site = siteBy(game);
    Object.assign(site, { max: site.max * share, stock: site.stock * share });
    game.world.sites = [site];
    await open(page, game);
    await expect(page.getByTestId("site")).toBeVisible();
    await expect(page.getByTestId("rich")).toHaveCount(times);
  });

test("make a friend of the follower", async ({ page }) => {
  const game = afar();
  game.ship.anchored = true;
  addBeast(game, "follower", FOLLOWER.keeps);
  await open(page, game);
  const card = page.getByRole("region", { name: "The follower" });
  await expect(card).toContainText("It would like 4 more provisions.");
  await card.getByRole("button", { name: "Throw it 4 provisions (B)" }).click();
  await expect(page.getByTestId("edge-now")).toHaveText(EDGE_CARD.fond);
  await expect(card.getByRole("button")).toHaveCount(0);
});

test("the key says so when there is nothing to feed", async ({ page }) => {
  await open(page, afar());
  await page.keyboard.press("KeyB");
  await expect(page.getByText(EDGE_CARD.nothing)).toBeVisible();
});
