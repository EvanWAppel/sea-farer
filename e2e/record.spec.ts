import { expect, type Page, test } from "@playwright/test";
import { CAPTAIN_WORDS } from "../src/content/captain-words";
import { DRIVES } from "../src/content/drives";
import { EMPIRE } from "../src/content/empire-words";
import { YARD } from "../src/content/fleet-words";
import { LEVEL_CARD } from "../src/content/levels";
import { PERKS } from "../src/content/perks";
import { RECORD } from "../src/content/record-words";
import { STANDING_WORDS, STANDINGS, type Standing } from "../src/content/standing";
import { xpFor } from "../src/sim/experience";
import { layUp } from "../test/helpers/fleet";
import { commission } from "../test/helpers/routes";
import { richHome } from "./harbour";
import { open, showFlagship } from "./open";
import { atLevel, overstretched } from "./screens";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/record-${name}.png`, animations: "disabled" });
const settings = (page: Page, some: object) =>
  page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    JSON.stringify(some),
  );
const record = (page: Page) => page.getByRole("dialog", { name: RECORD.title });
const said = (page: Page) => record(page).getByTestId("said");
const button = (page: Page, says: string, name: string) =>
  record(page).getByRole("button", { name: RECORD.button(says, name), exact: true });
const waiting = (page: Page) => page.getByTestId("choices-waiting");
/** Presses count for nothing for a moment after one that changed the button. */
const settled = (page: Page) => page.waitForTimeout(450);
/** The name of whatever the keyboard is on. */
const focused = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
async function tabTo(page: Page, name: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if ((await focused(page)) === name) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never gets to ${name}`);
}

test("a choice is made with the keyboard alone, by pressing one button twice", async ({ page }) => {
  await open(page, atLevel(3));
  await expect(waiting(page)).toHaveText(/2 choices waiting/);
  await page.keyboard.press("KeyI");
  await expect(record(page)).toBeVisible();
  await expect(record(page).getByTestId("record-level")).toContainText(
    "Level 3. 0% of the way to level 4.",
  );
  // The earliest comes first, and each says beside it that it is for good.
  await expect(record(page).getByTestId("choices").locator("h4")).toHaveText([
    `Level 2 ${RECORD.forGood}`,
    `Level 3 ${RECORD.forGood}`,
  ]);
  const { hands, rations } = PERKS;
  await expect(button(page, RECORD.choose, hands.name)).toBeFocused();
  // For whoever can't see the page: what the page is, and what each button would bring.
  await expect(record(page).getByRole("group", { name: RECORD.about })).toBeVisible();
  for (const { name, does } of [hands, rations])
    await expect(button(page, RECORD.choose, name)).toHaveAccessibleDescription(
      `${does} ${RECORD.forGood}`,
    );
  await shot(page, "choices");

  // Once says which. A key held down says no more than that.
  await tabTo(page, RECORD.button(RECORD.choose, hands.name));
  await page.keyboard.down("Enter");
  // However long it is held.
  await settled(page);
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(button(page, RECORD.sure, hands.name)).toBeFocused();
  await expect(button(page, RECORD.sure, hands.name)).toHaveText(RECORD.sure);
  await expect(said(page)).toHaveText(RECORD.again(hands.name, rations.name));
  await expect(said(page)).toHaveRole("status");
  await shot(page, "armed");
  // Going on to the next takes it back.
  await page.keyboard.press("Tab");
  await expect(button(page, RECORD.choose, hands.name)).toBeVisible();
  await expect(said(page)).toBeEmpty();
  await settled(page);
  await page.keyboard.press("Enter");
  await settled(page);
  await page.keyboard.press("Space");
  await expect(said(page)).toHaveText(RECORD.done(rations.name));
  await expect(record(page).getByTestId("pair-2")).toBeHidden();
  await expect(record(page).getByTestId("chosen")).toContainText(rations.name);
  // The next choice has both the ring and the keyboard.
  await expect(button(page, RECORD.choose, PERKS.lookout.name)).toBeFocused();
  await expect(button(page, RECORD.choose, PERKS.lookout.name)).toHaveCSS("outline-width", "3px");
  await shot(page, "chosen");

  // The same key closes it, and the HUD has one fewer.
  await page.keyboard.press("KeyI");
  await expect(record(page)).toBeHidden();
  await expect(waiting(page)).toHaveText(/1 choice waiting/);
});

test("a slow computer doesn't make a double click a choice", async ({ page }) => {
  await open(page, atLevel(2));
  await page.getByTestId("player-level").click();
  const { rations } = PERKS;
  await button(page, RECORD.choose, rations.name).evaluate((el) => {
    // The page is busy for longer than presses are ignored for, and then gets the second click.
    el.addEventListener("click", () => {
      const until = performance.now() + 20;
      while (performance.now() < until);
    });
    const second = new MouseEvent("click", { bubbles: true, detail: 2 });
    (el as HTMLElement).click();
    setTimeout(() => {
      const until = performance.now() + 600;
      while (performance.now() < until);
      const now = document.activeElement?.closest("button") ?? el;
      (now.isConnected ? now : el).dispatchEvent(second);
    });
  });
  await page.waitForTimeout(900);
  await expect(button(page, RECORD.sure, rations.name)).toBeVisible();
});

for (const [width, text, spacing] of [
  [1280, 100, 0],
  [1280, 100, 0.6],
  [1024, 100, 0.3],
  [1280, 200, 0],
] as const)
  test(`a button pressed once stays where it is: ${width}, ${text}%, ${spacing}px wider`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.addInitScript(
      (text) => localStorage.setItem("sea-farer:settings", JSON.stringify({ text })),
      text,
    );
    await open(page, atLevel(2));
    // Another computer's letters are a little wider.
    await page.addStyleTag({ content: `* { letter-spacing: ${spacing}px !important; }` });
    await page.getByTestId("player-level").click();
    const { rations } = PERKS;
    const before = button(page, RECORD.choose, rations.name);
    await before.scrollIntoViewIfNeeded();
    const top = (await before.boundingBox())?.y;
    await before.click();
    expect((await button(page, RECORD.sure, rations.name).boundingBox())?.y).toBeCloseTo(
      top ?? 0,
      0,
    );
  });

test("a slow double click is still one", async ({ page }) => {
  await open(page, atLevel(2));
  await page.getByTestId("player-level").click();
  const { rations } = PERKS;
  const box = await button(page, RECORD.choose, rations.name).boundingBox();
  if (!box) throw Error("no button");
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.click(...at);
  await settled(page);
  await page.mouse.move(...at);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(button(page, RECORD.sure, rations.name)).toBeVisible();
});

test("a double click chooses nothing, and two clicks do", async ({ page }) => {
  await open(page, atLevel(2));
  await page.getByTestId("player-level").click();
  const { hands, rations } = PERKS;
  await button(page, RECORD.choose, rations.name).dblclick();
  await expect(button(page, RECORD.sure, rations.name)).toBeVisible();
  // The other one's button is about the other one.
  await settled(page);
  await button(page, RECORD.choose, hands.name).click();
  await expect(button(page, RECORD.choose, rations.name)).toBeVisible();
  await settled(page);
  await button(page, RECORD.sure, hands.name).click();
  await expect(said(page)).toHaveText(RECORD.done(hands.name));
  await expect(record(page).getByTestId("choices")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(waiting(page)).toBeHidden();
});

test("the page says what the next level opens, from recipes to captains", async ({ page }) => {
  await open(page, atLevel(2, ["hands"]));
  await page.keyboard.press("KeyI");
  const next = record(page).getByTestId("next");
  await expect(next.getByRole("heading")).toHaveText(RECORD.next(3));
  for (const words of ["Sloop", RECORD.captains(3), RECORD.islands(10), RECORD.room(10)])
    await expect(next).toContainText(words);
  await expect(next).toContainText(RECORD.choice(PERKS.lookout.name, PERKS.tread.name));
  await expect(record(page).getByTestId("comfort")).toHaveText(EMPIRE.comfort(0, 8));
  await expect(record(page).getByTestId("comfort")).not.toHaveClass(/alarm/);
});

for (const [name, width, height, text] of [
  ["1280x720", 1280, 720, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`eleven choices fit, and each can be read and reached: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await settings(page, { text, motion: "less" });
    await open(page, overstretched());
    await shot(page, `hud-${name}`);
    await page.keyboard.press("KeyI");
    await expect(record(page).getByTestId("choices").getByRole("group")).toHaveCount(11);
    await expect(record(page).getByTestId("next")).toContainText(RECORD.top);
    await expect(record(page).getByTestId("comfort")).toHaveText(EMPIRE.over(31, 28, 9));
    await expect(record(page).getByTestId("comfort")).toHaveClass("alarm");
    await shot(page, `all-${name}`);
    // Nothing is too wide for the page, whatever the size of the text.
    const wide = await record(page).evaluate((el) =>
      [el, ...el.querySelectorAll(".more, .pair, .perk, button")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className),
    );
    expect(wide).toEqual([]);
    // Side by side while there is room, so that they can be told apart at a glance.
    const tops = await record(page)
      .getByTestId("pair-2")
      .locator(".perk")
      .evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
    if (text === 100) expect(new Set(tops).size).toBe(1);
    // The last of them is reached with the keyboard, and what comes of pressing it is in sight.
    const { terror, sailor } = PERKS;
    await tabTo(page, RECORD.button(RECORD.choose, terror.name));
    await page.keyboard.press("Enter");
    await expect(button(page, RECORD.sure, terror.name)).toBeInViewport({ ratio: 1 });
    await expect(said(page)).toHaveText(RECORD.again(terror.name, sailor.name));
    if (text === 100) await expect(said(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await shot(page, `last-${name}`);
  });

test("the card about a level says that a choice waits, and opens the page", async ({ page }) => {
  const game = atLevel(1);
  game.xp = xpFor(2) - 1;
  game.jobs = [{ recipe: "planks", ticks: 20 }];
  await open(page, game);
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card.getByTestId("level-choice")).toContainText("1 choice waiting.");
  await shot(page, "card");
  await settled(page);
  await page.keyboard.press("KeyI");
  await expect(card).toBeHidden();
  await expect(record(page)).toBeVisible();
  await page.keyboard.press("Escape");
  // The card has been read. It doesn't come back.
  await expect(card).toBeHidden();
  await expect(record(page)).toBeHidden();
});

test("a crew is called what it is wherever a ship is looked at", async ({ page }) => {
  const [, able, seasoned, old] = STANDINGS as readonly [Standing, Standing, Standing, Standing];
  const game = richHome();
  game.ship.xp = able.from;
  layUp(game, "sloop", { xp: seasoned.from }, { called: "Late Ledger" });
  const order = { kind: "escort" } as const;
  const captain = { name: "Ada Quill", called: "Civil Apology", order };
  commission(game, game.home, captain).ship.xp = old.from;
  await open(page, game);
  await showFlagship(page);
  await expect(page.locator(".card.flotilla").getByTestId("standing")).toHaveText("able");
  await shot(page, "standing-sea");
  await page.keyboard.press("KeyF");
  await page.getByRole("tab").first().click();
  const port = page.getByRole("dialog");
  await expect(port.getByTestId("standing")).toContainText(
    `${STANDING_WORDS.title} able. 2% faster`,
  );
  await expect(port.getByTestId("laid-up")).toContainText(STANDING_WORDS.brief(seasoned.name));
  await port.getByTestId("standing").scrollIntoViewIfNeeded();
  await shot(page, "standing-port");
  // It stays with the ship, so changing to another changes it.
  const laid = port.getByTestId("laid-up");
  await expect(laid.getByRole("button", { name: /^Change to it/ })).toHaveAccessibleName(
    new RegExp(YARD.changeCrew(able.name, seasoned.name)),
  );
  const row = laid.getByRole("row", { name: new RegExp(YARD.crew) });
  await expect(row).toHaveText(/Able\s*Seasoned.*better/);
  await row.scrollIntoViewIfNeeded();
  await shot(page, "standing-laid-up");
  await page.keyboard.press("KeyK");
  const captains = page.getByRole("dialog", { name: CAPTAIN_WORDS.title });
  await expect(captains.getByTestId("captain")).toContainText("Old hands. 6% faster");
  await expect(captains.getByTestId("allowed")).toHaveText(CAPTAIN_WORDS.allowed(1, 8, null));
  await shot(page, "standing-captains");
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyT");
  await expect(page.getByTestId("fleet")).toContainText(YARD.aboard);
  await expect(page.getByTestId("fleet")).toContainText(STANDING_WORDS.brief(seasoned.name));
});

test("the islands' page says how many can be held with ease, and what more of them costs", async ({
  page,
}) => {
  await open(page, overstretched());
  await page.keyboard.press("KeyT");
  const comfort = page.getByRole("dialog").getByTestId("comfort");
  await expect(comfort).toHaveText(EMPIRE.over(31, 28, 9));
  await expect(comfort).toBeInViewport({ ratio: 1 });
  await shot(page, "empire-over");
});

for (const [size, width, height, text] of [
  ["1280x720", 1280, 720, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`the ship's card has room for its fuel and its crew's standing: ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await settings(page, { text });
    const game = atLevel(3);
    Object.assign(game.ship, { drive: "steam", fire: 0.5, xp: 300 });
    Object.assign(game.ship.hold, { coal: 8, timber: 6 });
    await open(page, game);
    await showFlagship(page);
    const card = page.locator(".card.flotilla");
    for (const id of ["gauge", "crew", "standing"]) {
      const line = card.getByTestId(id);
      await line.scrollIntoViewIfNeeded();
      await expect(line).toBeInViewport({ ratio: 1 });
      const cut = await line.evaluate(
        (el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0,
      );
      expect(cut, id).toBe(false);
    }
    await expect(card.getByTestId("standing")).toHaveText("seasoned");
    await shot(page, `card-engine-${size}`);
    await page.keyboard.press("KeyI");
    await expect(record(page)).toBeVisible();
    await expect(record(page)).toContainText(RECORD.next(4));
    await shot(page, `engine-page-${size}`);
  });

test("what the next level opens says which engines", async ({ page }) => {
  await open(page, atLevel(4, ["hands", "lookout", "packing"]));
  await page.keyboard.press("KeyI");
  await expect(record(page)).toContainText(LEVEL_CARD.kinds.drives);
  await expect(record(page)).toContainText(DRIVES.diesel.name);
  await shot(page, "next-engine");
});
