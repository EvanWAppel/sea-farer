import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { embark, embarkInSea, obey } from "../src/sim/game";
import { burnTemple } from "../src/sim/temples";
import { anchorBy } from "../test/helpers/game";
import { open } from "./open";
import { goTo, SCREENS } from "./screens";
import { goToTest } from "./test-game";

test("a double click and a reload both leave Dakku on his first request", async ({ page }) => {
  const king = embark("reed").world.islands.find((i) => i.name === "Gamesh");
  if (!king) throw Error("no Gamesh");
  const game = embarkInSea("reed", king.region);
  const shore = game.world.islands.find((i) => i.name === "Hursan");
  if (!shore) throw Error("no Hursan");
  burnTemple(game, king.id);
  anchorBy(game, shore);
  obey(game, { type: "conversation", scene: "read" });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await goToTest(page, { game: () => game });
  const dialog = page.getByRole("dialog");
  const request = dialog.locator("#request");
  const previous = dialog.locator(".previous");
  await dialog.getByRole("button", { name: "Go on" }).dblclick();
  await expect(request).toContainText("I used to run with the deer");
  await expect(previous).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 380 });
  await expect(previous).toHaveAttribute("hidden", "");
  await expect(request).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).press("Enter");
  await expect(request).toContainText("I used to run with the deer");
});

for (const [width, height, text] of [
  [1280, 720, 100],
  [390, 844, 100],
  [1920, 1080, 100],
  [1280, 720, 200],
] as const) {
  test(`the watch fits, with the boat in sight, at ${width} by ${height}, ${text}%`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (text) => localStorage.setItem("sea-farer:settings", JSON.stringify({ text })),
      text,
    );
    const game = SCREENS["sea-busy"].game();

    await open(page, game);
    await expect(page.locator(".flotilla [data-spot=hull]")).toHaveAttribute("data-low", "true");
    await expect(page.locator(".flotilla [data-spot=gauge]")).toHaveCount(0);
    await expect(page.locator(".flotilla").getByTestId("player-level")).toBeVisible();
    await expect(page.locator(".notices .envoy")).toBeVisible();
    expect(
      await page
        .locator(".notices")
        .evaluate((el) => innerWidth - el.getBoundingClientRect().right),
    ).toBeGreaterThanOrEqual(16);
    expect(
      await page.evaluate(
        () => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.tagName,
      ),
    ).toBe("CANVAS");
    expect(
      await page
        .locator(".hud .card,.notice-tag:visible,.helm dl")
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > innerWidth,
            )
            .map((n) => n.className),
        ),
    ).toEqual([]);
    expect(
      await page.getByTestId("wind").evaluate((n) => n.getClientRects().length),
    ).toBeLessThanOrEqual(3);
    expect(
      await page.evaluate(
        () =>
          Array.from(document.fonts).filter(
            (face) => face.family.includes("Alegreya") && face.status === "loaded",
          ).length,
      ),
    ).toBe(5);
  });

  test(`answers and controls stay reachable at ${width} by ${height}, ${text}%`, async ({
    page,
  }) => {
    test.setTimeout(90_000); // every page there is
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (text) => localStorage.setItem("sea-farer:settings", JSON.stringify({ text })),
      text,
    );
    for (const screen of ["menu", "talk", "market", "home-workshop", "duel"] as const) {
      await goTo(page, SCREENS[screen]);
      const scope = page.locator("dialog[open], .battle").last();
      await expect(scope).toBeVisible();
      expect(
        await scope.evaluate((el) => el.scrollWidth - el.clientWidth),
        screen,
      ).toBeLessThanOrEqual(1);
      for (const button of await scope
        .locator(".responses button:visible, .claim-ways button:visible, .orders > button:visible")
        .all()) {
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeInViewport({ ratio: 1 });
        expect(
          await button.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
        ).toBe(true);
      }
    }
    const end = page.locator(".orders > button");
    const box = await end.boundingBox();
    await page.locator(".order-list").evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect(await end.boundingBox()).toEqual(box);
    await expect(end).toBeInViewport({ ratio: 1 });
  });
}
