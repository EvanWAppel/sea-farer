import { expect, test } from "@playwright/test";
import { embark } from "../src/sim/game";
import { lookAround } from "../src/sim/sites";
import { anchorBy } from "../test/helpers/game";
import { open } from "./open";

for (const [island, name, line, slug] of [
  ["Monument Island", "The Docent", "I’ll need your name for the register.", "docent"],
  ["Lesser Arcadia", "Demeter", "You know, we're better than you, right?", "demeter"],
  [
    "Sabot",
    "George",
    "Have you heard about these machines that are going to steal our weaving jobs?",
    "george",
  ],
  [
    "Island of the Old Man",
    "Lewis",
    "I wonder if the old man is ever going to have a problem with us chopping him down every day.",
    "lewis",
  ],
  [
    "Widow's Kettle",
    "Lisa",
    "This stuff looks so pretty, but it'll make you sink like a stone. We just can't seem to get rid of it fast enough.",
    "lisa",
  ],
  ["Lignite Mountain", "Herschel", "Don't you dare light a match", "lignite"],
] as const) {
  test(`${island} introduces ${name} on Claim`, async ({ page }) => {
    const game = embark("local stories");
    game.player = "Nell Gull";
    const land = game.world.islands.find((i) => i.name === island);
    if (!land) throw Error(`Missing ${island}`);
    anchorBy(game, land, Math.PI / 2);
    lookAround(game);
    await page.setViewportSize({ width: 1440, height: 960 });
    await open(page, game);
    await page.getByTestId("pause").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.screenshot({ path: `shots/${slug}-chart.png` });
    await page.keyboard.press("KeyC");
    const panel = page.getByRole("dialog", { name: `Claiming ${island}` });
    await expect(panel.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(panel).toContainText(line);
    await panel
      .getByRole("img", { name: new RegExp(name, "i") })
      .evaluate((img: HTMLImageElement) => img.decode());
    await page.screenshot({ path: `shots/${slug}-contact.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await panel.evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(0);
  });
}
