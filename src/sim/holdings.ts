import { CONTACTS } from "../content/contacts";
import type { Good, Goods } from "../content/goods";
import { BUILDINGS, type BuildingId, CLAIM, STABILITY, SUPPLY } from "../content/holdings";
import { LEVELS, QUEUE } from "../content/levels";
import { TEST_GAME } from "../content/test-games";
import { noGoods } from "./cargo";
import { purchasePrice, recordClaim, storyOn } from "./claiming";
import { gain } from "./experience";
import { mostHands } from "./fittings";
import { holdingLost } from "./fleet";
import { disband } from "./fleets";
import { dist } from "./geometry";
import { levelOf } from "./harbour";
import { localIsland } from "./industry";
import { type Port, warm } from "./market";
import { barToOffice, buildAtHome } from "./offices";
import { spareHands } from "./people";
import { canAfford, owned, pay, toHand } from "./port";
import { powerOf } from "./powers";
import { savePart } from "./refits";
import { controls } from "./regions";
import { loyalEverywhere, written } from "./sea-memory";
import { dayOff } from "./seas/blue-effects";
import {
  type Domain,
  type Game,
  type GameEvent,
  type Holding,
  type Job,
  type Refusal,
  refuse,
  ticksIn,
} from "./state";
import { isArmed } from "./strength";
import { hasTemple } from "./temples";
import { atCoast, coastRadius, type Island, islandById } from "./world";

export function holdingOn(game: Pick<Game, "holdings">, island: number): Holding | null {
  return game.holdings.find((h) => h.island === island) ?? null;
}

/** Whichever power holds an island, and how well, if one does. */
export const domainOn = (game: Pick<Game, "domains">, island: number): Domain | null =>
  game.domains.find((d) => d.island === island) ?? null;

export const portOn = ({ world }: Game, island: number): Port | null =>
  world.ports.find((p) => p.island === island) ?? null;

/** Somewhere goods are kept: home, or an island you hold. `stores` is the real thing, not a copy. */
export interface Depot {
  island: number;
  stores: Goods;
  /** Null for home. */
  holding: Holding | null;
  /** Whether there is a workshop, for what a recipe makes. */
  workshop: boolean;
  /** Its queue, which is the real thing too, and how many items on it are worked on at once. */
  jobs: Job[];
  benches: number;
  /** Whether ships are mended and hands signed on here. */
  harbour: boolean;
  /** Whether the hulls too big for home can be built here. */
  yard: boolean;
  /** The most of any one good it keeps. */
  room: number;
}

function extraRoom(game: Game, island: number) {
  return (
    (game.industry.find((w) => w.island === island)?.warehouses ?? 0) *
    (SUPPLY.storehouse - SUPPLY.room)
  );
}

function networkRoom(game: Game) {
  let room = SUPPLY.storehouse + extraRoom(game, game.home) + (game.testing ? TEST_GAME.goods : 0);
  for (const h of game.holdings)
    if (h.link !== null)
      room +=
        extraRoom(game, h.island) +
        (h.buildings.includes("storehouse") ? SUPPLY.storehouse - SUPPLY.room : 0);
  return room;
}

/** The most of any one good kept on an island you hold. */
export const roomAt = (
  holding: Pick<Holding, "buildings" | "island" | "link">,
  game?: Game,
): number =>
  game && holding.link !== null
    ? networkRoom(game)
    : (holding.buildings.includes("storehouse") ? SUPPLY.storehouse : SUPPLY.room) +
      (game ? extraRoom(game, holding.island) : 0);

/** The depot on an island, wherever the ship is. Null if the island isn't yours. */
export function depotOn(game: Game, island: number): Depot | null {
  if (island === game.home) {
    const { stores, jobs } = game;
    const room = networkRoom(game);
    const { yard, benches } = levelOf(game);
    const works = { workshop: true, jobs, benches, harbour: true, yard };
    return { island, stores, holding: null, ...works, room };
  }
  const holding = holdingOn(game, island);
  if (!holding) return null;
  const { stores, jobs, buildings } = holding;
  return {
    island,
    stores: holding.link === null ? stores : game.stores,
    holding,
    workshop: buildings.includes("workshop"),
    jobs,
    benches: QUEUE.benches,
    harbour: buildings.includes("harbour") || portOn(game, island) !== null,
    yard: buildings.includes("yard"),
    room: roomAt(holding, game),
  };
}

/** The places the ship is anchored at, nearest first: a narrow channel can put two in reach. */
export function inReach<T extends { island: number }>(game: Game, places: readonly T[]): T[] {
  const { ship, world } = game;
  if (!ship.anchored) return [];
  const off = (place: T) => {
    const island = islandById(world, place.island);
    return (
      dist(island, ship) - coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x))
    );
  };
  return places
    .filter((p) => atCoast(islandById(world, p.island), ship))
    .sort((a, b) => off(a) - off(b));
}

/** The depot the ship is anchored at, if it is. */
export function depotHere(game: Game): Depot | null {
  const [here] = [...inReach(game, [{ island: game.home }]), ...inReach(game, game.holdings)];
  return here && !dayOff(game) ? depotOn(game, here.island) : null;
}

/** The harbour of the player's that the ship is at anchor in, if it is. */
export function harbourHere(game: Game): Depot | null {
  const depot = depotHere(game);
  return depot?.harbour ? depot : null;
}

/** The held island the ship is anchored at, if it is, even with home in reach as well. */
export const holdingHere = (game: Game): Holding | null => inReach(game, game.holdings)[0] ?? null;

/** Why the island here can't be claimed this way now, or null if it can. */
export type ClaimBar =
  | "not-here"
  | "held"
  | "goodwill"
  | "on-guard"
  | "no-coin"
  | "short"
  | "no-hands"
  | "unarmed"
  | "pact"
  | "home";

export interface Claim {
  island: number;
  how: Holding["how"];
  bar: ClaimBar | null;
}

const outpostGoods = Object.entries(CLAIM.outpost) as [Good, number][];
export function missingForOutpost(game: Game, island: number): Partial<Goods> {
  if (game.testing) return {};
  const count = localIsland(game, island) ? owned : toHand;
  return Object.fromEntries(
    outpostGoods
      .map(([good, n]) => [good, n - count(game, good)] as const)
      .filter(([, n]) => n > 0),
  );
}
function supplyOutpost(game: Game, island: number) {
  if (!localIsland(game, island)) return pay(game, CLAIM.outpost);
  if (game.testing) return;
  for (const [good, n] of outpostGoods) {
    const aboard = Math.min(n, game.ship.hold[good]);
    game.ship.hold[good] -= aboard;
    game.stores[good] -= n - aboard;
  }
}

export function barToTaking(game: Game, island: number) {
  const theirs = domainOn(game, island);
  if (theirs && powerOf(game, theirs.by).terms.kind === "pact") return "pact" as const;
  if (game.wary.some((w) => w.island === island && game.tick < w.until)) return "on-guard" as const;
  return null;
}

/** What stands in the way of claiming an island that could be claimed like this. */
export function barTo(
  game: Game,
  island: number,
  how: Holding["how"],
): (ClaimBar & Refusal) | null {
  const { ship } = game;
  const bar = barToTaking(game, island);
  if (bar) return bar;
  if (how === "force") return isArmed(ship) ? null : "unarmed";
  if (how === "outpost") {
    if (Object.keys(missingForOutpost(game, island)).length) return "short";
    return spareHands(game) >= CLAIM.hands ? null : "no-hands";
  }
  if (premium(game, island))
    return !game.testing && game.coin < purchasePrice(game, island) ? "no-coin" : null;
  const goodwill = portOn(game, island)?.goodwill ?? 0;
  if (goodwill < CLAIM.goodwill) return "goodwill";
  return game.coin < askingPrice(goodwill) ? "no-coin" : null;
}

export const canBeHeld = ({ home, world }: Game, { id, region }: Island) =>
  id !== home && world.regions[region]?.ring !== "hub";

export function premium(game: Game, island: number) {
  return (
    storyOn(game.world, island) &&
    !written(game.world, islandById(game.world, island).region)?.localTerms
  );
}

/** The ruler hands over the island only at the end of the conflict. After loss it can be reclaimed. */
export function waysOnto(game: Game, island: number): readonly Holding["how"][] {
  if (!game.claims.burned.length && hasTemple(game.world, island)) return [];
  const story = storyOn(game.world, island);
  if (story) {
    if (
      !("steps" in story) &&
      !game.claims.conflicts.some((c) => c.island === island && c.result !== null)
    )
      return story.force && game.claims.conflicts.some((c) => c.island === island) ? ["force"] : [];
    if (!premium(game, island) && !portOn(game, island)) return ["outpost", "force"];
    return ["agreement", "force"];
  }
  if (domainOn(game, island)) return ["force"];
  if (portOn(game, island)) return ["agreement", "force"];
  return emptyShore(game, island) ? ["outpost", "force"] : ["outpost"];
}

/** Ports and garrisons have defenders. Some older contacts have no written problem. */
export function emptyShore(game: Game, island: number): boolean {
  const { name } = islandById(game.world, island);
  return (
    !portOn(game, island) &&
    !domainOn(game, island) &&
    !storyOn(game.world, island) &&
    !CONTACTS.some((c) => c.island === name)
  );
}

/** Peaceful seas and bare shores have nobody to send into battle. */
export function showOfArms(game: Game, island: number): boolean {
  const { region } = islandById(game.world, island);
  return !!written(game.world, region)?.peaceful || emptyShore(game, island);
}

/** The ways the island the ship is anchored at could be claimed, and what stands in the way of each. */
export function claimsHere(game: Game): Claim[] {
  const free = game.world.islands
    .filter((i) => canBeHeld(game, i) && !holdingOn(game, i.id))
    .map((i) => ({ island: i.id }));
  return inReach(game, free).flatMap(({ island }) => {
    return waysOnto(game, island).map((how) => ({ island, how, bar: barTo(game, island, how) }));
  });
}

/** Coin a port wants for coming over to you, at its present goodwill. */
export function askingPrice(goodwill: number): number {
  const past = Math.max(0, goodwill - CLAIM.goodwill) / (CLAIM.most - CLAIM.goodwill);
  return Math.ceil(CLAIM.coin * (1 - (1 - CLAIM.least) * past));
}

export function claim(game: Game, how: "agreement" | "outpost"): GameEvent[] {
  const here = claimsHere(game).find((c) => c.how === how);
  if (!here) return refuse("not-now");
  const { island } = here;
  const bar = barTo(game, island, how);
  if (bar) return refuse(bar);
  if (how === "agreement") {
    if (premium(game, island)) {
      if (!game.testing) game.coin -= purchasePrice(game, island);
    } else game.coin -= askingPrice(portOn(game, island)?.goodwill ?? 0);
  } else {
    supplyOutpost(game, island);
    game.ship.hands -= CLAIM.hands;
  }
  return takeIsland(game, island, how);
}

/** Add an island to what you hold. Used by every way of claiming one. */
export function takeIsland(game: Game, island: number, how: Holding["how"]): GameEvent[] {
  const land = islandById(game.world, island);
  if (!canBeHeld(game, land) || holdingOn(game, island))
    throw new Error(`island ${island} can't be taken`);
  const { region } = land;
  const had = controls(game, region);
  const stability = Math.max(
    STABILITY.start[how],
    loyalEverywhere(game) ? STABILITY.start.outpost : 0,
  );
  const holding: Holding = {
    link: null,
    linkedAt: null,
    island,
    how,
    since: game.tick,
    stores: noGoods(),
    jobs: [],
    stability,
    stage: stageAt(stability),
    warned: game.tick,
    garrison: how === "outpost" ? CLAIM.hands : 0,
    buildings: [],
    building: null,
    visited: game.tick,
    meal: 0,
    making: 0,
    saidHungry: false,
    quiet: 0,
    raid: null,
    rested: game.tick,
  };
  game.holdings.push(holding);
  game.claimedSkiffs ??= [];
  if (!game.claimedSkiffs.includes(island)) game.claimedSkiffs = [...game.claimedSkiffs, island];
  const invitation = recordClaim(game, land, how);
  game.domains = game.domains.filter((d) => d.island !== island);
  // Whoever was on the way to attack its last owner had plans for them, not for you.
  disband(game, (f) => f.to === island && f.why === "attack");
  const port = portOn(game, island);
  if (port) handOver(game, port);
  const events: GameEvent[] = [{ type: "claimed", island, how }];
  if (invitation) events.push({ type: "claim-log", text: invitation });
  let earned: number = LEVELS.earns.claimed;
  if (!had && controls(game, region)) {
    events.push({ type: "region-won", region });
    earned += LEVELS.earns.region;
  }
  return [...events, ...gain(game, earned)];
}

/** The stage an island begins in, at this much stability. */
function stageAt(stability: number): Holding["stage"] {
  const { grumbling, raids, unrest } = STABILITY.falls;
  if (stability < unrest) return "unrest";
  if (stability < raids) return "raids";
  return stability < grumbling ? "grumbling" : "calm";
}

/** A port that comes over to you puts a little of what it usually keeps in your stores. */
function handOver(game: Game, { island, stock, usual }: Port): void {
  const depot = depotOn(game, island) as Depot;
  for (const good of Object.keys(usual) as Good[]) {
    const gift = Math.min(stock[good], Math.floor(usual[good] * CLAIM.gift));
    stock[good] -= shelve(depot, good, gift);
  }
}

/** Every port in a region thinks less of somebody who attacks an island there, whoever wins. */
export function resent(game: Game, region: number): void {
  for (const port of game.world.ports)
    if (islandById(game.world, port.island).region === region) warm(port, CLAIM.force);
}

/** Move hands between the ship and the garrison: positive puts them ashore. */
export function station(game: Game, hands: number): GameEvent[] {
  const holding = holdingHere(game);
  if (!holding) return refuse("not-yours");
  const { ship } = game;
  const aboard = ship.hands - hands;
  const ashore = holding.garrison + hands;
  if (hands > spareHands(game) || aboard > mostHands(ship) || ashore < 0) return refuse("no-hands");
  ship.hands = aboard;
  holding.garrison = ashore;
  return [];
}

/** Island improvements may be ordered from any other depot sharing the same stock. */
export function reachableDepot(game: Game, island?: number) {
  const here = depotHere(game);
  if (!here || island === undefined) return here;
  const there = depotOn(game, island);
  return there?.stores === here.stores ? there : null;
}

export function build(game: Game, building: BuildingId, island?: number): GameEvent[] {
  const depot = reachableDepot(game, island);
  if (building === "office" && depot?.island === game.home) return buildAtHome(game);
  const holding = island === undefined ? holdingHere(game) : depot?.holding;
  if (!holding) return refuse("not-yours");
  // A port comes with a harbour.
  const has =
    holding.buildings.includes(building) ||
    (building === "harbour" && portOn(game, holding.island) !== null);
  if (has) return refuse("built");
  // Nothing could be launched from it, nor kept there.
  if (building === "yard" && !depotOn(game, holding.island)?.harbour) return refuse("no-harbour");
  const bar = building === "office" ? barToOffice(game, holding.island) : null;
  if (bar) return refuse(bar);
  if (holding.building) return refuse("busy");
  const { needs, days } = BUILDINGS[building];
  if (!canAfford(game, needs)) return refuse("short");
  pay(game, needs);
  holding.building = { id: building, ready: game.tick + ticksIn(days) };
  return [];
}

/** An island won't be claimed by the player, in any way, for this many days. */
export function bewary(game: Game, island: number, days: number): void {
  const others = game.wary.filter((w) => w.island !== island && game.tick < w.until);
  game.wary = [...others, { island, until: game.tick + ticksIn(days) }];
}

/** Let an island go. Whatever and whoever is there stays there, but for what nobody can make another of. */
export function abandon(game: Game, island: number): GameEvent[] {
  const holding = holdingOn(game, island);
  if (!holding) return refuse("not-yours");
  const { region } = islandById(game.world, island);
  const had = controls(game, region);
  game.holdings = game.holdings.filter((h) => h !== holding);
  // Or it could be let go and claimed back, for a gift and a fresh start, as often as you like.
  bewary(game, island, CLAIM.wary);
  const port = portOn(game, island);
  if (port) warm(port, CLAIM.abandoned);
  const engines = [
    ...game.laidUp.flatMap((l) => (l.island === island && l.how === "kept" ? [l.ship] : [])),
    ...holding.jobs.flatMap((job) => ("drive" in job ? [job] : [])),
  ];
  const events = [
    ...holdingLost(game, holding, null),
    ...engines.flatMap(({ drive }) => savePart(game, drive)),
  ];
  if (had && !controls(game, region)) events.push({ type: "region-lost", region });
  return events;
}

/** Put a good into a depot's stores, or with a minus, take it out. Returns how much moved. */
export function shelve(depot: Pick<Depot, "stores" | "room">, good: Good, amount: number): number {
  const { stores, room } = depot;
  const n =
    amount > 0
      ? Math.min(amount, Math.max(0, room - stores[good]))
      : Math.max(amount, 0 - stores[good]);
  stores[good] += n;
  return n;
}
