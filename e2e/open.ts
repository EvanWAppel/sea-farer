import { expect, type Page } from "@playwright/test";
import { LESSON_IDS, type LessonId } from "../src/content/lessons";
import { TITLE } from "../src/content/text";
import { type Game, obey } from "../src/sim/game";
import { parseSave, writeSave } from "../src/sim/save";
import { clearSky } from "../src/sim/sky";
import { type BattleAct, type GameEvent, ticksIn } from "../src/sim/state";

/** What keeps events and weather from coming up by themselves. */
const quiet = (game: Game): Pick<Game, "nextEvent" | "sky"> => ({
  nextEvent: Math.max(game.nextEvent, game.tick + ticksIn(5)),
  sky: { ...clearSky(game.seed), brews: game.tick + ticksIn(30) },
});

/** A game as `open` starts the page on it, for a test that has to know what will come of it. */
export const asOpened = (game: Game): Game =>
  parseSave(writeSave({ ...game, ...quiet(game), taught: LESSON_IDS }));

/**
 * Start the page on a game made by the test, by opening it as a save file. Its player has been taught
 * everything, except what is left out of `taught`, and no event comes up by itself unless `events`, nor
 * any weather.
 */
export async function open(
  page: Page,
  game: Game,
  waitFor = "status",
  taught: LessonId[] = LESSON_IDS,
  events = false,
): Promise<void> {
  await page.goto("/");
  const buffer = Buffer.from(writeSave({ ...game, ...(events ? {} : quiet(game)), taught }));
  const file = { name: "game.json", mimeType: "application/json", buffer };
  await page.getByLabel("Open a save file").setInputFiles(file);
  await expect(page.getByTestId(waitFor)).toBeVisible();
  // A fight takes no orders at first, in case they were meant for the sea.
  if (waitFor === "turn") await page.waitForTimeout(450);
}

/** Open the current flagship's row without affecting the selected vessel. */
export async function showFlagship(page: Page) {
  const more = page.getByTestId("flotilla").locator(".flotilla-expand").first();
  if ((await more.getAttribute("aria-expanded")) === "false") await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
}

/** The same game with its luck set so that this order leads to this. */
export function sure(game: Game, act: BattleAct, leads: (events: GameEvent[]) => boolean): Game {
  for (let s = 0; s < 1000; s++) {
    const tried = structuredClone({ ...game, rng: { s } });
    if (leads(obey(tried, { type: "battle", act }))) return { ...game, rng: { s } };
  }
  throw new Error("no luck will do it");
}

/** Skip the rest of their turn, once it has gone on long enough for that to be on purpose. */
export async function hurry(page: Page): Promise<void> {
  await page.waitForTimeout(350);
  await page.keyboard.press("KeyZ");
  await expect(page.getByTestId("turn")).not.toContainText("Their turn");
  await page.waitForTimeout(450);
}

/** Start from the title through the same beach exchange as a new player. */
export async function startGame(page: Page, name = "Marin", help = false): Promise<void> {
  await page.getByRole("button", { name: TITLE.start, exact: true }).click();
  const field = page.getByLabel("Character name");
  await field.fill(name);
  await page.getByRole("radio", { name: "Neither" }).check();
  await field.press("Enter");
  await page
    .getByRole("dialog", { name: /Arcadia/ })
    .getByRole("button", { name: help ? /^Yes/ : /^No/ })
    .click();
}
