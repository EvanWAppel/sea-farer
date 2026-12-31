import { expect, test } from "@playwright/test";
import { HUD, SITE } from "../src/content/text";
import { embark, newGame } from "../src/sim/game";
import { anchorAt, homeSite } from "../test/helpers/game";
import { open, showFlagship } from "./open";

for (const [width, height] of [
  [1280, 800],
  [1024, 700],
] as const)
  test(`sailing instruments and harvesting share the left edge at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const game = newGame("Brim Major");
    anchorAt(game, homeSite(game, "timber"));
    await open(page, game);
    await page.keyboard.press("KeyG");
    const progress = page.getByRole("img", { name: HUD.working });
    await expect(progress).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: SITE.stop })).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".site[data-mood]")).toContainText("Safe");
    await expect(page.getByTestId("unease").locator(".filled")).toHaveCSS("width", "0px");
    await expect(page.getByTestId("hold")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".flotilla-readings").first()).toBeInViewport({ ratio: 1 });
    const actions = page.locator(".here .ways button");
    await expect(actions).toHaveCount(2);
    for (const action of await actions.all())
      expect(await action.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const instruments = page.locator(
      ".hud .top > header > .card:not(nav), .hud .helm, .hud .flotilla, .hud .site",
    );
    const boxes = await instruments.evaluateAll((cards) =>
      cards.map((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return { name: el.className, left, right, top, bottom };
      }),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(4);
    for (const box of boxes) {
      expect(box.left, box.name).toBeLessThan(30);
      expect(box.right, box.name).toBeLessThan(width * 0.4);
      expect(box.bottom, box.name).toBeLessThanOrEqual(height);
      for (const other of boxes)
        if (other !== box)
          expect(
            box.bottom <= other.top || box.top >= other.bottom,
            `${box.name} / ${other.name}`,
          ).toBe(true);
    }
    expect((await page.locator(".site[data-mood]").boundingBox())?.height).toBeLessThan(184);
    await expect(page.getByTestId("speed")).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(
        () => document.elementFromPoint(innerWidth / 2, innerHeight * 0.78)?.tagName,
      ),
    ).toBe("CANVAS");
    await page.screenshot({ path: `shots/harvest-left-${width}.png` });
  });

test("a new skipper can choose a drive and go ashore without covering the boat", async ({
  page,
}) => {
  await open(page, embark("Sounding"));
  const drive = page.locator(".first-drive");
  const home = page.getByRole("button", { name: SITE.ashore });
  await expect(drive).toBeInViewport({ ratio: 1 });
  await expect(home).toBeInViewport({ ratio: 1 });
  await showFlagship(page);
  await page.getByTestId("provisions-hold").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("provisions-hold")).toBeInViewport({ ratio: 1 });
  expect((await drive.boundingBox())?.x).toBeLessThan(55);
  await page.screenshot({ path: "shots/embark-left.png" });
});
