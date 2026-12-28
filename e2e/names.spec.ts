import { expect, type Page, test } from "@playwright/test";
import { crewName, crewRegion, officialName, officialRegion } from "../src/app/places";
import { CLAIMING, ISLAND_CARD } from "../src/content/empire-words";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import { PLACE, SITE } from "../src/content/text";
import { type Game, newGame } from "../src/sim/game";
import { type Island, islandById } from "../src/sim/world";
import { anchorBy, anchorClear, anchorHome } from "../test/helpers/game";
import { emptyIslands } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { reopen, withYard } from "./harbour";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const level = (page: Page) => page.getByTestId("home-level");

/** At anchor at home, beside none of its places to work. */
function atHome(): Game {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  return game;
}

/** At anchor beside an island nobody holds, clear of its places to work. */
function byEmptyIsland(): { game: Game; island: Island } {
  const game = newGame("Gasket Proper");
  const island = emptyIslands(game).find((i) => anchorClear(game, i));
  if (!island) throw new Error("no island with a side clear of its sites");
  island.seen = true;
  return { game, island };
}

/** The two names of an island, which a test can only tell apart if they differ. */
function namesOf(game: Game, island: number): { name: string; nick: string } {
  const [name, nick] = [officialName(game, island), crewName(game, island)];
  expect(nick).not.toBe(name);
  expect(name).not.toContain(nick);
  return { name, nick };
}

test("an island's card and the dialog ashore say what the crew calls it, under the chart's name", async ({
  page,
}) => {
  // An island of the player's.
  const held = withYard();
  const { name, nick } = namesOf(held.game, held.port.island);
  await open(page, held.game);
  await expect(card(page, name).getByRole("heading")).toHaveText(name);
  await expect(card(page, name).getByTestId("crew-name")).toHaveText(PLACE.crewCalls(nick));
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  await expect(ashore.getByRole("heading", { level: 2 }).first()).toHaveText(name);
  await expect(ashore.locator("header").getByTestId("crew-name")).toHaveText(PLACE.crewCalls(nick));

  // Somebody else's harbour.
  const abroad = gameInPort();
  const theirs = namesOf(abroad.game, abroad.port.island);
  await reopen(page, abroad.game);
  await expect(card(page, theirs.name).getByTestId("crew-name")).toHaveText(
    PLACE.crewCalls(theirs.nick),
  );
  await page.keyboard.press("KeyF");
  const port = page.getByRole("dialog", { name: theirs.name });
  await expect(port.locator("header").getByTestId("crew-name")).toHaveText(
    PLACE.crewCalls(theirs.nick),
  );

  // Home, which the chart's card calls home and the crew calls what they call the island.
  const game = atHome();
  const home = namesOf(game, game.home);
  await reopen(page, game);
  await expect(card(page, SITE.home).getByTestId("crew-name")).toHaveText(
    PLACE.crewCalls(home.nick),
  );
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: SITE.home });
  await expect(dialog.locator("header").getByTestId("crew-name")).toHaveText(
    PLACE.crewCalls(home.nick),
  );

  // And an island that is nobody's yet.
  const empty = byEmptyIsland();
  const free = namesOf(empty.game, empty.island.id);
  await reopen(page, empty.game);
  await expect(card(page, free.name).getByTestId("crew-name")).toHaveText(
    PLACE.crewCalls(free.nick),
  );
});

test("the bar says which region the ship is in by the chart's name for it", async ({ page }) => {
  const game = atHome();
  const [name, nick] = [officialRegion(game, game.region), crewRegion(game, game.region)];
  expect(nick).not.toBe(name);
  await open(page, game);
  await expect(page.getByTestId("region")).toHaveText(name);

  // And in another region, that one's.
  const away = newGame("Gasket Proper");
  const island = emptyIslands(away).find((i) => officialRegion(away, i.region) !== name);
  if (!island) throw new Error("no island in another region");
  anchorBy(away, island);
  away.region = island.region;
  expect(crewRegion(away, away.region)).not.toBe(officialRegion(away, away.region));
  await reopen(page, away);
  await expect(page.getByTestId("region")).toHaveText(officialRegion(away, away.region));
  await expect(page.getByTestId("region")).not.toContainText(crewRegion(away, away.region));
});

test("the ways to claim an island name it as the chart does", async ({ page }) => {
  const { game, island } = byEmptyIsland();
  const { name, nick } = namesOf(game, island.id);
  await open(page, game);
  await expect(card(page, name).getByRole("button", { name: /^Claim it/ })).toHaveText(
    `${ISLAND_CARD.claim} (C)`,
  );
  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog", { name: CLAIMING.title(name) });
  await expect(claim.getByRole("heading", { level: 2 })).toHaveText(CLAIMING.title(name));
  const ways = claim.locator(".way");
  await expect(ways).not.toHaveCount(0);
  for (const way of await ways.all()) {
    const how = ((await way.getAttribute("data-testid")) ?? "").replace("claim-", "");
    const words = CLAIMING.ways[how as keyof typeof CLAIMING.ways];
    await expect(way.getByRole("button")).toHaveText(words.name(name));
    await expect(way).toHaveAttribute("aria-label", words.name(name));
    await expect(way.getByRole("button")).not.toContainText(nick);
  }
});

test("home's level is on home's card, and on no other", async ({ page }) => {
  const first = HARBOUR_LEVELS[0]?.name ?? "";
  const game = atHome();
  await open(page, game);
  await expect(card(page, SITE.home).getByTestId("home-level")).toHaveText(first);
  await expect(level(page)).toHaveCount(1);

  // Coming up to home, before the anchor is down.
  const coming = atHome();
  Object.assign(coming.ship, { anchored: false });
  await reopen(page, coming);
  await expect(card(page, SITE.home).getByRole("button", { name: /^Anchor/ })).toBeVisible();
  await expect(card(page, SITE.home).getByTestId("home-level")).toHaveText(first);

  // An island of the player's, somebody else's harbour, and an island that is nobody's.
  const held = withYard();
  const abroad = gameInPort();
  const empty = byEmptyIsland();
  const others: [Game, number][] = [
    [held.game, held.port.island],
    [abroad.game, abroad.port.island],
    [empty.game, empty.island.id],
  ];
  for (const [other, island] of others) {
    await reopen(page, other);
    const { name } = namesOf(other, island);
    await expect(card(page, name).getByTestId("crew-name")).toBeVisible();
    await expect(level(page)).toHaveCount(0);
    // Nor coming up to it.
    Object.assign(other.ship, { anchored: false });
    expect(islandById(other.world, island).id).toBe(island);
    await reopen(page, other);
    await expect(card(page, name).getByRole("button", { name: /^Anchor/ })).toBeVisible();
    await expect(level(page)).toHaveCount(0);
  }
});
