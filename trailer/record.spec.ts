// Watch the whole film before it is shared. A scene fails if a swear word is to be seen in it (see
// clean.ts), but nobody has taught it taste. `pnpm trailer` ends by making sheets of the film to look at.
import { readFileSync } from "node:fs";
import { test } from "@playwright/test";
import { open } from "../e2e/open";
import { PAGES } from "../src/content/fleet-words";
import { HULLS } from "../src/content/hulls";
import { QUEUE_WORDS } from "../src/content/levels";
import { PERKS } from "../src/content/perks";
import { RECORD } from "../src/content/record-words";
import { TITLE } from "../src/content/text";
import type { ThemeId } from "../src/content/themes";
import { VIEW } from "../src/content/view";
import { discZoom } from "../src/render/camera";
import type { Vec } from "../src/sim/geometry";
import type { Island } from "../src/sim/world";
import { SIZE, Stage } from "./stage";
import {
  almostLevelled,
  atWorkshop,
  besideWork,
  farLand,
  fight,
  forTheEdge,
  fresh,
  islandOf,
  LUCK,
  late,
  offShelf,
  passing,
  stormComing,
  underSteam,
  underWay,
} from "./states";

const MIDDLE = { x: SIZE.width / 2, y: SIZE.height / 2 };
/** How big the whole planet is drawn when all of it is on the screen. */
const WHOLE = discZoom(SIZE.width, SIZE.height);
/** How far the wheel has to turn to take the view from one zoom to another. */
const turnFor = (from: number, to: number) => Math.log(from / to) / VIEW.wheel;
/** Where on the screen somewhere is when the whole planet is. */
const onWhole = (at: Vec) => ({ x: MIDDLE.x + at.x * WHOLE, y: MIDDLE.y + at.y * WHOLE });
/** Whether that is clear of everything the game lays over the chart. */
const isClear = ({ x, y }: Vec) => x > 330 && x < 940 && y > 110 && y < 600;

/** Which key gives each order in a fight. See `ordersFor` in src/app/orders.ts. */
const AIM_KEYS = { rig: "Digit1", hull: "Digit2", crew: "Digit2" } as const;
const ARM_KEYS = { muskets: "KeyZ", guns: "KeyX", chaser: "KeyC" } as const;
const STEP_KEYS = { ahead: "KeyW", port: "KeyQ", starboard: "KeyE" } as const;

test("01 opening", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "01-opening");
  const { page } = stage;
  await page.addInitScript((luck) => {
    crypto.getRandomValues = (into) => {
      if (into instanceof Uint32Array) into.fill(luck);
      return into;
    };
  }, LUCK);
  await page.goto("/");
  await stage.sync();
  stage.roll();
  await stage.wait(2.6);
  await stage.cut();
  await page.getByRole("button", { name: TITLE.start }).click();
  for (let z = 0; z < 2; z++) await page.keyboard.press("Equal");
  await stage.wait(1.2);
  stage.roll();
  await stage.caption("You begin with one small boat", "left");
  await stage.wait(0.7);
  await page.keyboard.press("KeyE");
  for (let i = 0; i < 2; i++) await page.keyboard.press("KeyW");
  await stage.wait(1.7);
  await page.keyboard.down("KeyD");
  await stage.wait(0.8);
  await page.keyboard.up("KeyD");
  await stage.wait(1);
  await stage.wrap();
});

test("02 chart", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "02-chart");
  const { page } = stage;
  const game = underWay();
  await open(page, game);
  await stage.sync();
  stage.roll();
  await stage.wait(0.2);
  await stage.wheel(MIDDLE, turnFor(VIEW.zoom.start, WHOLE) + 80, 1.7);
  await stage.caption("This is all of it", "low");
  await stage.wait(1.5);
  // Then in on an island a long way from home. With the pointer this much further out than the
  // island, the island is in the middle of the screen when the zoom gets there.
  const closeTo = (island: Island) => Math.min(0.4, 200 / island.reach);
  const pointer = (island: Island) => {
    const past = closeTo(island) / (closeTo(island) - WHOLE);
    return onWhole({ x: island.x * past, y: island.y * past });
  };
  const land = farLand(game, (island) => isClear(pointer(island)));
  await stage.noCaption();
  await stage.wheel(pointer(land), -turnFor(closeTo(land), WHOLE), 2);
  await stage.wait(0.7);
  await stage.wrap();
});

test("03 islands", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "03-islands");
  const { page } = stage;
  const wanted: ThemeId[] = ["ruins", "gardens", "rock", "marsh", "shoals", "pinewood"];
  const [island] = wanted.flatMap((theme) => islandOf(fresh(), theme) ?? []);
  if (!island) throw new Error("no island to pass");
  await open(page, passing(island.id));
  for (let z = 0; z < 2; z++) await page.keyboard.press("Equal");
  await stage.sync();
  await stage.caption("Find out what each island is good for", "low");
  await stage.wait(0.45);
  stage.roll();
  await stage.wait(2.4);
  await stage.cut();
  await open(page, besideWork("fish"));
  for (let z = 0; z < 2; z++) await page.keyboard.press("Equal");
  await stage.caption("Then take it", "left");
  await stage.wait(0.45);
  stage.roll();
  await stage.wait(0.4);
  await page.keyboard.press("KeyE");
  await page.keyboard.press("Digit3");
  await stage.wait(2.8);
  await stage.wrap();
});

test("04 deep", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "04-deep");
  const { page } = stage;
  // As far as a skiff goes, and it turns along the edge.
  await open(page, offShelf("skiff", -260));
  await stage.sync();
  await stage.caption("Stay where it is shallow", "low");
  await stage.wait(0.45);
  stage.roll();
  await stage.wait(1.3);
  await page.keyboard.down("KeyD");
  await stage.wait(1.2);
  await page.keyboard.up("KeyD");
  await stage.wait(0.8);
  await stage.cut();

  // Home, for something that can go out there.
  const closer = 4;
  const zoom = VIEW.zoom.start * VIEW.step ** closer;
  await open(page, atWorkshop(zoom, { x: -40, y: -120 }));
  for (let z = 0; z < closer; z++) await page.keyboard.press("Equal");
  await stage.caption("Or build a bigger boat", "left");
  await stage.wait(0.45);
  stage.roll();
  await stage.wait(1.5);
  // The harbour's page is up for a moment before its paper is drawn, so that isn't kept.
  await stage.cut();
  await stage.noCaption();
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: PAGES.workshop }).click();
  await page.getByRole("tab", { name: QUEUE_WORDS.categories.boats }).click();
  await stage.wait(0.6);
  stage.roll();
  await stage.wait(1.2);
  await page.getByRole("button", { name: QUEUE_WORDS.addOne(HULLS.sloop.name) }).click();
  await stage.wait(1.9);
  await stage.cut();

  await open(page, offShelf("sloop", -120));
  await stage.caption("That will do", "low");
  await stage.wait(0.45);
  stage.roll();
  await stage.wait(2.8);
  await stage.wrap();
});

test("05 level", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "05-level");
  const { page } = stage;
  await open(page, almostLevelled(), "level-room");
  await stage.sync();
  stage.roll();
  await stage.wait(1.5);
  await page.getByRole("button", { name: RECORD.open }).click();
  await stage.caption("Every level is a choice of two things", "low");
  await stage.wait(1.8);
  const { name } = PERKS.clean;
  await page.getByRole("button", { name: RECORD.button(RECORD.choose, name) }).click();
  await stage.wait(0.9);
  await page.getByRole("button", { name: RECORD.button(RECORD.sure, name) }).click();
  await stage.wait(1);
  await stage.wrap();
});

test("06 storm", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "06-storm");
  const { page } = stage;
  await open(page, stormComing(7), "status", undefined, true);
  await stage.sync();
  stage.roll();
  await stage.wait(0.6);
  await stage.caption("When a storm comes, anchor", "left");
  await stage.wait(1.8);
  await page.keyboard.press("KeyE");
  await stage.wait(1);
  await page.keyboard.press("KeyX");
  await stage.caption("It will get bored first", "left");
  await page.getByTestId("sky").waitFor({ state: "detached" });
  await stage.wait(0.6);
  await stage.wrap();
});

test("07 steam", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "07-steam");
  const { page } = stage;
  await open(page, underSteam());
  for (let z = 0; z < 3; z++) await page.keyboard.press("Equal");
  await stage.sync();
  await stage.caption("Or burn coal, and ignore the wind", "left");
  await stage.wait(1.5);
  stage.roll();
  await stage.wait(3);
  await stage.wrap();
});

test("08 fight", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "08-fight");
  const { page } = stage;
  const { game, orders } = fight();
  await open(page, game, "turn");
  await stage.sync();
  stage.roll();
  await stage.caption("Settle disagreements in turns", "map");
  await stage.wait(1.2);
  let turns = 0;
  for (const act of orders) {
    if (act.do === "sail") {
      for (const step of act.path) await page.keyboard.press(STEP_KEYS[step]);
      await stage.wait(0.3);
    } else if (act.do === "fire") {
      await page.keyboard.press(ARM_KEYS[act.by ?? "muskets"]);
      await stage.wait(0.35);
      await page.keyboard.press(AIM_KEYS[act.aim]);
      await stage.wait(0.8);
    } else if (act.do === "end") {
      // Theirs, which they take a step at a time.
      await page.keyboard.press("Space");
      if (++turns === 1) await stage.noCaption();
      await page.getByTestId("turn").getByText("Your turn").waitFor();
      await stage.wait(0.45);
    } else if (act.do === "board") {
      await page.keyboard.press("Digit3");
      await stage.wait(2.3);
    } else throw new Error(`no key is known for ${act.do}`);
  }
  await stage.wrap();
});

test("09 late", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "09-late");
  const { page } = stage;
  const closer = 2;
  const zoom = VIEW.zoom.start * VIEW.step ** closer;
  const game = late(zoom, { x: 330, y: 60 });
  await open(page, game);
  for (let z = 0; z < closer; z++) await page.keyboard.press("Equal");
  await stage.sync();
  stage.roll();
  await stage.wait(0.3);
  await stage.caption("Give it a hundred days", "left");
  await stage.wait(2.8);
  await stage.noCaption();
  await stage.wheel(MIDDLE, turnFor(zoom, WHOLE) + 80, 2);
  await stage.caption("Four other powers want it too", "low");
  await stage.wait(2);
  await stage.wrap();
});

test("10 edge", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "10-edge");
  const { page } = stage;
  await open(page, forTheEdge(850));
  await stage.sync();
  stage.roll();
  await stage.caption("Mind the edge", "left");
  // Home, and another boat, come up with those words. The scene stops short of them.
  await stage.cutBefore("You go over the edge", 0.25);
  await stage.wrap();
});

test("11 closing", async ({ browser, baseURL }) => {
  const stage = await Stage.open(browser, baseURL, "11-closing");
  await stage.page.goto("/");
  // Run from the top of the repo, as `pnpm trailer` does.
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  await stage.card({ title: TITLE.name, small: `Version ${version} · in development` });
  await stage.sync();
  stage.roll();
  await stage.wait(3);
  await stage.wrap();
});
