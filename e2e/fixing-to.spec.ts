import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { harlan, odalee, purl, tiny } from "../src/content/seas/fixing-to-words";
import { post } from "../src/content/seas/over-my-dead-body-words";
import { TEST_WORDS } from "../src/content/test-games";
import { claimCards } from "../src/sim/claiming";
import { embarkInSea, type Game, obey } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { remember, tradePaused } from "../src/sim/sea-memory";
import { finishTalk } from "../src/sim/sea-talk";
import { ticksIn } from "../src/sim/state";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

const name = "Fixing To";
function start() {
  const entry = testSeas().find((s) => s.name === name);
  if (!entry) throw Error(name);
  const g = embarkInSea("porches", entry.id);
  g.memory.introduced = true;
  return g;
}
test("the picker offers a frigate in Fixing To after the rim", async ({ page }) => {
  await choose(page, { motion: "less", text: 200 });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page
    .locator(".test-seas")
    .getByRole("button", { name: /Fixing To/ })
    .click();
  await expect(page.getByTestId("status")).toBeAttached();
  await expect.poll(() => page.evaluate((key) => !!localStorage.getItem(key), TEST)).toBe(true);
  const g = parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true);
  expect(g.world.regions[g.region]?.name).toBe(name);
  expect(g.ship.kind).toBe("frigate");
});

test("sit down on Theirs, then resume Emmett's story at 200%", async ({ page }) => {
  const g = start();
  const island = g.world.islands.find((i) => i.name === "Theirs");
  if (!island) throw Error();
  anchorBy(g, island);
  await choose(page, { motion: "less", text: 200 });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const pilot = page.getByRole("dialog", { name: "Hod" });
  await expect(pilot).toContainText(
    "In a minute they'll tell you how I should've brought the boat in. Say thank you. It's quicker.",
  );
  await pilot.getByRole("button", { name: "Go on" }).click();
  const panel = page.getByRole("dialog", { name: "Purl Tansy" });
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(panel).toContainText("enemy");
  await next.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog");
  await expect(claim.getByRole("img", { name: /Purl/ })).toHaveAttribute(
    "src",
    /\/fixing-to\/purl\.jpg$/,
  );
  await claim.getByRole("button", { name: "Sit down", exact: true }).click();
  await expect(claim).toContainText("Emmett's chair");
  await claim.getByRole("button", { name: "Go on" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await expect(claim).toContainText("nine days");
  expect(await claim.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("read Harlan his page, drill once and still choose the ordinary fourth answer", async ({
  page,
}) => {
  const g = start();
  anchorBy(g, claimAround(g, "Ours"));
  const m = g.seas[name];
  if (!m) throw Error(name);
  m.facts.Ours = true;
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const next = panel.getByRole("button", { name: "Go on" });
  const button = panel.getByRole("button", { name: "HOLD MY DRINK" });
  await panel.getByRole("button", { name: "Read Harlan his page" }).click();
  await expect(button).toHaveCount(0);
  for (let n = 0; n < 7; n++) await next.click();
  await panel.getByRole("button", { name: /How often was it the best one/ }).click();
  await expect(button).toHaveCSS("animation-name", "none");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await button.click();
  await expect(panel).toContainText("standing ovation");
  await next.click();
  await expect(button).toHaveCount(0);
  await panel.getByRole("button", { name: "I don't know.", exact: true }).click();
  await expect(panel).toContainText("Well, hell. Me neither.");
  await next.click();
  await expect(panel.getByRole("button", { name: "Ask Harlan" })).toBeVisible();
});

function dock(g: Game, place: string) {
  const land = g.world.islands.find((i) => i.name === place);
  const sea = land && g.world.regions[land.region];
  if (!land || !sea) throw Error(place);
  g.region = land.region;
  anchorBy(g, land);
  remember(g, { sea: sea.name }).arrived = true;
  return land.id;
}
function answer(g: Game, says: string) {
  const c = claimCards(g).find((c) => c.card.choices.some((a) => a.says === says));
  if (!c) throw Error(says);
  const cmd = {
    type: "respond",
    island: c.island,
    step: c.step,
    choice: c.card.choices.findIndex((a) => a.says === says),
  } as const;
  expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  if (g.claims.reply) expect(obey(g, cmd)[0]?.type).not.toBe("refused");
}
function whoseIdea() {
  const g = start();
  claimAround(g, "Ours");
  dock(g, "Ours");
  Object.assign(remember(g, { sea: name }).facts, {
    safe: true,
    [harlan]: true,
    [purl]: true,
    [tiny]: true,
    [odalee]: true,
  });
  return g;
}
function reward(ending: string) {
  const g = whoseIdea();
  answer(g, ending);
  return g;
}

test("Nobody's shows the shorter anthem with Odalee's reply", async ({ page }) => {
  const g = whoseIdea();
  remember(g, { sea: name }).facts.Ours = true;
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  for (let n = 0; n < 4; n++) await panel.getByRole("button", { name: "Go on" }).click();
  await panel.getByRole("button", { name: "Nobody's.", exact: true }).click();
  await expect(panel.getByRole("img", { name: /Harlan/ })).toHaveAttribute(
    "src",
    /outcomes\/fixing-to\/nobody\.jpg$/,
  );
});

test("a saved correction spends the stamped form only on Go on", async ({ page }) => {
  const g = reward("Nobody's.");
  dock(g, "Good Behaviour");
  answer(g, "Hold the hearing here");
  dock(g, "Pechat");
  answer(g, "Take a blank form");
  dock(g, "Good Behaviour");
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const saved = async () =>
    parseSave(await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST), true);
  await page.getByRole("button", { name: /Take back .*Use the stamped form/ }).click();
  await expect.poll(async () => (await saved()).claims.reply).not.toBeNull();
  expect((await saved()).seas.Kopekiya?.facts.blank).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Go on", exact: true }).click();
  await expect.poll(async () => (await saved()).seas["The Asylum"]?.facts.stamped).toBe(true);
  expect((await saved()).seas.Kopekiya?.facts.blank).toBeUndefined();
});

test("Reg can reopen trade at Scuttle after Plongar is gone", async ({ page }) => {
  const g = reward("Mine.");
  const id = dock(g, "Scuttle");
  answer(g, "Declare it solved");
  claimAround(g, "Well Away", "Scuttle");
  dock(g, "Well Away");
  answer(g, "Leave it on");
  claimAround(g, "Glare");
  dock(g, "Glare");
  Object.assign(remember(g, { sea: "Over My Dead Body" }).facts, {
    started: true,
    post: post.length,
  });
  for (const s of [
    "Sit down",
    "Plongar the Relentless",
    "Finish the list",
    "Give them the list",
    "Send the list",
  ])
    answer(g, s);
  g.tick += ticksIn(2);
  dock(g, "Scuttle");
  finishTalk(g, "aboard", 0); // Why the list
  finishTalk(g, "aboard", 0); // The letter home
  expect(tradePaused(g, id)).toBe(true);
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const go = panel.getByRole("button", { name: "Go on", exact: true });
  await go.click(); // It has come back worse
  await go.click(); // Box nine
  await panel.getByRole("button", { name: "Dead", exact: true }).click();
  await panel.getByRole("button", { name: /Put a dash in box nine/ }).click();
  await panel.getByRole("button", { name: "Go on", exact: true }).click();
  await expect
    .poll(async () => {
      const file = await page.evaluate((k) => localStorage.getItem(k) ?? "", TEST);
      return tradePaused(parseSave(file, true), id);
    })
    .toBe(false);
});
