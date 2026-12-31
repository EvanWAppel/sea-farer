import { expect, type Page, test } from "@playwright/test";
import { inside } from "../src/content/empire-words";
import { ANSWERS, type AnswerId } from "../src/content/hub";
import {
  ACCOUNT,
  AT_WORKS,
  BELOW,
  EPILOGUE,
  EPILOGUES,
  HUB_CARD,
  OPENING,
  QUESTION,
} from "../src/content/hub-words";
import { HUB } from "../src/content/names";
import { HUD, TITLE } from "../src/content/text";
import { obey } from "../src/sim/game";
import { parseSave, writeSave } from "../src/sim/save";
import type { Battle, Fighter, Game } from "../src/sim/state";
import { neighbours } from "../test/helpers/dealings";
import { control, hubGame } from "../test/helpers/hub";
import { open, sure } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const settled = (page: Page) => page.waitForTimeout(450);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/hub-${name}.png`, animations: "disabled" });
const island = (page: Page) => page.getByRole("region", { name: HUB.island });
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const question = (page: Page) => dialog(page, QUESTION.title);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const day = (page: Page) => page.evaluate(() => localStorage.getItem("sea-farer:save"));
const saved = async (page: Page): Promise<Game> => parseSave((await day(page)) ?? "");
const large = (page: Page) => page.addStyleTag({ content: ":root { font-size: 200% !important }" });

/** Leave by the menu, change the saved game, or don't, and come back to it. */
async function between(page: Page, change: (game: Game) => Game = (g) => g): Promise<void> {
  await button(page, new RegExp(`^${HUD.menu}`))
    .first()
    .click();
  await button(page, HUD.quit).click();
  const text = writeSave(change(await saved(page)));
  await page.evaluate((save) => localStorage.setItem("sea-farer:save", save), text);
  await button(page, TITLE.resume).click();
  await settled(page);
}

/** The fight against a power's best, with one of theirs left to board, who has nobody left to speak of. */
function nearlyWon(game: Game): Game {
  const { fighters } = game.battle as Battle;
  const [you, them] = fighters as [Fighter, Fighter];
  Object.assign(you, { at: { q: 0, r: 3 }, facing: 0, acted: false });
  Object.assign(them, { at: { q: 0, r: 4 }, began: 10, braced: false });
  const boat = game.boats.find((b) => b.id === them.boat);
  if (boat) boat.ship.hands = 1;
  return sure(game, { do: "board", at: 1 }, (events) =>
    events.some((e) => e.type === "battle" && e.note.what === "struck"),
  );
}
/** The fight about the machine, one turn of work from the end, and beside it. */
function nearlyDone(game: Game): Game {
  const { works, fighters } = game.battle as Battle;
  if (!works) throw new Error("this one isn't about the machine");
  works.done = works.needs - 1;
  Object.assign(fighters[0] as Fighter, { at: { q: 0, r: -2 } });
  return game;
}
const asking = () => hubGame(1, { stage: "asking", tries: 2, cleared: true });
const answered = (answer: AnswerId) => {
  const game = asking();
  obey(game, { type: "answer-machine", answer });
  return game;
};

test("from an open hub to sailing on, through both fights", async ({ page }) => {
  test.slow();
  await open(page, hubGame());
  await expect(island(page)).toContainText("waiting for you");
  await shot(page, "card-open");
  await page.keyboard.press("KeyU");
  const below = dialog(page, BELOW.title);
  await expect(below.getByRole("button", { name: BELOW.stay })).toBeFocused();
  await shot(page, "below");
  // The key that opened it closes it.
  await page.keyboard.press("KeyU");
  await expect(below).toBeHidden();
  await page.keyboard.press("KeyU");
  await expect(below.getByRole("button", { name: BELOW.stay })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("turn")).toBeVisible();

  await between(page, nearlyWon);
  await button(page, /Board them/).click();
  await page.getByRole("radio", { name: /^Let them go/ }).check();
  await button(page, "Let them go").click();
  await expect(island(page)).toContainText(HUB_CARD.gone);
  await expect(island(page)).toContainText("The machine");
  await shot(page, "card-cleared");

  // Nobody fights at anchor.
  await island(page)
    .getByRole("button", { name: /Anchor here/ })
    .click();
  await island(page)
    .getByRole("button", { name: /Go down/ })
    .click();
  await expect(below).toContainText(BELOW.built);
  await shot(page, "below-machine");
  await below.getByRole("button", { name: BELOW.down }).click();
  await expect(page.getByTestId("machine")).toBeVisible();
  await between(page, nearlyDone);
  await button(page, new RegExp(AT_WORKS.tend)).click();
  await settled(page);
  // Whatever else was being pressed as the question comes up was for something that has gone.
  await button(page, "See what it wants").evaluate(async (see: HTMLElement) => {
    see.click();
    const first = () => document.querySelector<HTMLElement>(".question .choices button");
    while (!first()) await new Promise(requestAnimationFrame);
    first()?.click();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Digit1" }));
  });
  await page.waitForTimeout(150);
  await expect(question(page).getByTestId("question")).toBeVisible();
  await settled(page);
  await shot(page, "question");
  await question(page).getByRole("button", { name: ANSWERS.slow.name }).click();
  await expect(question(page).getByTestId("sure")).toContainText(ANSWERS.slow.name);
  await settled(page);
  await shot(page, "question-sure");
  await question(page).getByRole("button", { name: QUESTION.tell }).click();

  const epilogue = dialog(page, EPILOGUE.titles.slow);
  await expect(epilogue).toContainText(EPILOGUES.slow);
  await expect(epilogue.getByTestId("account")).toContainText(ACCOUNT.labels.powers);
  await settled(page);
  await shot(page, "epilogue-slow");
  await epilogue.getByRole("button", { name: EPILOGUE.sail }).click();
  await expect(epilogue).toBeHidden();
  await expect(island(page)).toContainText(HUB_CARD.told(ANSWERS.slow.name));
  await shot(page, "card-settled");
  // Play goes on.
  const { tick } = await saved(page);
  await page.waitForTimeout(500);
  await between(page);
  expect((await saved(page)).tick).toBeGreaterThan(tick);

  await page.keyboard.press("KeyU");
  await expect(epilogue).toContainText(EPILOGUES.slow);
  await page.keyboard.press("KeyU");
  await expect(epilogue).toBeHidden();
});

test("the opening stops everything until it is read, and shows the way", async ({ page }) => {
  // Many pictures, and a busy computer draws slowly.
  test.slow();
  const game = neighbours();
  control(game, 12);
  await open(page, game);
  await page.getByTestId("pause").focus();
  const news = dialog(page, OPENING.title);
  await expect(news.getByRole("heading")).toBeFocused();
  await expect(news.getByTestId("opening-where")).toContainText(inside(HUB.island));
  await ignoresAtOnce(page);
  await shot(page, "opening");
  await settled(page);
  // Nobody reads this by steering, and the menu isn't in the way of it.
  for (const key of ["KeyA", "Space", "KeyM", "KeyT"]) await page.keyboard.press(key);
  await expect(news).toBeVisible();
  // Nor by reloading.
  await page.reload();
  await button(page, TITLE.resume).click();
  await expect(news).toBeVisible();
  await settled(page);
  await page.keyboard.press("Digit1");
  await expect(news).toBeHidden();
  await expect(button(page, HUD.closeMap)).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, "chart");
  await page.reload();
  await button(page, TITLE.resume).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(news).toBeHidden();
});

/** Put a page up again, and press its keys in the same moment: they were meant for what was there before. */
async function ignoresAtOnce(page: Page) {
  await page.reload();
  await button(page, TITLE.resume).evaluate(async (resume: HTMLElement) => {
    resume.click();
    while (!document.querySelector(".card-of h2, .said-of h2"))
      await new Promise(requestAnimationFrame);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
  });
  await page.waitForTimeout(150);
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("the epilogue isn't put away by what was being pressed as it came up", async ({ page }) => {
  await open(page, answered("keep"));
  await expect(dialog(page, EPILOGUE.titles.keep)).toBeVisible();
  await ignoresAtOnce(page);
});

test("the question can't be got rid of, or answered by accident", async ({ page }) => {
  await open(page, asking());
  const page1 = question(page).getByTestId("question");
  await expect(page1).toBeVisible();
  await settled(page);
  for (const key of ["KeyU", "Space", "KeyF", "KeyT", "Digit7"]) await page.keyboard.press(key);
  await expect(page1).toBeVisible();

  // Escape is for the menu, and the question is there after it, and after a reload.
  const menu = dialog(page, HUD.menu);
  await page.keyboard.press("Escape");
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("question")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page1).toBeVisible();
  await question(page)
    .getByRole("button", { name: new RegExp(HUD.menu) })
    .click();
  await expect(menu).toBeVisible();
  await button(page, HUD.resume).click();
  await expect(page1).toBeVisible();
  await page.reload();
  await button(page, TITLE.resume).click();
  await expect(page1).toBeVisible();
  await settled(page);

  // A key held down picks one, and no more than that.
  const share = question(page).getByRole("button", { name: ANSWERS.share.name });
  await share.focus();
  await page.keyboard.down("Enter");
  for (let i = 0; i < 20; i++) {
    await page.keyboard.down("Enter");
    await page.waitForTimeout(30);
  }
  await page.keyboard.up("Enter");
  const again = question(page).getByTestId("sure");
  await expect(again).toContainText(ANSWERS.share.name);
  await expect(question(page).getByRole("button", { name: QUESTION.keep })).toBeFocused();
  // Nor does the same key mean it, however often.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Digit3");
  await expect(again).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page1).toBeVisible();
  await expect(share).toBeFocused();

  // A double click picks one as well, wherever the second half lands.
  await settled(page);
  const label = await page.evaluate(async () => {
    const last = () => [...document.querySelectorAll<HTMLElement>("dialog .choices button")].at(-1);
    const says = last()?.textContent;
    last()?.click();
    while (last()?.textContent === says) await new Promise(requestAnimationFrame);
    last()?.click();
    return last()?.textContent;
  });
  expect(label).toContain(QUESTION.tell);
  await page.waitForTimeout(150);
  await expect(again).toBeVisible();
  await settled(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  // Kept at once, as no time passes until the next page has been read.
  await expect.poll(() => day(page)).toContain('"answer":"share"');
  const epilogue = dialog(page, EPILOGUE.titles.share);
  await expect(epilogue.getByRole("heading").first()).toBeFocused();
  await settled(page);
  await page.keyboard.press("Escape");
  await expect(epilogue).toBeHidden();
  await expect(page.getByTestId("status")).toBeVisible();
});

test("a game saved at every stage opens there again", async ({ page }) => {
  test.slow();
  const shut = hubGame(0, { stage: "sealed" });
  const closed = hubGame(0, { tries: 1 });
  closed.hub.ready = closed.tick + 5000;
  const fight = (cleared: boolean) => {
    const game = hubGame(0, { cleared });
    obey(game, { type: "go-down" });
    return game;
  };
  const stages: [string, Game, (p: Page) => ReturnType<Page["getByText"]>][] = [
    ["sealed", shut, (p) => island(p).getByText(/There is a door in it/)],
    ["shut", closed, (p) => island(p).getByText(/It opens again in/)],
    ["rivals", fight(false), (p) => p.getByTestId("turn")],
    ["machine", fight(true), (p) => p.getByTestId("machine")],
    ["asking", asking(), (p) => p.getByTestId("question")],
    ["epilogue", answered("keep"), (p) => p.getByTestId("epilogue")],
  ];
  for (const [name, game, there] of stages) {
    await page.goto("/");
    await page.evaluate((save) => localStorage.setItem("sea-farer:save", save), writeSave(game));
    await page.reload();
    await button(page, TITLE.resume).click();
    await expect(there(page), name).toBeVisible();
    // And again, from what the page itself has saved.
    await page.reload();
    await button(page, TITLE.resume).click();
    await expect(there(page), `${name} again`).toBeVisible();
    if (name === "sealed" || name === "shut") await shot(page, `card-${name}`);
  }
});

/** Open another game, as if there had been none before. */
async function afresh(page: Page, game: Game): Promise<void> {
  // The page saves as it goes, so clear up once it has gone.
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await open(page, game);
}

/** Every button of a dialog can be got to, and nothing goes off the side. */
async function fits(page: Page, name: string): Promise<void> {
  const box = dialog(page, name);
  const wide = await box.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(wide).toBe(false);
  for (const b of await box.getByRole("button").all()) {
    await b.scrollIntoViewIfNeeded();
    await expect(b).toBeInViewport({ ratio: 0.95 });
  }
}

for (const answer of ["keep", "slow", "share"] as const)
  test(`the epilogue fits, whatever the size of the text: ${answer}`, async ({ page }) => {
    await open(page, answered(answer));
    const name = EPILOGUE.titles[answer];
    const sail = dialog(page, name).getByRole("button", { name: EPILOGUE.sail });
    await expect(sail).toBeInViewport({ ratio: 1 });
    await settled(page);
    await shot(page, `epilogue-${answer}`);
    await large(page);
    await shot(page, `epilogue-${answer}-large`);
    await fits(page, name);
  });

test("the question fits, whatever the size of the text", async ({ page }) => {
  await open(page, asking());
  for (const { name } of Object.values(ANSWERS))
    await expect(question(page).getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  await large(page);
  await shot(page, "question-large");
  await fits(page, QUESTION.title);
  await settled(page);
  await page.keyboard.press("Digit2");
  await expect(question(page).getByTestId("sure")).toBeVisible();
  await fits(page, QUESTION.title);
});

test("the news and the page before a fight fit with large text, and the card without", async ({
  page,
}) => {
  await open(page, hubGame(2));
  await expect(island(page).getByRole("button")).toBeInViewport({ ratio: 1 });
  await shot(page, "card-company");
  // The cards over the sea don't all fit then, whichever they are. The key does what the button would.
  await large(page);
  await page.keyboard.press("KeyU");
  await expect(page.getByTestId("below-joins")).toContainText("would be with you");
  await shot(page, "below-large");
  await fits(page, BELOW.title);
  const game = hubGame();
  game.hub.ready = game.tick;
  await afresh(page, game);
  await large(page);
  await shot(page, "opening-large");
  await fits(page, OPENING.title);
});
