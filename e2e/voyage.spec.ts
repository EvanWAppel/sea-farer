import { expect, type Page, test } from "@playwright/test";
import { watersOf } from "../src/sim/depths";
import { type Game, newGame } from "../src/sim/game";
import { dist, polar, TAU, type Vec } from "../src/sim/geometry";
import { bandOrHub } from "../src/sim/regions";
import { addBoat, meet } from "../test/helpers/fight";
import { reopen } from "./harbour";
import { hurry, open } from "./open";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Water a skiff can sail, clear of land, in a sea where a pirate would try it on. */
function openShallows({ world }: Game): Vec {
  for (const sea of world.regions.filter((r) => r.ring === "rim" && bandOrHub(r) === "middling")) {
    // Even the shortest radius of this shelf must leave the prize room to drift.
    const shelf = watersOf(world).shelves[sea.id];
    if (!shelf) throw new Error("no shelf");
    const inside = Math.min(...shelf.coast) - 700;
    for (let turn = 0; turn < 16; turn++)
      for (let out = 500; out < inside; out += 250) {
        const off = polar((turn / 16) * TAU, out);
        const at = { x: sea.x + off.x, y: sea.y + off.y };
        const isClear = world.islands.every((i) => dist(i, at) > i.reach + 700);
        if (isClear) return at;
      }
  }
  throw new Error("no open shallows");
}

/** One turn by the buttons: board if it is likely to work, or fire, or get out of the wind. */
async function playTurn(page: Page): Promise<void> {
  const orders = page.getByRole("region", { name: "Orders" });
  const press = async (name: RegExp) => {
    const button = orders.getByRole("button", { name });
    if ((await button.getAttribute("aria-disabled")) === "true") return false;
    await button.click();
    return true;
  };
  const act = async () => {
    const board = orders.getByRole("button", { name: /^Board them/ });
    const odds = Number.parseInt((await board.locator("small").innerText()).replace(/\D/g, ""), 10);
    return (
      (odds >= 45 && (await press(/^Board them/))) || (await press(/^Fire at the ship(?! and)/))
    );
  };
  if (await act()) return;
  await press(/^Ahead/);
  if (!(await act())) await press(/^Brace/);
}

test("refuse a pirate, beat it, take its ship and sail on", async ({ page }) => {
  test.setTimeout(45_000);
  const game = newGame("Second Thoughts");
  Object.assign(game.ship, { ...openShallows(game), anchored: false, gear: ["muskets"], hands: 5 });
  Object.assign(game.ship, { hull: 60, rig: 60 });
  Object.assign(game.ship.hold, { provisions: 8, timber: 6, ore: 2 });
  const { x, y } = game.ship;
  const boat = addBoat(game, "pirate", { x: x + 320, y: y - 120, kind: "cutter", hands: 5 });
  Object.assign(boat.ship.hold, { salvage: 4, provisions: 6 });
  await open(page, game);

  // It comes to us.
  const meeting = page.getByRole("dialog", { name: boat.name });
  await expect(meeting).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "shots/voyage-1-hailed.png" });
  // They only come after somebody weaker. From here on it has to be somebody who can be beaten.
  boat.ship.hands = 3;
  boat.ship.x = x + 100;
  await reopen(page, meet(game, boat, { by: "them", toll: 5 }));
  await meeting.getByRole("button", { name: "Refuse" }).click();

  // They go first, and are seen to.
  const turn = page.getByTestId("turn");
  await expect(turn).toContainText("Their turn");
  await page.screenshot({ path: "shots/voyage-2-opening.png" });
  await expect(turn).toContainText("Your turn", { timeout: 10_000 });
  await page.screenshot({ path: "shots/voyage-3-first.png" });
  await page.waitForTimeout(450); // or ending the turn at once would be taken for impatience

  const spoils = page.getByRole("dialog", { name: /yours to decide about/ });
  for (let round = 1; round <= 30; round++) {
    await page.waitForTimeout(450); // or an order given at once would be taken for impatience
    await playTurn(page);
    if (round <= 3) await page.screenshot({ path: `shots/voyage-4-round-${round}.png` });
    if (!(await turn.innerText()).includes("Your turn")) break;
    await page.getByRole("button", { name: /^End turn/ }).click();
    if (round === 1) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: "shots/voyage-5-theirs.png" });
    }
    // Seen enough of how they move: hurry them along.
    if ((await turn.innerText()).includes("Their turn")) await hurry(page);
    if ((await turn.innerText()).includes("It is over")) break;
  }
  await expect(spoils).toBeVisible();
  await spoils.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(spoils.getByTestId("aboard")).toContainText("Already in its hold: ");
  await page.screenshot({ path: "shots/voyage-6-spoils.png" });
  await spoils.getByRole("button", { name: "Take the ship" }).click();

  // Theirs, with their cargo and ours in it, and under way.
  await expect(page.getByTestId("class")).toHaveText("Cutter");
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyW");
  // It may have ended the fight with its bow in the wind, and has to be turned out of it.
  await page.keyboard.down("KeyA");
  await expect(page.getByTestId("speed")).not.toHaveText(/^0\.0/, { timeout: 15_000 });
  await page.keyboard.up("KeyA");
  await page.screenshot({ path: "shots/voyage-7-onward.png" });
});
