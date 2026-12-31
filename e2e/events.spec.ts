import { expect, type Page, test } from "@playwright/test";
import { EVENT_IDS, EVENTS, type EventId, type Happening } from "../src/content/events";
import { HULLS } from "../src/content/hulls";
import { LESSON_IDS } from "../src/content/lessons";
import { TALE_WORDS } from "../src/content/tales";
import { type Game, newGame, step } from "../src/sim/game";
import { meet } from "../src/sim/powers";
import { parseSave } from "../src/sim/save";
import { ticksIn } from "../src/sim/state";
import { atSea, bringAbout } from "../test/helpers/events";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const TICKS = 30;

/** Under way in open water, where this comes up by itself in three to seven seconds. */
function soon(id: EventId, first = 1): Game {
  const game = atSea(newGame("events"), "middling");
  // At home in deep water, or warnings about the hull would slow the clock.
  Object.assign(game.ship, { kind: "frigate", hands: HULLS.frigate.minHands });
  // A tagged fish can only turn up after contact with the Bureau.
  const { when }: Happening = EVENTS[id];
  if (when?.talks) meet(game, when.talks);
  game.tick = ticksIn(12.2);
  Object.assign(game, { nextEvent: game.tick, quiet: game.tick + ticksIn(1), nextBoat: 1 });
  for (const other of EVENT_IDS) if (other !== id) game.told[other] = { at: game.tick };
  game.ship.sail = 2;
  for (let s = first; s < 3000; s++) {
    const tried = structuredClone({ ...game, rng: { s } });
    let ticks = 0;
    while (ticks < TICKS * 7 && !tried.tale) {
      step(tried, []);
      ticks++;
    }
    if (tried.tale?.id === id && ticks > TICKS * 3) return { ...game, rng: { s } };
  }
  throw new Error("no luck will do it");
}

/** With its card up already. */
function reading(id: EventId): Game {
  const game = bringAbout(id);
  game.tale = { id };
  return game;
}

const card = (page: Page, id: EventId) => page.getByRole("dialog", { name: EVENTS[id].title });
const settled = (page: Page) => page.waitForTimeout(450);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/event-${name}.png`, animations: "disabled" });
/** Keys and a click in the first moment that there is a card. In the page, which is quicker than from here. */
const pressAsItComesUp = (page: Page) =>
  page.evaluate(async () => {
    const button = () => document.querySelector<HTMLElement>("dialog .choices button");
    while (!button()) await new Promise(requestAnimationFrame);
    for (const code of ["KeyA", "Digit1", "Escape"]) {
      const press = { code, key: code, bubbles: true, cancelable: true };
      document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", press));
    }
    button()?.click();
  });
/** The game as it was last put away. */
const kept = async (page: Page): Promise<Game> => {
  const saves = await page.evaluate(() => Object.values({ ...localStorage }) as string[]);
  const save = saves.find((s) => s.includes('"told"'));
  if (!save) throw new Error("nothing was saved");
  return parseSave(save);
};

test.describe("by itself", () => {
  // Both in one worker, so that the luck is looked for once.
  test.describe.configure({ mode: "default" });
  let fish: Game;
  let rain: Game;
  test.beforeAll(() => {
    // Hundreds of games are tried out, which takes a while and none of the tests' own time.
    test.setTimeout(120_000);
    rain = soon("rain");
    fish = soon("fish", rain.rng.s);
  });

  test("comes up by itself, and nothing meant for the boat answers it", async ({ page }) => {
    await open(page, fish, "status", LESSON_IDS, true);
    const dialog = card(page, "fish");
    await page.keyboard.down("KeyA");
    await pressAsItComesUp(page);
    await expect(dialog).toContainText(EVENTS.fish.text);
    await settled(page);
    await shot(page, "fish");
    await page.keyboard.press("Digit1");
    await expect(dialog).toContainText(EVENTS.fish.choices[0].after);
    await settled(page);
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    // The key is still down, but the rudder was let go of, and stays so.
    await page.keyboard.down("KeyA");
    await page.waitForTimeout(200);
    const { ship } = await kept(page);
    expect(ship.rudder).toBe(0);
    await page.keyboard.up("KeyA");
  });

  test("the rudder is let go of as soon as the card is up", async ({ page }) => {
    await open(page, rain, "status", LESSON_IDS, true);
    await page.keyboard.down("ArrowRight");
    const dialog = card(page, "rain");
    await expect(dialog).toBeVisible({ timeout: 9000 });
    await settled(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toContainText(TALE_WORDS.nothing);
    const { ship, told } = await kept(page);
    expect(ship.rudder).toBe(0);
    expect(told.rain).toBeDefined();
    await page.keyboard.up("ArrowRight");
  });
});

test("by mouse alone, and what is chosen is written down", async ({ page }) => {
  await open(page, reading("bottle"));
  const dialog = card(page, "bottle");
  await expect(dialog).toBeVisible();
  await settled(page);
  await dialog.getByRole("button", { name: EVENTS.bottle.choices[0].says }).click();
  await expect(dialog).toContainText(EVENTS.bottle.choices[0].after);
  await shot(page, "bottle-after");
  await settled(page);
  await dialog.getByRole("button", { name: TALE_WORDS.close }).click();
  await expect(dialog).toBeHidden();
  expect((await kept(page)).told.bottle?.as).toBe("answered");
});

/** The longest there is to read, and to choose between. */
const longest = (by: (e: Happening) => number) =>
  EVENT_IDS.reduce((a, b) => (by(EVENTS[b]) > by(EVENTS[a]) ? b : a));
const long = new Set([
  longest((e) => e.text.length),
  longest((e) => e.title.length),
  longest((e) => e.choices.reduce((n, c) => n + c.says.length + 60, 0)),
  "stew",
  "letter",
] as EventId[]);

for (const id of long)
  test(`fits on a small screen, and with the text twice as big: ${id}`, async ({ page }) => {
    await open(page, reading(id));
    const dialog = card(page, id);
    await expect(dialog).toBeVisible();
    await settled(page);
    await shot(page, id);
    await page.addStyleTag({ content: ":root { font-size: 32px !important; }" });
    const box = await dialog.evaluate((el) => {
      const { top, left, right, bottom } = el.getBoundingClientRect();
      return {
        inside: top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight,
        wide: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(box).toEqual({ inside: true, wide: false });
    await shot(page, `big-${id}`);
    const last = dialog.getByRole("button").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await last.click();
    await expect(dialog.getByRole("button", { name: TALE_WORDS.close })).toBeInViewport();
  });
