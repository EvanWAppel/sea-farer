import { expect, test } from "@playwright/test";
import { CROSSINGS } from "../src/content/crossings";
import { LESSON_IDS, LESSONS } from "../src/content/lessons";
import { LEGEND } from "../src/content/power-words";
import { DEPTH_NAMES } from "../src/content/text";
import { watersOf } from "../src/sim/depths";
import { embark } from "../src/sim/game";
import { islandById } from "../src/sim/world";
import { pastEdge } from "../test/helpers/deeps";
import { anchorBy } from "../test/helpers/game";
import { open } from "./open";

test("a skiff is warned of deep water ahead", async ({ page }) => {
  await open(page, pastEdge(-150));
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  await expect(page.getByText(CROSSINGS.rough("ahead", 1, 1))).toHaveCount(0);
  await expect(page.getByText(CROSSINGS.rough("ahead", 1, 1)).first()).toBeVisible();
  await page.screenshot({ path: "shots/deep-ahead.png" });
});

test("and told for as long as it is in it", async ({ page }) => {
  await open(page, pastEdge(-60));
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.deep);
  await expect(page.getByText(CROSSINGS.rough("in", 1, 1)).first()).toBeVisible();
  await expect(page.getByText(CROSSINGS.rough("ahead", 1, 1))).toHaveCount(0);
  await page.screenshot({ path: "shots/deep-in.png" });
});

test("the whole chart has a key to how far a ship can go, for one that can't go everywhere", async ({
  page,
}) => {
  const legend = page.getByRole("region", { name: LEGEND.title });
  await open(page, pastEdge(-800));
  await page.keyboard.press("KeyM");
  await expect(legend).toContainText(LEGEND.reach);
  await expect(legend).toContainText(LEGEND.beyond);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "shots/deep-world.png" });
  await open(page, pastEdge(-800, "frigate"));
  await page.keyboard.press("KeyM");
  await expect(legend).toBeVisible();
  await expect(legend).not.toContainText(LEGEND.reach);
});

test("a frigate needs no warning or range key on either view", async ({ page }) => {
  const game = pastEdge(-800, "frigate");
  // Taught everything but this, so that it would be next.
  await open(
    page,
    game,
    "status",
    LESSON_IDS.filter((id) => id !== "depths"),
  );
  await expect(page.getByTestId("region")).toBeVisible();
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  await page.waitForTimeout(3000);
  await expect(page.getByText(LESSONS.depths.title)).toHaveCount(0);
  await expect(page.getByText(/too deep/)).toHaveCount(0);
  await page.screenshot({ path: "shots/frigate-local.png" });
  await page.keyboard.press("KeyM");
  const legend = page.getByRole("region", { name: LEGEND.title });
  await expect(legend).toBeVisible();
  await expect(legend).not.toContainText(LEGEND.reach);
  await expect(legend).not.toContainText(LEGEND.beyond);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "shots/frigate-world.png" });
});

test("the sea puts a sailing skiff back off the second crossing", async ({ page }) => {
  const g = pastEdge(-100);
  const gap = watersOf(g.world).crossings[1];
  if (!gap) throw Error("no second crossing");
  const { start, end } = gap;
  const heading = Math.atan2(end.y - start.y, end.x - start.x);
  Object.assign(g.ship, {
    x: start.x - 20 * Math.cos(heading),
    y: start.y - 20 * Math.sin(heading),
    heading,
    anchored: true,
    speed: 0,
    sail: 0,
  });
  g.region = gap.from.region;
  await open(page, g);
  await page.keyboard.down("KeyA");
  await page.keyboard.press("KeyW");
  await expect(page.getByText(CROSSINGS.log.join(" ")).first()).toBeVisible();
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  const bow = page.getByTestId("heading");
  const putBack = await bow.innerText();
  await expect(bow).not.toHaveText(putBack);
  await page.keyboard.up("KeyA");
});

test("mend at a stop on crossing two", async ({ page }) => {
  const g = embark("stopover");
  const stop = g.world.regions.find((r) => r.ring === "stopover" && r.difficulty === 2);
  const port = g.world.ports.find((p) => islandById(g.world, p.island).region === stop?.id);
  if (!stop || !port) throw Error("no stopover port");
  const island = islandById(g.world, port.island);
  island.seen = true;
  anchorBy(g, island);
  g.region = stop.id;
  g.coin = 60;
  g.ship.hull = 60;
  await open(page, g);
  await expect(page.getByTestId("region")).toHaveText(stop.name);
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog", { name: island.name });
  await dialog.getByRole("button", { name: /^Have it mended/ }).click();
  await expect(dialog.getByTestId("hull")).toHaveText("Sound");
});

test("put a sailing skiff back at the stop when she tries the second half outward", async ({
  page,
}) => {
  const g = embark("put back");
  const leg = watersOf(g.world).legs[2];
  if (!leg || g.world.regions[leg.from.region]?.ring !== "stopover") throw Error("no outward leg");
  const heading = Math.atan2(leg.end.y - leg.start.y, leg.end.x - leg.start.x);
  Object.assign(g.ship, {
    heading,
    x: leg.start.x - 20 * Math.cos(heading),
    y: leg.start.y - 20 * Math.sin(heading),
    speed: 60,
    anchored: false,
    sail: 2,
  });
  g.region = leg.from.region;
  await open(page, g);
  await expect(page.getByText(CROSSINGS.log.join(" ")).first()).toBeVisible();
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  await expect(page.getByTestId("region")).toHaveText(g.world.regions[g.region]?.name ?? "");
});
