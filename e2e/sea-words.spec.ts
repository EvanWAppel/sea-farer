import { expect, type Locator, test } from "@playwright/test";
import { gossipLine, openingLine } from "../src/app/talking";
import { EVENTS } from "../src/content/events";
import { MEETING } from "../src/content/fight-words";
import { ENVOY, VOICES } from "../src/content/power-words";
import { TALE_WORDS } from "../src/content/tales";
import { powerOf } from "../src/sim/powers";
import { ticksIn } from "../src/sim/state";
import { alongside, command } from "../test/helpers/captains";
import { neighbours } from "../test/helpers/dealings";
import { atSea, bringAbout } from "../test/helpers/events";
import { addBoat, meet } from "../test/helpers/fight";
import { open } from "./open";

async function answer(panel: Locator, line: string, name: string) {
  await expect(panel).toContainText(line);
  await expect(panel).toBeInViewport({ ratio: 1 });
  expect(await panel.evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(1);
  await panel.getByRole("button", { name }).click();
  await expect(panel).toBeHidden();
}

for (const [size, width, height, text] of [
  ["200% text", 1280, 720, 200],
  ["phone", 390, 844, 100],
] as const) {
  test.describe(size, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(
        (text) => localStorage.setItem("sea-farer:settings", JSON.stringify({ text })),
        text,
      );
    });

    test("pay a pirate after hearing the demand", async ({ page }) => {
      const game = atSea(neighbours(), "middling");
      meet(game, addBoat(game, "pirate"), { by: "them", toll: 16 });
      await open(page, game);
      await answer(page.getByRole("dialog"), openingLine(game), MEETING.pay(16));
    });

    test("ask a captain how it is going and leave", async ({ page }) => {
      const game = neighbours();
      meet(game, alongside(game, command(game)));
      await open(page, game);
      const panel = page.getByRole("dialog");
      await panel.getByRole("button", { name: MEETING.talk }).click();
      await answer(panel, gossipLine(game), MEETING.leave);
    });

    test("refuse tribute after reading the envoy's request", async ({ page }) => {
      const game = neighbours();
      powerOf(game, "unmoored").wants = {
        what: "tribute",
        coin: 20,
        until: game.tick + ticksIn(1),
      };
      await open(page, game);
      await answer(page.getByTestId("envoy"), VOICES.unmoored.asks.tribute, ENVOY.no);
    });

    test("read the end of the rowboat card and close it", async ({ page }) => {
      const game = bringAbout("list");
      game.tale = { id: "list" };
      await open(page, game, "tale-text");
      const panel = page.getByRole("dialog");
      const hide = EVENTS.list.choices[2];
      // The card ignores clicks for its first 400 ms and again after a choice.
      await page.waitForTimeout(450);
      await panel.getByRole("button", { name: hide.says }).click();
      await expect(panel).toContainText(hide.after);
      await page.waitForTimeout(450);
      await answer(panel, hide.after, TALE_WORDS.close);
    });
  });
}
