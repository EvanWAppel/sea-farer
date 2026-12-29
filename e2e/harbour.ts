import { expect, type Page } from "@playwright/test";
import { crewName, officialName } from "../src/app/places";
import type { RoleId } from "../src/content/crew";
import { GOOD_IDS } from "../src/content/goods";
import { QUEUE_WORDS } from "../src/content/levels";
import type { Game } from "../src/sim/game";
import type { Port } from "../src/sim/market";
import { type Person, ticksIn } from "../src/sim/state";
import { islandById } from "../src/sim/world";
import { gameAtHome, layUp } from "../test/helpers/fleet";
import { hold } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { seasoned } from "../test/helpers/queue";
import { open } from "./open";

export const person = (role: RoleId, more: Partial<Person> = {}): Person => ({
  name: `Ada ${role.charAt(0).toUpperCase()}${role.slice(1)}`,
  role,
  trait: "tidy",
  owed: 0,
  ...more,
});

/** Out of the way of the game on the page: another one, begun afresh. */
export async function reopen(page: Page, game: Game, waitFor?: string) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await open(page, game, waitFor);
}

/** Home, with plenty of everything in the stores. */
export function richHome(ship: Partial<Game["ship"]> = {}): Game {
  const game = gameAtHome("Gasket Proper");
  for (const good of GOOD_IDS) game.stores[good] = 60;
  Object.assign(game.ship, ship);
  game.ship.hold.provisions = 6;
  game.coin = 60;
  return game;
}

/** A port of the player's with a shipyard, a workshop and plenty of everything. */
/** `name` is what the chart and the dialog call it, and `nick` what the log does. */
export function withYard(): { game: Game; port: Port; name: string; nick: string } {
  const { game, port } = gameInPort("Trivet Major");
  // Somebody who has been at it long enough to build anything.
  seasoned(game);
  islandById(game.world, port.island).seen = true;
  const holding = hold(game, port.island, { how: "agreement", garrison: 2, stability: 71 });
  holding.buildings.push("workshop", "yard", "storehouse");
  for (const good of GOOD_IDS) holding.stores[good] = 80;
  game.coin = 400;
  port.berth = { person: person("gunner", { trait: "hums" }), until: ticksIn(9) };
  const [name, nick] = [officialName(game, port.island), crewName(game, port.island)];
  return { game, port, name, nick };
}

/** A frigate with everything there is to show about a ship. */
function fullShip(game: Game): Game {
  Object.assign(game.ship, { kind: "frigate", hands: 34, hull: 82, rig: 91 });
  game.ship.gear = ["muskets", "guns", "guns", "sails", "strakes", "copper", "bunks", "engine"];
  game.locker = ["guns", "storm", "netting", "scales", "lamp", "hold"];
  Object.assign(game.ship.hold, { provisions: 30, ore: 4 });
  game.people = (["gunner", "carpenter", "cook", "bosun", "surgeon"] as const).map((r, i) =>
    person(r, { trait: (["hums", "noble", "heavy", "swift", "cheap"] as const)[i] ?? "tidy" }),
  );
  const [first] = game.people;
  if (first) first.owed = 7;
  layUp(game, "brig", { hull: 60, hands: 5 }, { called: "Late Ledger", island: here(game) });
  layUp(
    game,
    "sloop",
    {},
    { called: "Civil Apology", island: here(game), how: "coming", ready: ticksIn(1.2) },
  );
  return game;
}
const here = (game: Game) => game.holdings[0]?.island ?? game.home;

/** Every page of a full harbour and of home, pictured, with nothing sticking out of any of them. */
export async function lookRound(page: Page, size: string, text: number): Promise<void> {
  // Not PNG, which takes over three times as long for the shading of the paper as for a plain card.
  const shot = (name: string) =>
    page.screenshot({ path: `shots/fleet-${name}-${size}.jpg`, animations: "disabled" });
  const { game, port } = withYard();
  fullShip(game);
  port.berth = { person: person("pilot"), until: ticksIn(9) };
  const abroad = gameInPort();
  abroad.port.berth = { person: person("surgeon"), until: ticksIn(9) };
  Object.assign(abroad.game.ship, { hull: 60, rig: 50 });
  Object.assign(abroad.game.ship.hold, { timber: 12, ore: 4, salvage: 2 });
  abroad.game.coin = 900;
  for (const [name, at] of [
    ["held", game],
    ["abroad", abroad.game],
    ["home", richHome()],
  ] as const) {
    await reopen(page, at);
    await page.addStyleTag({ content: `:root { font-size: ${16 * text}px; }` });
    await shot(`${name}-sea`);
    await page.keyboard.press("KeyF");
    const pages = page.locator("dialog > [role=tablist]").getByRole("tab");
    for (const [i, tab] of (await pages.all()).entries()) {
      await tab.click();
      await shot(`${name}-${i}`);
      expect(await page.evaluate(sticksOut)).toEqual([]);
      // The workshop has tabs of its own, for the kinds of thing it makes.
      const kinds = page.getByRole("tablist", { name: QUEUE_WORDS.recipes }).getByRole("tab");
      for (const [j, kind] of (await kinds.all()).entries()) {
        await kind.click();
        await shot(`${name}-${i}-${j}`);
        expect(await page.evaluate(sticksOut)).toEqual([]);
      }
    }
    await page.keyboard.press("KeyF");
  }
}

/** Whatever doesn't fit in the dialog from side to side, or the dialog itself if the screen can't hold it. */
function sticksOut(): string[] {
  const { top, bottom, left, right } = (
    document.querySelector("dialog") as Element
  ).getBoundingClientRect();
  const fits = top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
  // A column that is too wide for its place lies over the one beside it.
  const wide = [...document.querySelectorAll("dialog, .page, .page > *, .page > * > *")]
    .filter((el) => el.scrollWidth > el.clientWidth + 1)
    .map((el) => el.outerHTML.slice(0, 80));
  return [...(fits ? [] : ["the dialog is too big for the screen"]), ...wide];
}
