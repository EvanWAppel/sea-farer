import { expect, test } from "@playwright/test";
import { syncRoster } from "../src/sim/roster";
import { ticksIn } from "../src/sim/state";
import { commission } from "../test/helpers/routes";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

test("select a ship from the flotilla, inspect its crew and passage, then steer without losing the selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { game, a } = shipping();
  const c = commission(game, a.island, {
    name: "Elin Gray",
    called: "Open Hand",
    order: { kind: "supply", from: game.home, to: a.island },
    leg: { from: game.home, left: 0, lands: ticksIn(2) },
  });
  game.tick = ticksIn(1);
  syncRoster(game);
  const hand = c.ship.logbook?.crew[0];
  if (!hand) throw Error("A crewed ship needs a named hand");
  await open(page, game);
  await page.getByTestId("pause").click();
  const fleet = page.getByTestId("flotilla");
  await expect(fleet).toBeVisible();
  const ship = fleet.getByRole("button", { name: "Select Open Hand", exact: true });
  await expect(ship).toContainText("Hull");
  await expect(ship).toContainText("Crew");
  await expect(ship).toContainText("Hold");
  await expect(ship).toContainText("50%");
  await ship.click();
  await expect(ship).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("course")).toContainText(c.called);
  const expand = fleet.getByRole("button", { name: "Details for Open Hand" });
  await expand.click();
  await expect(expand).toHaveAttribute("aria-expanded", "true");
  await expect(fleet).toContainText(c.name);
  await expect(fleet).toContainText(hand.name);
  await expect(fleet).toContainText("Port of call");
  await expect(fleet).toContainText("XP");
  await expand.click();
  await page.mouse.click(585, 270);
  await expect(ship).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("course")).toContainText("Half ahead");
  await page.screenshot({ path: "shots/flotilla.png", animations: "disabled" });
});
