import { expect, type Page, test } from "@playwright/test";
import { BATTLE } from "../src/content/fight-words";
import type { Gear } from "../src/content/goods";
import { HULL_IDS, HULLS, type HullId } from "../src/content/hulls";
import { HULL_ART } from "../src/render/hulls";
import { type Game, newGame } from "../src/sim/game";
import type { Ship } from "../src/sim/sailing";
import type { Fighter, GameEvent, Person } from "../src/sim/state";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { hurry, open, sure } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const turn = (page: Page) => page.getByTestId("turn");
const order = (page: Page, name: RegExp) =>
  page.getByRole("region", { name: "Orders" }).getByRole("button", { name });
const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const over = (page: Page) => page.locator(".over");
const THEM = "Civil Apology";

const FULL: Record<HullId, Gear[]> = {
  skiff: ["muskets"],
  cutter: ["muskets", "guns"],
  sloop: ["muskets", "guns", "sails"],
  brig: ["muskets", "guns", "chaser", "strakes"],
  frigate: ["muskets", "guns", "guns", "chaser", "strakes"],
  leviathan: [
    "muskets",
    "guns",
    "guns",
    "guns",
    "chaser",
    "grapnels",
    "strakes",
    "strakes",
    "netting",
  ],
};

interface Setting {
  you?: Partial<Fighter>;
  them?: Partial<Fighter>;
  mine?: Partial<Ship>;
  theirs?: Partial<Ship>;
}

/** Two ships of a kind on open water, fitted out and fully manned unless told otherwise. */
function fight(kind: HullId, { you, them, mine, theirs }: Setting = {}): Game {
  const game = newGame("Trivet Major");
  const { maxHands: hands, moves } = HULLS[kind];
  const ship = { kind, hands, gear: FULL[kind] };
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, ...ship, ...mine });
  const boat = addBoat(game, "pirate", { ...ship, ...theirs });
  return joinBattle(
    game,
    boat,
    { moves, most: moves, ...you },
    { moves, most: moves, ...them },
    { land: [] },
  );
}

const person = (name: string, role: Person["role"]): Person => ({
  name,
  role,
  trait: "tidy",
  owed: 0,
});

/** Side on to each other, two hexes apart. */
const BESIDE = { you: { at: { q: 0, r: 0 } }, them: { at: { q: -1, r: 2 } } };

test("ending fires the promised volley and announces the balance once per round", async ({
  page,
}) => {
  await open(page, fight("brig", BESIDE), "turn");
  const balance = page.getByTestId("balance");
  const announcement = page.getByTestId("round-balance");
  await expect(announcement).toHaveText("Round 1. Even");
  await expect(announcement).toHaveAttribute("role", "status");
  const early = order(page, /^Fire at the ship(?! and)/);
  const end = order(page, /^Fire at the ship and end the turn/);
  await expect(end).toContainText(await early.locator("small").innerText());
  await page.keyboard.press("KeyZ");
  await expect(order(page, /^Fire at the sails and end the turn/)).toContainText("torn");
  await page.keyboard.press("KeyX");
  await end.click();
  await expect(page.getByRole("log")).toContainText(/musket/i);
  await expect(page.getByRole("log")).toContainText(/gun shots/i);
  await expect(balance.locator("b").first()).toHaveText(/−|No loss/);
  await expect(announcement).toHaveText("Round 1. Even");
  await hurry(page);
  await expect(announcement).toHaveText(/^Round 2. (Even|You're ahead|You're losing)$/);
  await expect(balance.locator("b").last()).toHaveText(/−|No loss/);
});

test("hold fire stays set and a bad angle explains a quiet turn", async ({ page }) => {
  const game = fight("brig", { ...BESIDE, mine: { gear: ["chaser"] } });
  await open(page, game, "turn");
  await expect(order(page, /^End turn/)).toContainText("Nothing bears that way");
  await page.keyboard.press("KeyC");
  await order(page, /^End turn/).click();
  await hurry(page);
  await expect(order(page, /^Hold fire/)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("log")).not.toContainText(/your .*chaser|You fire/);
});

test("a gun fight from the start to the bottom, by keyboard alone", async ({ page }) => {
  test.setTimeout(45_000);
  const game = fight("brig", { ...BESIDE, mine: { gear: ["muskets", "guns", "guns"] } });
  // Both crews stay aboard long enough for the guns to sink the brig.
  game.rng.s = 1;
  Object.assign(game.boats.at(-1)?.ship ?? {}, { hull: 60, gear: ["muskets", "guns"] });
  await open(page, game, "turn");
  await expect(order(page, /^The ship/)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyZ");
  await expect(order(page, /^The sails/)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyX");
  await expect(order(page, /^The ship/)).toHaveAttribute("aria-pressed", "true");
  await expect(order(page, /^Fire at the ship(?! and)/)).toContainText(
    /26 muskets at \d+%, 4 guns at \d+%: ~\d+% off the hull/,
  );
  await page.screenshot({ path: "shots/guns-picked.png" });

  const hull = card(page, THEM).getByTestId("hull");
  await expect(hull).toHaveText("Dented, and creaking about it");
  let holed = false;
  for (let round = 1; round <= 20 && !(await over(page).isVisible()); round++) {
    // Turn until the guns bear, if they can be made to.
    for (
      let i = 0;
      i < 3 &&
      !(await order(page, /^Fire at the ship(?! and)/).innerText()).includes("off the hull");
      i++
    )
      await page.keyboard.press("KeyE");
    if (await order(page, /^Fire at the ship(?! and)/).isEnabled())
      await page.keyboard.press("Digit2");
    if (await over(page).isVisible()) break;
    // Whatever was picked stays picked.
    await expect(order(page, /^The ship/)).toHaveAttribute("aria-pressed", "true");
    if (!holed && (await card(page, THEM).getByTestId("holed").isVisible())) {
      holed = true;
      await page.screenshot({ path: "shots/guns-holed.png" });
    }
    await page.keyboard.press("Space");
    await hurry(page);
  }
  expect(holed).toBe(true);
  await expect(page.getByRole("log")).toContainText(/your 4 gun shots go(es)? into the hull/);
  await expect(page.getByRole("log")).toContainText(`The ${THEM} goes down`);
  await expect(page.locator(".flash")).toHaveText("goes down");
  await expect(over(page)).toContainText("They've gone down.");
  await expect(over(page).getByTestId("salvaged")).toHaveText(/^You fish out .*4 salvage/);
  await page.screenshot({ path: "shots/guns-sunk.png" });
  await page.waitForTimeout(450);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("status")).toBeVisible();
});

test("the same orders by mouse alone, and a reason for every one that can't be given", async ({
  page,
}) => {
  await open(page, fight("brig", BESIDE), "turn");
  await expect(order(page, /^(Muskets|Guns|Chaser)/)).toHaveCount(0);
  await order(page, /^Hold fire/).click();
  await expect(order(page, /^End turn/)).toContainText("Hold fire");
  for (const name of [/^Fire at the sails/, /^Fire at the ship/]) {
    await expect(order(page, name)).toBeEnabled();
    await expect(order(page, name)).toContainText(/26 muskets at \d+%, 2 guns at \d+%/);
  }
  await order(page, /^Fire at the sails/).click();
  await expect(page.getByRole("log")).toContainText(/gun shots?/);
  await expect(page.locator(".shots line")).toHaveCount(28);
  await expect(turn(page)).toContainText("Action used");
  // The one just pressed is still there to be read.
  await expect(order(page, /^Fire at the sails/)).toContainText("One action a turn");
});

test("the map shows what each weapon bears on, from where the ship is and where it might be", async ({
  page,
}) => {
  await open(page, fight("brig", BESIDE), "turn");
  const arcs = page.locator(".arcs");
  const filled = arcs.locator("[data-weapon] .sides");
  await expect(arcs.locator("[data-weapon]")).toHaveCount(3);
  await expect(page.locator(".arc-name")).toHaveText(["Muskets", "Guns", "Chaser"]);
  await expect(filled).toHaveCount(3);
  for (const side of await filled.all()) await expect(side).not.toHaveCSS("fill", "none");
  // Each has an edge of its own, and not only a colour.
  const dashes = await arcs
    .locator("[data-weapon] .sides")
    .evaluateAll((all) => all.map((el) => getComputedStyle(el).strokeDasharray));
  expect(new Set(dashes).size).toBe(3);

  // The chaser reaches three hexes past the muskets, and only ahead.
  const spanOf = (weapon: string) =>
    arcs.locator(`[data-weapon="${weapon}"]`).evaluate((el) => {
      const { x, width, height } = (el as SVGGElement).getBBox();
      return { left: x, right: x + width, high: height };
    });
  const [chaser, guns, muskets] = [
    await spanOf("chaser"),
    await spanOf("guns"),
    await spanOf("muskets"),
  ];
  expect(chaser.left).toBeCloseTo(0);
  expect(chaser.right).toBeCloseTo(8.5);
  expect(muskets.right).toBeCloseTo(5.5);
  expect(guns.high).toBeCloseTo(13 * Math.cos(Math.PI / 6));

  // Turned about on another hex, it is another matter.
  const plan = page.getByTestId("plan");
  await page.locator('[data-hex="1,0"]').hover();
  await expect(plan).toContainText(/From there: 26 muskets at \d+%, 2 guns at \d+%$/);
  await page.locator('[data-hex="1,0"]').click();
  await page.locator('.ring [data-facing="2"]').hover();
  await expect(arcs).toHaveAttribute("transform", /rotate\(120/);
  await expect(plan).toContainText(/From there: 13 muskets at \d+%, the chaser at \d+%/);
  await expect(plan).toContainText("Which way should it point?");
  await page.screenshot({ path: "shots/guns-plan.png" });
});

test("guns with nobody to serve them have no water marked as theirs", async ({ page }) => {
  // One hand can fire a musket, and a gun takes two.
  const game = fight("cutter", { ...BESIDE, mine: { hands: 1 } });
  await open(page, game, "turn");
  await expect(order(page, /^Fire at the ship(?! and)/)).toContainText("1 musket");
  const arcs = page.locator(".arcs [data-weapon]");
  await expect(arcs).toHaveCount(1);
  await expect(arcs).toHaveAttribute("data-weapon", "muskets");
});

test("the aim of it is to sink somebody if either side has a gun", async ({ page }) => {
  const armed: Partial<Ship> = { gear: ["muskets", "guns"] };
  const not: Partial<Ship> = { gear: ["muskets"] };
  for (const [mine, theirs, sinks] of [
    [armed, not, true],
    [not, armed, true],
    [not, not, false],
  ] as const) {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await open(page, fight("cutter", { ...BESIDE, mine, theirs }), "turn");
    await expect(page.locator(".aim")).toContainText(sinks ? BATTLE.aimGuns : BATTLE.aim);
  }
});

test("after firing by keyboard, Space ends the turn as its button says", async ({ page }) => {
  await open(page, fight("brig", { ...BESIDE, theirs: { gear: [] } }), "turn");
  const fire = order(page, /^Fire at the sails/);
  await fire.focus();
  await page.keyboard.press("Enter");
  await expect(turn(page)).toContainText("Action used");
  await expect(fire).toHaveAttribute("aria-disabled", "true");
  await expect(fire).not.toBeFocused();
  await expect(order(page, /^End turn/)).toContainText("Space");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await hurry(page);

  // A button that can be pressed again keeps its place.
  const moves = async () => Number.parseInt(await page.getByTestId("moves").innerText(), 10);
  const had = await moves();
  await order(page, /^Left/).focus();
  await page.keyboard.press("Space");
  await expect.poll(moves).toBe(had - 1);
  await expect(order(page, /^Left/)).toBeFocused();
  await expect(turn(page)).toContainText("Your turn");
});

test("board from two hexes off, by grapnel", async ({ page }) => {
  const game = fight("sloop", {
    ...BESIDE,
    mine: { gear: ["muskets", "grapnels"] },
    theirs: { hands: 4 },
  });
  const taken = (events: GameEvent[]) =>
    events.some((e) => e.type === "battle" && e.note.what === "boarded" && e.note.won);
  await open(page, sure(game, { do: "board", at: 1 }, taken), "turn");
  await expect(order(page, /^Board them/)).toContainText(/\d+% to take it, by grapnel/);
  await page.screenshot({ path: "shots/grapnels.png" });
  await page.keyboard.press("Digit3");
  await expect(page.getByRole("log")).toContainText("Over the rail you go.");
  await expect(page.getByRole("dialog", { name: /yours to decide about/ })).toBeVisible();
});

test("a ship on the end of grapnels can't run, and is told so", async ({ page }) => {
  const game = fight("sloop", {
    you: { at: { q: -8, r: 3 }, facing: 3 },
    them: { at: { q: -7, r: 3 } },
    theirs: { gear: ["muskets", "grapnels"] },
  });
  await open(page, game, "turn");
  await expect(order(page, /^Run for it/)).toBeDisabled();
  await expect(order(page, /^Run for it/)).toContainText("Their grapnels have you");
});

test("a bosun gets by with fewer hands, and the card knows it", async ({ page }) => {
  // A sloop wants six, or with a bosun, five.
  const game = fight("sloop", { ...BESIDE, mine: { hands: 5 }, theirs: { hands: 5 } });
  game.people = [person("Hob Pell", "bosun")];
  await open(page, game, "turn");
  await expect(card(page, THEM).getByTestId("short")).toBeVisible();
  await expect(card(page, "You").getByTestId("crew")).toContainText("5 hands");
  await expect(card(page, "You").getByTestId("short")).toHaveCount(0);
});

const isSunk = (events: GameEvent[]) =>
  events.some((e) => e.type === "battle" && e.note.what === "sank" && e.note.who === 0);

test("being sunk is a loss that explains itself, and says who went with it", async ({ page }) => {
  const game = fight("brig", { ...BESIDE, mine: { hull: 6 } });
  game.people = [person("Ada Marrow", "gunner"), person("Hob Pell", "cook")];
  await open(page, sure(game, { do: "end" }, isSunk), "turn");
  await expect(card(page, "You").getByTestId("holed")).toBeVisible();
  await expect(page.locator(".aim")).toContainText("sink them");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await expect(over(page)).toContainText("The ship has gone down", { timeout: 10_000 });
  await expect(over(page).getByTestId("missing")).toHaveText(
    /^(Ada Marrow and Hob Pell|Hob Pell and Ada Marrow) went with it\.$/,
  );
  await expect(page.getByRole("log")).toContainText("The ship goes down.");
  // It is a little late for advice.
  await expect(page.locator(".aim")).toHaveCount(0);
  await page.screenshot({ path: "shots/sunk.png" });
  await page.waitForTimeout(450);
  await page.keyboard.press("Enter");
  await expect(page.locator(".notices")).toContainText("You wash up");
});

test("a ship that went down with its bosun isn't then called short of hands", async ({ page }) => {
  const game = fight("sloop", { ...BESIDE, mine: { hull: 6, hands: 5 } });
  game.people = [person("Hob Pell", "bosun")];
  // Lost, with all five of them still aboard to be counted.
  const whole = (events: GameEvent[]) =>
    isSunk(events) &&
    !events.some(
      (e) =>
        e.type === "battle" &&
        e.note.what === "fired" &&
        e.note.at === 0 &&
        (e.note.aim === "crew" ? e.note.lost : (e.note.felled ?? 0)) > 0,
    );
  await open(page, sure(game, { do: "end" }, whole), "turn");
  await expect(card(page, "You").getByTestId("short")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(over(page)).toBeVisible({ timeout: 10_000 });
  await expect(card(page, "You").getByTestId("crew")).toContainText("5 hands");
  await expect(card(page, "You").getByTestId("short")).toHaveCount(0);
});

/**
 * Be ready to press the button that ends a fight the moment there is one, then do what ends it.
 * Ready first: on a busy machine, whoever starts late clicks when clicks are allowed again.
 */
async function leaveAtOnce(page: Page, end: () => Promise<void>): Promise<void> {
  await page.evaluate(() => {
    const seen = new MutationObserver(() => {
      const button = document.querySelector<HTMLElement>(".over button.primary");
      if (!button) return;
      seen.disconnect();
      button.click();
      document.body.dataset.pressed = "yes";
    });
    seen.observe(document.body, { childList: true, subtree: true });
  });
  await end();
  await expect(page.locator("body")).toHaveAttribute("data-pressed", "yes");
  await page.waitForTimeout(450);
  await expect(over(page)).toBeVisible();
}

test("a click meant for the fight doesn't skip how it ended", async ({ page }) => {
  await open(
    page,
    sure(fight("brig", { ...BESIDE, mine: { hull: 6 } }), { do: "end" }, isSunk),
    "turn",
  );
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  await leaveAtOnce(page, () => page.keyboard.press("KeyL"));
  await over(page).getByRole("button").click();
  await expect(page.locator(".notices")).toContainText("You wash up");
});

test("nor when it is the player's own shot that ends it", async ({ page }) => {
  const theirs = (events: GameEvent[]) =>
    events.some((e) => e.type === "battle-over" && e.how === "they-sank");
  const last = sure(
    fight("brig", { ...BESIDE, theirs: { hull: 4 } }),
    { do: "fire", at: 1, aim: "hull", by: "guns" },
    theirs,
  );
  await open(page, last, "turn");
  await page.keyboard.press("KeyX");
  await leaveAtOnce(page, () => page.keyboard.press("Digit2"));
  await over(page).getByRole("button").click();
  await expect(page.getByTestId("status")).toBeVisible();
});

test("somebody lost is named when it happens, and again once it is over", async ({ page }) => {
  const game = fight("sloop", {
    ...BESIDE,
    mine: { hands: 6, gear: ["muskets", "grapnels"] },
    theirs: { hands: 3, gear: ["muskets"] },
  });
  game.people = [person("Ada Marrow", "gunner")];
  const lost = (events: GameEvent[]) =>
    events.some((e) => e.type === "battle-over" && e.how === "won") &&
    events.some((e) => e.type === "person-lost");
  await open(page, sure(game, { do: "board", at: 1 }, lost), "turn");
  await page.keyboard.press("Digit3");
  await expect(page.getByRole("log")).toContainText("Ada Marrow is gone.");
  const dialog = page.getByRole("dialog", { name: /yours to decide about/ });
  await expect(dialog.getByTestId("missing")).toContainText("Ada Marrow is no longer with you.");
});

test("a hurried key or click after their turn is not an order", async ({ page }) => {
  await open(page, fight("brig", { ...BESIDE, theirs: { gear: [] } }), "turn");
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  // One to hurry them, and the rest from the same impatience.
  for (const key of ["KeyL", "KeyX", "Digit2", "Digit4", "Digit5", "KeyQ", "KeyW", "Digit1"])
    await page.keyboard.press(key);
  await expect(turn(page)).toContainText("Your turn");
  await expect(turn(page)).toContainText("One action left");
  await expect(page.getByTestId("moves")).toHaveText("3 moves left");
  // Then it is one.
  await page.waitForTimeout(450);
  await page.keyboard.press("Digit4");
  await expect(turn(page)).toContainText("Action used");

  // Nor is a click, the moment there is something to click on.
  await page.keyboard.press("Space");
  await expect(turn(page)).toContainText("Their turn");
  await page.waitForTimeout(350);
  await page.keyboard.press("KeyL");
  const clicked = await page.evaluate(async () => {
    const find = () =>
      [...document.querySelectorAll<HTMLElement>(".orders .choice")].find((el) =>
        el.textContent?.startsWith("Brace"),
      );
    while (find()?.ariaDisabled !== "false") await new Promise(requestAnimationFrame);
    find()?.click();
    return find()?.textContent;
  });
  expect(clicked).toMatch(/^Brace/);
  await expect(turn(page)).toContainText("One action left");
});

test("a ship with guns and no muskets is armed, and says with what", async ({ page }) => {
  const armed = { gear: ["guns", "strakes"] satisfies Gear[] };
  await open(page, fight("cutter", { ...BESIDE, mine: armed, theirs: { gear: [] } }), "turn");
  await expect(card(page, "You").getByTestId("crew")).toHaveText(/hands, armed$/);
  await expect(card(page, "You").getByTestId("arms")).toHaveText("2 guns a side; strakes");
  await expect(card(page, THEM).getByTestId("crew")).toHaveText(/hands$/);
  await expect(card(page, THEM).getByTestId("arms")).toHaveText("Unarmed");
  // Aim still matters with just one weapon.
  await expect(order(page, /^Guns/)).toHaveCount(0);
  await expect(order(page, /^Fire at the ship(?! and)/)).toBeEnabled();
});

test("each hull is drawn as itself", async ({ page }) => {
  const seen = new Set<string>();
  for (const kind of HULL_IDS) {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await open(page, fight(kind, BESIDE), "turn");
    const { path } = HULL_ART[kind];
    await expect(page.getByTestId("you").locator(`.vessel path[d="${path}"]`)).toHaveCount(1);
    seen.add(path);
    await page.screenshot({
      path: `shots/fight-hull-${kind}.png`,
      clip: { x: 280, y: 240, width: 400, height: 320 },
    });
  }
  expect(seen.size).toBe(HULL_IDS.length);
});

test("taking a ship is weighed with every gun and plate counted", async ({ page }) => {
  const them = { at: { q: 1, r: -1 }, out: "struck" } as const;
  const game = fight("brig", {
    them,
    theirs: { kind: "leviathan", hands: 5, gear: FULL.leviathan },
  });
  Object.assign(game.battle ?? {}, { stage: "spoils" });
  await open(page, game, "turn");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: /^Take the ship/ }).check();
  await expect(dialog.getByRole("region", { name: "Yours" }).getByTestId("arms")).toHaveText(
    "Muskets, 2 guns a side, chaser; strakes",
  );
  await expect(dialog.getByRole("region", { name: "Theirs" }).getByTestId("arms")).toHaveText(
    "Muskets, 6 guns a side, chaser, grapnels; strakes ×2, nets",
  );
  await page.screenshot({ path: "shots/guns-spoils.png" });
});

const SCREENS = [
  ["1280x720", 1280, 720, 1],
  ["1024x700", 1024, 700, 1],
  ["text-200", 1280, 720, 2],
] as const;

for (const kind of ["skiff", "brig", "leviathan"] as const)
  for (const [name, width, height, text] of SCREENS)
    test(`a ${kind} fight fits: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      // At their most talkative: hurt, holed and braced.
      const game = fight(kind, {
        ...BESIDE,
        them: { ...BESIDE.them, braced: true },
        theirs: { hull: 30, rig: 40 },
      });
      await open(page, game, "turn");
      if (text !== 1)
        await page.addStyleTag({ content: `:root { font-size: ${16 * text}px !important }` });
      await page.screenshot({ path: `shots/fight-${kind}-${name}.png` });
      const scrolls = await page.evaluate(() => {
        const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
        const aside = document.querySelector("aside") as HTMLElement;
        return {
          page: scrollWidth > clientWidth || scrollHeight > clientHeight,
          across: aside.scrollWidth > aside.clientWidth,
        };
      });
      expect(scrolls).toEqual({ page: false, across: false });
      const [end, log] = [order(page, /^Fire at the ship and end the turn/), page.getByRole("log")];
      if (text === 1) {
        await expect(end).toBeInViewport({ ratio: 1 });
        await expect(log).toBeInViewport({ ratio: 1 });
        // The log gets the spare room above its 3.2rem minimum. Scrolling orders can't move Space.
        expect(
          await log.evaluate((el) => el.getBoundingClientRect().height),
        ).toBeGreaterThanOrEqual(3.2 * 16 + 40);
        const bottom = await end.evaluate((el) => el.getBoundingClientRect().bottom);
        expect(height - bottom).toBeLessThanOrEqual(8);
        await order(page, /^Run for it/).scrollIntoViewIfNeeded();
        await expect(order(page, /^Run for it/)).toBeInViewport({ ratio: 1 });
        await expect(log).toBeInViewport({ ratio: 1 });
        expect(await end.evaluate((el) => el.getBoundingClientRect().bottom)).toBe(bottom);
        // With the most there ever is to say about a plan, the words still keep off the map.
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        await expect(page.getByTestId("plan")).toContainText("Which way should it point?");
        await page.screenshot({ path: `shots/fight-${kind}-${name}-plan.png` });
        const [field, plan] = [
          await page.locator(".field .grid").boundingBox(),
          await page.locator(".plan").boundingBox(),
        ];
        expect(plan?.y).toBeGreaterThanOrEqual((field?.y ?? 0) + (field?.height ?? 0));
      } else {
        // The side scrolls by itself, to whatever the keyboard is on.
        await end.focus();
        await expect(end).toBeInViewport({ ratio: 1 });
        await page.screenshot({ path: `shots/fight-${kind}-${name}-end.png` });
      }
    });

test("a turn between leviathans is a few keys, and theirs is over in a few seconds", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await open(page, fight("leviathan", BESIDE), "turn");
  await page.keyboard.press("KeyX");
  for (let round = 2; round <= 4; round++) {
    await page.keyboard.press("KeyW");
    await page.keyboard.press("Digit2");
    await page.keyboard.press("Space");
    const began = Date.now();
    await expect(turn(page)).toContainText("Their turn");
    await expect(turn(page)).toContainText("Your turn", { timeout: 12_000 });
    const took = Date.now() - began;
    console.log(`round ${round - 1}: their turn took ${took} ms`);
    expect(took).toBeLessThan(5000);
    await expect(turn(page)).toContainText(`Round ${round}`);
    await page.waitForTimeout(450);
  }
  await page.screenshot({ path: "shots/leviathans.png" });
});
