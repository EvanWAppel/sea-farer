import { expect, type Page } from "@playwright/test";
import { settled } from "../src/bot/powers";
import { RECIPES } from "../src/content/goods";
import { HULLS } from "../src/content/hulls";
import { HELP, type LessonId } from "../src/content/lessons";
import { QUEUE_WORDS } from "../src/content/levels";
import type { PerkId } from "../src/content/perks";
import { SETTINGS } from "../src/content/settings-words";
import { LANDMARKS } from "../src/content/tales";
import { TOP_LEVEL, xpFor } from "../src/sim/experience";
import { embark, newGame, obey } from "../src/sim/game";
import { powerOf } from "../src/sim/powers";
import { landOf } from "../src/sim/regions";
import type { Game } from "../src/sim/state";
import { ticksIn } from "../src/sim/state";
import { crowd, type Entry } from "../test/helpers/company";
import { neighbours } from "../test/helpers/dealings";
import { empireOf } from "../test/helpers/empire";
import { addBoat, joinBattle, meet } from "../test/helpers/fight";
import { layUp } from "../test/helpers/fleet";
import { anchorBy, anchorClear, anchorHome, ordinaryWaters } from "../test/helpers/game";
import { emptyIslands, hold } from "../test/helpers/holdings";
import { hubGame } from "../test/helpers/hub";
import { gameInPort } from "../test/helpers/ports";
import { afloat } from "../test/helpers/powers";
import { commission } from "../test/helpers/routes";
import { richHome, withYard } from "./harbour";
import { open, sure } from "./open";

/** One screen of the game: a game to open, and how to get there from it. */
export interface Screen {
  game: () => Game;
  waitFor?: string;
  keys?: readonly string[];
  /** Which tab, for a page of several. */
  tab?: number;
  /** Which of the workshop's own tabs, by name, after that. */
  kind?: string;
  /** A button to press after that. */
  press?: string;
  /** What its player has been told, if that isn't everything there is. */
  taught?: LessonId[];
  /** For what comes up by itself a moment later, in milliseconds. */
  settle?: number;
}

/** Somebody on the way to the first island the player holds. */
function raid(game: Game): void {
  const [held] = game.holdings;
  const domain = game.domains.find((d) => d.by === "salvage");
  if (!held || !domain) throw new Error("nothing to attack, or nobody to do it");
  const lands = game.tick + ticksIn(1.5);
  held.raid = { lands, strength: 6, by: "salvage" };
  const fleet = { by: "salvage", why: "attack", to: held.island, from: domain.island } as const;
  afloat(game, { ...fleet, left: game.tick - ticksIn(1), lands });
}

/** A sea with as much to say as there can be: an envoy, raiders, a boat alongside, and a harbour. */
function busy(): Game {
  const game = neighbours(5);
  anchorHome(game);
  raid(game);
  addBoat(game, "trader", { speed: 0, sail: 0, anchored: true });
  Object.assign(powerOf(game, "salvage"), {
    wants: { what: "tribute", coin: 20, until: game.tick + ticksIn(1) },
  });
  Object.assign(game.ship, { hull: 40, hands: 1 });
  Object.assign(game.ship.hold, { timber: 4, ore: 3, salvage: 2, provisions: 1 });
  return game;
}

/** The powers all over the place, everything seen, and a fleet on its way. */
export function wide(): Game {
  // A hundred days on, when they have regions of their own.
  const game = settled("Trivet Major", 100);
  ordinaryWaters(game.world);
  hold(game, emptyIslands(game).find((i) => i.region === landOf(game, game.home).region)?.id ?? 0);
  for (const island of game.world.islands) island.seen = true;
  raid(game);
  return game;
}

function landmark(): Game {
  const game = newGame("Trivet Major");
  game.coin = 40;
  const island = emptyIslands(game).at(-3);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
  island.seen = true;
  island.name = LANDMARKS.stairs.name;
  game.world.landmarks = [{ id: "stairs", island: island.id, told: false }];
  return game;
}

function trader(): Game {
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 0, speed: 0 });
  game.coin = 40;
  Object.assign(game.ship.hold, { timber: 6, ore: 4 });
  const boat = addBoat(game, "trader", { speed: 0, sail: 0, anchored: true });
  Object.assign(boat.ship.hold, { ore: 9, glow: 2, provisions: 5 });
  boat.coin = 33;
  return meet(game, boat);
}

function duel(): Game {
  const game = newGame("Trivet Major");
  const gear = ["muskets", "guns", "grapnels"] as Game["ship"]["gear"];
  Object.assign(game.ship, { x: 0, y: 3200, kind: "brig", hands: 20, gear });
  const boat = addBoat(game, "pirate", { kind: "cutter", hands: 8, gear: ["muskets", "guns"] });
  joinBattle(game, boat);
  return game;
}

/** A beaten ship to decide about, with something in it. */
function won(): Game {
  const strong: Entry = { ship: { kind: "brig", hands: 24, gear: ["muskets", "guns"] } };
  const beaten: Entry = { ship: { hands: 1 }, fighter: { at: { q: 0, r: 0 }, began: 10 } };
  const game = crowd([beaten], [], { ...strong, fighter: { at: { q: -1, r: 0 } } });
  const [boat] = game.boats;
  if (boat) Object.assign(boat.ship.hold, { timber: 3, ore: 2 });
  const act = { do: "board", at: 1 } as const;
  const lucky = sure(game, act, (events) =>
    events.some((e) => e.type === "battle" && e.note.what === "struck"),
  );
  obey(lucky, { type: "battle", act });
  return lucky;
}

const asking = () => hubGame(1, { stage: "asking", tries: 2, cleared: true });
const answered = () => {
  const game = asking();
  obey(game, { type: "answer-machine", answer: "slow" });
  return game;
};
/** Every page there is. */
export const SCREENS = {
  sea: { game: () => newGame("Trivet Major") },
  "sea-busy": { game: busy },
  "sea-hub": { game: () => hubGame(1) },
  chart: { game: wide, keys: ["KeyM"] },
  menu: { game: () => newGame("Trivet Major"), keys: ["Escape"] },
  settings: { game: () => newGame("Trivet Major"), keys: ["Escape"], press: SETTINGS.title },
  talk: {
    game: () => {
      const game = embark("contacts");
      game.player = "Nell Gull";
      const land = game.world.islands.find((i) => i.name === "Birch Landing");
      if (!land || !anchorClear(game, land)) throw Error("No berth at Birch Landing");
      land.seen = true;
      return game;
    },
    keys: ["KeyC"],
  },
  help: { game: () => newGame("Trivet Major"), keys: ["Escape"], press: HELP.title },
  lesson: { game: () => newGame("Trivet Major"), taught: [], settle: 2200 },
  "home-ship": { game: richHome, keys: ["KeyF"], tab: 0 },
  "home-crew": { game: richHome, keys: ["KeyF"], tab: 1 },
  "home-laid-up": { game: queued, keys: ["KeyF"], tab: 0 },
  "home-workshop": { game: queued, keys: ["KeyF"], tab: 2 },
  "home-boats": { game: queued, keys: ["KeyF"], tab: 2, kind: "Boats" },
  "home-levels": { game: richHome, keys: ["KeyF"], tab: 2, kind: "Home" },
  market: { game: () => gameInPort().game, keys: ["KeyF"], tab: 0 },
  "held-harbour": { game: () => withYard().game, keys: ["KeyF"], tab: 0 },
  "held-workshop": { game: () => withYard().game, keys: ["KeyF"], tab: 3, kind: "Boats" },
  "level-card": { game: levelling, waitFor: "level-room" },
  // One choice waiting, and one made; then every one there is, with more islands than can be minded.
  record: { game: () => atLevel(3, ["rations"]), keys: ["KeyI"] },
  "record-all": { game: overstretched, keys: ["KeyI"] },
  "sea-choice": { game: () => atLevel(2) },
  claim: { game: () => gameInPort().game, keys: ["KeyC"] },
  empire: { game: () => empireOf(8), keys: ["KeyT"] },
  "empire-none": { game: () => newGame("Trivet Major"), keys: ["KeyT"] },
  powers: { game: wide, keys: ["KeyO"], tab: 0 },
  "powers-news": { game: wide, keys: ["KeyO"], tab: 1 },
  captains: { game: captainsAbout, keys: ["KeyK"] },
  meeting: { game: trader, waitFor: "said" },
  below: { game: () => hubGame(1), keys: ["KeyU"] },
  question: { game: asking, waitFor: "question" },
  "question-sure": { game: asking, waitFor: "question", keys: ["Digit1"] },
  epilogue: { game: answered, keys: ["KeyU"] },
  tale: { game: landmark, waitFor: "tale-text" },
  duel: { game: duel, waitFor: "turn" },
  "duel-lesson": { game: duel, waitFor: "turn", taught: [], settle: 2200 },
  company: { game: () => crowd([{}, {}, {}], [{}, {}]), waitFor: "turn" },
  // Their turn, step by step, with somebody firing.
  shots: { game: () => crowd([{}, {}], [{}]), waitFor: "turn", keys: ["Digit1"], settle: 700 },
  machine: { game: machineFight, waitFor: "turn" },
  spoils: { game: won, waitFor: "turn", settle: 1500 },
} as const satisfies Record<string, Screen>;

/** At home, at a level of the player's, with these perks chosen. */
export function atLevel(level: number, perks: PerkId[] = []): Game {
  const game = newGame("Trivet Major");
  anchorHome(game);
  game.xp = xpFor(level);
  game.perks = perks;
  return game;
}
/** Everything a level can bring, all at once, and far too much to look after. */
export function overstretched(): Game {
  const game = atLevel(TOP_LEVEL);
  for (const { id } of emptyIslands(game).slice(0, 31))
    Object.assign(hold(game, id), { garrison: 6, stability: 90 });
  return game;
}

function captainsAbout(): Game {
  const game = neighbours(5);
  anchorHome(game);
  const [a, b] = game.holdings;
  if (!a || !b) throw new Error("neighbours holds nothing");
  const run = { kind: "escort" } as const;
  commission(game, a.island, { name: "Ada Quill", called: "Late Ledger", order: run });
  commission(game, b.island, { name: "Bo Marl", called: "Civil Apology", loyalty: 31, owed: 9 });
  return game;
}
function machineFight(): Game {
  const game = hubGame(2, { cleared: true });
  obey(game, { type: "go-down" });
  return game;
}

/** Home with a queue that has something of everything on it, and ships laid up. */
function queued(): Game {
  const game = richHome();
  game.jobs = [
    { recipe: "planks", ticks: ticksIn(0.3) },
    { recipe: "muskets", ticks: ticksIn(RECIPES.muskets.days) },
    { hull: "cutter", called: "Plain Kettle", ticks: ticksIn(HULLS.cutter.days) },
    { recipe: "canvas", ticks: ticksIn(RECIPES.canvas.days) },
  ];
  layUp(game, "sloop", {}, { called: "Late Ledger" });
  layUp(game, "cutter", {}, { called: "Prudent Offer" });
  return game;
}

/** A plank's worth of work from the second level, so its card comes up by itself. */
function levelling(): Game {
  const game = newGame("Trivet Major");
  anchorHome(game);
  game.xp = xpFor(2) - 1;
  game.jobs = [{ recipe: "planks", ticks: 20 }];
  return game;
}

export async function goTo(
  page: Page,
  { game, waitFor, keys = [], tab, kind, press, taught, settle = 0 }: Screen,
): Promise<void> {
  await open(page, game(), waitFor, taught);
  // What comes up by itself takes no answer at first.
  await page.waitForTimeout(450);
  for (const key of keys) await page.keyboard.press(key);
  if (tab !== undefined) await page.getByRole("tab").nth(tab).click();
  if (kind !== undefined) {
    const kinds = page.getByRole("tablist", { name: QUEUE_WORDS.recipes });
    await kinds.getByRole("tab", { name: kind, exact: true }).click();
  }
  if (press) await page.getByRole("button", { name: press, exact: true }).click();
  await page.waitForTimeout(settle);
  await expect(page.getByTestId("status").or(page.getByTestId("turn")).first()).toBeAttached();
}
