import { type Good, RECIPES, type Recipe } from "../content/goods";
import { BONUSES, GUARD, RAIDS, STABILITY, STAGES, type Stage, SUPPLY } from "../content/holdings";
import { SITE_KINDS } from "../content/sites";
import { LANDING } from "../content/tuning";
import type { Vec } from "./geometry";
import { bonusOf, controlled, controls, landOf, regionOf } from "./regions";
import { type Game, type GameEvent, type Holding, ticksIn } from "./state";
import { atCoast, type Island } from "./world";

/** Something moving an island's stability, in points a day. The screens turn each into words. */
export interface Force {
  what:
    | "fed"
    | "hungry"
    | "visited"
    | "forgotten"
    | "guarded"
    | "bare"
    | "region"
    | "calm"
    | "resentful";
  by: number;
}

const DAY = ticksIn(1);
/** Ticks at a time when looking ahead. Coarser than the game, and close enough to it. */
const STRIDE = ticksIn(1 / 24);

const daysSince = (game: Pick<Game, "tick">, tick: number) => (game.tick - tick) / DAY;

/** A meal is due and there is nothing to make it from. */
export function isHungry(holding: Pick<Holding, "stores" | "meal">): boolean {
  return holding.stores.provisions < 1 && holding.meal >= 1;
}

/** What being fed or hungry does, in points a day. The next three are the same for what they name. */
const feeding = (holding: Holding) => (isHungry(holding) ? STABILITY.hungry : STABILITY.fed);

function visiting(game: Game, { visited, buildings }: Holding): number {
  const late = Math.ceil(daysSince(game, visited) - STABILITY.lately);
  if (late <= 0 || buildings.includes("hall")) return STABILITY.visited;
  return Math.max(STABILITY.forgotten, STABILITY.each * late);
}

/** Hands and walls, against what an island this far out wants before it feels safe. */
function guarding(game: Game, { garrison, buildings }: Holding, region: number): number {
  const ring = game.world.regions[region]?.ring;
  if (!ring || ring === "hub") throw new Error(`region ${region} is no place to hold an island`);
  const worth = garrison * (buildings.includes("fort") ? RAIDS.fort : 1);
  return worth >= GUARD[ring] ? STABILITY.guarded : STABILITY.bare;
}

const resenting = (game: Game, { how, since }: Holding) =>
  how === "force" && daysSince(game, since) < STABILITY.resents ? STABILITY.resentful : 0;

const calming = (region: number, ours: boolean) =>
  ours && bonusOf(region) === "calm" ? BONUSES.calm.stability : 0;

/**
 * All the forces together, given whether the player controls the region, which is slow to ask for
 * every island. The game wants this for each of them twice a second, so it makes no list.
 */
function driftOf(game: Game, holding: Holding, region: number, ours: boolean): number {
  const near = ours ? STABILITY.region + calming(region, ours) : 0;
  const own = feeding(holding) + visiting(game, holding) + guarding(game, holding, region);
  return own + near + resenting(game, holding);
}

/** Everything moving this island's stability now. Their sum is the change in a day. */
export function forcesOn(game: Game, holding: Holding): Force[] {
  const region = regionOf(game, holding.island);
  const ours = controls(game, region);
  const fed = feeding(holding);
  const seen = visiting(game, holding);
  const safe = guarding(game, holding, region);
  const forces: Force[] = [
    { what: fed < 0 ? "hungry" : "fed", by: fed },
    { what: seen < 0 ? "forgotten" : "visited", by: seen },
    { what: safe < 0 ? "bare" : "guarded", by: safe },
    { what: "region", by: ours ? STABILITY.region : 0 },
    { what: "calm", by: calming(region, ours) },
    { what: "resentful", by: resenting(game, holding) },
  ];
  return forces.filter((f) => f.by !== 0);
}

/** The worst of what is wrong there, or null if nothing is. */
export function troubleOn(game: Game, holding: Holding): Force | null {
  const wrong = forcesOn(game, holding).filter((f) => f.by < 0);
  return wrong.toSorted((a, b) => a.by - b.by)[0] ?? null;
}

function appetite({ garrison }: Holding, region: number, ours: boolean): number {
  const share = ours && bonusOf(region) === "larder" ? BONUSES.larder.appetite : 1;
  return (SUPPLY.island + SUPPLY.hand * garrison) * share;
}

/** Provisions it eats in a day, and days until it goes hungry at this rate. */
export function appetiteOf(game: Game, holding: Holding): { perDay: number; lasts: number } {
  const region = regionOf(game, holding.island);
  const perDay = appetite(holding, region, controls(game, region));
  const meals = holding.stores.provisions + 1 - holding.meal;
  return { perDay, lasts: Math.max(0, meals / perDay) };
}

/** The most of any one good kept there. */
const roomAt = ({ buildings }: Holding) =>
  buildings.includes("storehouse") ? SUPPLY.storehouse : SUPPLY.room;

/** What the sites on an island give, in the order of its sites. */
export function madeOn({ world }: Pick<Game, "world">, island: number): Good[] {
  return world.sites.filter((s) => s.island === island).map((s) => SITE_KINDS[s.kind].good);
}

/** Days until it is lost if nothing changes and nobody goes there, or null if that is far off. */
export function daysLeft(game: Game, holding: Holding): number | null {
  const { stores, buildings, island } = holding;
  const copy = { ...holding, stores: { ...stores }, buildings: [...buildings] };
  const holdings = game.holdings.map((h) => (h.island === island ? copy : h));
  const later: Game = { ...game, holdings };
  const region = regionOf(game, island);
  let ours = controls(later, region);
  while (daysSince(later, game.tick) < STABILITY.foresees) {
    later.tick += STRIDE;
    const { stage } = copy;
    tend(later, copy, region, ours, STRIDE / DAY, []);
    if (hasRevolted(later, copy)) return daysSince(later, game.tick);
    if (copy.stage !== stage) ours = controls(later, region);
  }
  return null;
}

/** At its coast. Most islands are nowhere near, which one look along the x axis usually shows. */
const isBeside = (land: Island, at: Vec) =>
  Math.abs(land.x - at.x) <= land.reach + LANDING && atCoast(land, at);

/** Eating, making, building, paying and stability, for every island held, over a stretch of time. */
export function passHoldings(game: Game, days: number): GameEvent[] {
  const { ship, world } = game;
  const ours = controlled(game);
  payTithes(game, days, ours);
  const events: GameEvent[] = [];
  for (const holding of [...game.holdings]) {
    const land = landOf(game, holding.island);
    const { region } = land;
    if (ship.anchored && isBeside(land, ship)) holding.visited = game.tick;
    tend(game, holding, region, ours[region] === true, days, events);
    if (hasRevolted(game, holding)) events.push(...revolt(game, holding));
  }
  // Nothing that moves a border happens quietly.
  if (events.length === 0) return events;
  const now = controlled(game);
  for (const { id } of world.regions) {
    if (now[id] === ours[id]) continue;
    events.push({ type: now[id] ? "region-won" : "region-lost", region: id });
  }
  return events;
}

/** Whole coins that came due over the `days` that end now. Going by the clock leaves no change to keep. */
function coinDue(game: Game, days: number, perDay: number): number {
  const paid = (tick: number) => Math.floor((tick * perDay) / DAY);
  return paid(game.tick) - paid(game.tick - Math.round(days * DAY));
}

function payTithes(game: Game, days: number, ours: readonly boolean[]): void {
  const { ports, regions } = game.world;
  const each = coinDue(game, days, SUPPLY.tithe);
  if (each > 0)
    for (const { island } of game.holdings)
      if (ports.some((p) => p.island === island)) game.coin += each;
  const gift = coinDue(game, days, BONUSES.tithe.coin);
  if (gift > 0)
    for (const { id } of regions) if (ours[id] && bonusOf(id) === "tithe") game.coin += gift;
}

/** One island's stretch of time. It changes only the holding, so that looking ahead can use it too. */
function tend(
  game: Game,
  holding: Holding,
  region: number,
  ours: boolean,
  days: number,
  events: GameEvent[],
): void {
  eat(holding, appetite(holding, region, ours) * days, events);
  if (holding.stability >= STABILITY.falls.raids) make(game, holding, days);
  finish(game, holding, events);
  const change = driftOf(game, holding, region, ours) * days;
  holding.stability = Math.max(0, Math.min(STABILITY.max, holding.stability + change));
  restage(game, holding, events);
}

function eat(holding: Holding, amount: number, events: GameEvent[]): void {
  const before = isHungry(holding);
  holding.meal += amount;
  while (holding.meal >= 1 && holding.stores.provisions > 0) {
    holding.meal -= 1;
    holding.stores.provisions -= 1;
  }
  holding.meal = Math.min(holding.meal, 1);
  if (!before && isHungry(holding)) events.push({ type: "holding-hungry", island: holding.island });
}

/** Whatever the island gives that there is least of. With no room for any, the work goes to waste. */
function make(game: Game, holding: Holding, days: number): void {
  holding.making += SUPPLY.makes * days;
  if (holding.making < 1) return;
  holding.making -= 1;
  const { stores } = holding;
  const [least] = madeOn(game, holding.island).toSorted((a, b) => stores[a] - stores[b]);
  if (least && stores[least] < roomAt(holding)) stores[least] += 1;
}

/** Buildings and workshop goods that are ready. Gear waits for a ship to fit it to. */
function finish(game: Game, holding: Holding, events: GameEvent[]): void {
  const { building, job, island } = holding;
  if (building && game.tick >= building.ready) {
    holding.buildings.push(building.id);
    holding.building = null;
    events.push({ type: "built", island, building: building.id });
  }
  if (!job || game.tick < job.ready) return;
  const { makes }: Recipe = RECIPES[job.recipe];
  if ("gear" in makes) return;
  holding.stores[makes.good] += makes.amount;
  holding.job = null;
  events.push({ type: "made-at", island, recipe: job.recipe });
}

/** Whether the last warning has had time to be acted on. */
const isWarned = (game: Game, holding: Holding) =>
  game.tick - holding.warned >= ticksIn(STABILITY.notice);

/** Move at most one stage, so that none is passed over in silence. */
function restage(game: Game, holding: Holding, events: GameEvent[]): void {
  const { stability, stage, island } = holding;
  const { falls, relief } = STABILITY;
  const at = STAGES.indexOf(stage);
  const next = STAGES[at + 1];
  const worse = next !== undefined && next !== "calm" && stability < falls[next];
  const better = stage !== "calm" && stability >= falls[stage] + relief;
  if (worse ? !isWarned(game, holding) : !better) return;
  if (worse) holding.warned = game.tick;
  holding.stage = STAGES[worse ? at + 1 : at - 1] as Stage;
  events.push({ type: "stage", island, stage: holding.stage, worse });
}

function hasRevolted(game: Game, holding: Holding): boolean {
  return holding.stability <= 0 && holding.stage === "unrest" && isWarned(game, holding);
}

function revolt(game: Game, { island }: Holding): GameEvent[] {
  game.holdings = game.holdings.filter((h) => h.island !== island);
  const port = game.world.ports.find((p) => p.island === island);
  if (port) port.goodwill *= STABILITY.remembers;
  return [{ type: "holding-lost", island, why: "revolt" }];
}
