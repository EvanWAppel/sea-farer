import { expect, type Page } from "@playwright/test";
import { LESSON_IDS, type LessonId } from "../src/content/lessons";
import { type Game, obey } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { clearSky } from "../src/sim/sky";
import { type BattleAct, type GameEvent, ticksIn } from "../src/sim/state";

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
  const nextEvent = events ? game.nextEvent : Math.max(game.nextEvent, game.tick + ticksIn(5));
  const sky = events ? game.sky : { ...clearSky(game.seed), brews: game.tick + ticksIn(30) };
  await page.goto("/");
  const buffer = Buffer.from(writeSave({ ...game, taught, nextEvent, sky }));
  const file = { name: "game.json", mimeType: "application/json", buffer };
  await page.getByLabel("Open a save file").setInputFiles(file);
  await expect(page.getByTestId(waitFor)).toBeVisible();
  // A fight takes no orders at first, in case they were meant for the sea.
  if (waitFor === "turn") await page.waitForTimeout(450);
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
