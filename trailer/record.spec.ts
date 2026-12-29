// Watch the whole film before it is shared. The crew swears by design, and only hiding the notices
// and the choice of planet keep that off the screen: a change to the game's words can put it back
// with every scene still passing.
import { readFileSync } from "node:fs";
import { test } from "@playwright/test";
import { open } from "../e2e/open";
import { TITLE } from "../src/content/text";
import type { ThemeId } from "../src/content/themes";
import { VIEW } from "../src/content/view";
import { discZoom } from "../src/render/camera";
import { newGame } from "../src/sim/game";
import type { Vec } from "../src/sim/geometry";
import { type Island, islandById } from "../src/sim/world";
import { SIZE, Stage } from "./stage";
import {
  besideWork,
  farLand,
  fight,
  forTheEdge,
  homeAt,
  islandOf,
  late,
  PLANET,
  passing,
  underWay,
} from "./states";

/** Makes the ship the Tolerable Bucket. */
const LUCK = 7;
const MIDDLE = { x: SIZE.width / 2, y: SIZE.height / 2 };
/** How big the whole planet is drawn when all of it is on the screen. */
const WHOLE = discZoom(SIZE.width, SIZE.height);
/** How far the wheel has to turn to take the view from one zoom to another. */
const turnFor = (from: number, to: number) => Math.log(from / to) / VIEW.wheel;
/** Where on the screen somewhere is when the whole planet is. */
const onWhole = (at: Vec) => ({ x: MIDDLE.x + at.x * WHOLE, y: MIDDLE.y + at.y * WHOLE });
/** Whether that is clear of everything the game lays over the chart. */
const isClear = ({ x, y }: Vec) => x > 330 && x < 940 && y > 110 && y < 600;

test("01 opening", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "01-opening");
  const { page } = stage;
  // The luck of a new game is random. This one's gives the ship a name that can be shown to anybody.
  await page.addInitScript((luck) => {
    crypto.getRandomValues = (into) => {
      if (into instanceof Uint32Array) into.fill(luck);
      return into;
    };
  }, LUCK);
  await page.goto("/");
  await stage.card({ line: TITLE.tagline });
  await stage.sync();
  stage.roll();
  await stage.wait(3);
  await stage.noCard();
  await stage.wait(0.7);
  await page.getByRole("button", { name: TITLE.start }).click();
  await stage.wait(0.6);
  await stage.caption("Start with one small boat", "left");
  await stage.wait(2.2);
  await page.keyboard.press("KeyE");
  for (let i = 0; i < 2; i++) await page.keyboard.press("KeyW");
  await stage.wait(2);
  await page.keyboard.down("KeyD");
  await stage.wait(0.9);
  await page.keyboard.up("KeyD");
  await stage.wait(2.4);
  await stage.wrap();
});

test("02 chart", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "02-chart");
  const { page } = stage;
  const game = underWay();
  await open(page, game);
  await stage.sync();
  stage.roll();
  await stage.wait(0.4);
  await stage.wheel(MIDDLE, turnFor(VIEW.zoom.start, WHOLE) + 80, 2.6);
  await stage.caption("Chart a whole flat planet", "low");
  await stage.wait(1.8);
  // Then in on an island a long way from home. With the pointer this much further out than the
  // island, the island is in the middle of the screen when the zoom gets there.
  const closeTo = (island: Island) => Math.min(0.4, 200 / island.reach);
  const pointer = (island: Island) => {
    const past = closeTo(island) / (closeTo(island) - WHOLE);
    return onWhole({ x: island.x * past, y: island.y * past });
  };
  const land = farLand(game, (island) => isClear(pointer(island)));
  await stage.wheel(pointer(land), -turnFor(closeTo(land), WHOLE), 2.8);
  await stage.wait(1.4);
  await stage.wrap();
});

test("03 islands", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "03-islands");
  const { page } = stage;
  const fresh = newGame(PLANET);
  const wanted: ThemeId[] = ["ruins", "gardens", "rock", "marsh", "shoals", "pinewood"];
  const islands = wanted.flatMap((theme) => islandOf(fresh, theme) ?? []).slice(0, 3);
  for (const [i, island] of islands.entries()) {
    await open(page, passing(island.id));
    for (let z = 0; z < 2; z++) await page.keyboard.press("Equal");
    if (i === 0) await stage.sync();
    await stage.caption("Find what each island is good for", "low");
    await stage.wait(0.45);
    stage.roll();
    await stage.wait(2.2);
    stage.cut();
  }
  await stage.wrap();
});

test("04 work", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "04-work");
  const { page } = stage;
  await open(page, besideWork("fish"));
  for (let z = 0; z < 2; z++) await page.keyboard.press("Equal");
  await stage.sync();
  stage.roll();
  await stage.wait(0.7);
  await page.keyboard.press("KeyE");
  await page.keyboard.press("Digit3");
  await stage.caption("Anchor, and put the crew to work", "left");
  await stage.wait(3.8);
  await stage.wrap();
});

test("05 harbour", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "05-harbour");
  const { page } = stage;
  // Close in, with the harbour above the ship and clear of the cards along the bottom.
  const closer = 5;
  const zoom = VIEW.zoom.start * VIEW.step ** closer;
  for (const level of [1, 3, 5]) {
    await open(page, homeAt(level, zoom, { x: -40, y: -120 }));
    for (let z = 0; z < closer; z++) await page.keyboard.press("Equal");
    if (level === 1) await stage.sync();
    await stage.caption("Build up a home port", "left");
    await stage.wait(0.45);
    stage.roll();
    await stage.wait(1.6);
    if (level === 5) {
      // Ashore, where the page has all of the screen.
      await stage.noCaption();
      await page.keyboard.press("KeyF");
      await stage.wait(2.4);
    }
    stage.cut();
  }
  await stage.wrap();
});

test("06 fight", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "06-fight");
  const { page } = stage;
  await open(page, fight(), "turn");
  await stage.sync();
  stage.roll();
  await stage.caption("Settle disagreements turn by turn", "panel");
  await stage.wait(1.3);
  // The keys for the orders in `ORDERS`. First the guns, at the hull.
  await page.keyboard.press("KeyX");
  await stage.wait(0.6);
  await page.keyboard.press("Digit2");
  await stage.wait(1.9);
  // Their turn, which they take a step at a time.
  await page.keyboard.press("Space");
  await page.getByTestId("turn").getByText("Your turn").waitFor();
  await stage.wait(1);
  await stage.noCaption();
  // And over the rail.
  await page.keyboard.press("Digit3");
  await stage.wait(2.8);
  await stage.wrap();
});

test("07 powers", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "07-powers");
  const { page } = stage;
  const game = late();
  await open(page, game);
  await page.keyboard.press("KeyM");
  await stage.wait(0.8);
  await stage.sync();
  stage.roll();
  await stage.caption("Four other powers want it too", "low");
  await stage.wait(0.8);
  const home = onWhole(islandById(game.world, game.home));
  await stage.wheel(home, -turnFor(WHOLE * 1.9, WHOLE), 4.6);
  await stage.wait(0.4);
  await stage.wrap();
});

test("08 edge", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "08-edge", { notices: true });
  const { page } = stage;
  await open(page, forTheEdge(850));
  await stage.sync();
  stage.roll();
  await stage.caption("And mind the edge", "left");
  await page.getByText(/You go over the edge/).waitFor({ timeout: 30_000 });
  // Home, and another boat, come up with those words. The scene stops short of them.
  stage.cut(0.3);
  await stage.wrap();
});

test("09 closing", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "09-closing");
  await stage.page.goto("/");
  // Run from the top of the repo, as `pnpm trailer` does.
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  await stage.card({ title: TITLE.name, small: `Version ${version} · in development` });
  await stage.sync();
  stage.roll();
  await stage.wait(3.4);
  await stage.wrap();
});
