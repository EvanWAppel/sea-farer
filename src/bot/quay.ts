import {
  GOOD_IDS,
  GOODS,
  type Good,
  type Goods,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORTS } from "../content/ports";
import { CREW } from "../content/tuning";
import { capacity, roomFor, weightOf } from "../sim/cargo";
import { barToFit } from "../sim/fittings";
import { barToBuild } from "../sim/fleet";
import type { Command, Game } from "../sim/game";
import {
  askingPrice,
  claimsHere,
  type Depot,
  depotHere,
  depotOn,
  domainOn,
  holdingOn,
} from "../sim/holdings";
import { type Port, priceOf } from "../sim/market";
import {
  canAfford,
  hasSomeOf,
  hireBill,
  inPort,
  isFitted,
  openPortHere,
  owned,
  portHere,
  repairBill,
  toHand,
} from "../sim/port";
import { barToQueue } from "../sim/queue";
import { militiaOf } from "../sim/raids";
import type { Holding } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { isBusy, mayMake, RAW, toBurn } from "./bot";
import { isBigger, layDown, pantry, payroll, takeOn } from "./captains";
import { DARES } from "./claims";
import { isFairTarget } from "./envoys";
import {
  bestPrice,
  crewFood,
  crewKept,
  DAY,
  entries,
  FLAGSHIP,
  foodAfield,
  foodOwed,
  forSale,
  HUNGRY,
  handsFor,
  hungriest,
  type Landlord,
  larderFor,
  note,
  type Project,
  spareFood,
} from "./outlook";

/** What to keep at home for the next thing that needs making. The rest is for selling. */
const SHELF: Partial<Goods> = {
  timber: 12,
  fibre: 12,
  ore: 10,
  planks: 16,
  canvas: 10,
  metal: 8,
  salvage: 4,
};
/** Coin it won't spend on anything but food. */
const RESERVE = 25;
/** The most it pays for a provision, as a multiple of what one is worth: usually, and when somebody is hungry. */
const DEAR = { usual: 1.8, hungry: 4 };
/** Share of the best price elsewhere at which something is worth buying to sell, and never worth selling. */
const CHEAP = 0.6;
/** The most of one good it carries to market, as a share of what a port keeps: more only spoils the price. */
const LOT = 0.5;
/** Strength over the militia's before it asks for an island that way. */
const LIKES = 1.3;

/** How many captains it wants. A campaign budgets for one per open office. */
const captainsFor = ({ offices }: Game, { want: { captains = 0, campaign } }: Landlord): number =>
  campaign ? Math.min(captains, offices.open.length) : captains;

/**
 * The next thing to do at anchor here, one order at a time, because each changes what the next one
 * would cost. Null once there is nothing left to do.
 */
export function ashore(game: Game, me: Landlord): Command | null {
  const port = openPortHere(game);
  const depot = depotHere(game);
  if (port) note(game, me, port);
  return (
    (port && me.stocked !== port.island ? sellHere(game, me, port) : null) ??
    takeOn(game, captainsFor(game, me)) ??
    (inPort(game) ? mendHere(game) : null) ??
    (depot?.holding ? tendHere(game, me, depot.holding) : null) ??
    (depot && !depot.holding ? atHomeQuay(game, me, depot) : null) ??
    (inPort(game) ? hireHere(game, me) : null) ??
    (port && buyHere(game, me, port)) ??
    claimHere(game, me)
  );
}

function sellHere(game: Game, me: Landlord, port: Port): Command | null {
  const spare = forSale(game, me);
  const full = weightOf(game.ship.hold) > capacity(game) * 0.7;
  // With a full hold and somebody hungry, any price will do.
  const low = !full ? 0.75 : hungriest(game) < HUNGRY ? 0.1 : CHEAP;
  for (const good of GOOD_IDS) {
    if (spare[good] < 1) continue;
    const { sell } = priceOf(port, good);
    const elsewhere = Math.max(bestPrice(game, me, good, port.island), GOODS[good].value * 0.7);
    if (sell >= elsewhere * low && sell > 0)
      return { type: "sell", good, amount: Math.min(4, spare[good]) };
  }
  return null;
}

function mendHere(game: Game): Command | null {
  const { hull, rig } = game.ship;
  if (hull > 85 && rig > 85) return null;
  const bill = repairBill(game);
  const can = "coin" in bill ? bill.coin > 0 && game.coin >= 1 : hasSomeOf(game, bill);
  return can ? { type: "repair" } : null;
}

function hireHere(game: Game, { project }: Landlord): Command | null {
  const { ship, coin } = game;
  if (ship.hands >= HULLS[ship.kind].maxHands) return null;
  const wanted = game.holdings.reduce(
    (sum, h) => sum + Math.max(0, handsFor(game, h) - h.garrison),
    0,
  );
  // An island somebody has to be driven off takes everybody there are berths for.
  const isFight = project?.what === "claim" && project.how === "force";
  if (!isFight && ship.hands >= crewKept(game) + Math.max(2, wanted)) return null;
  const bill = hireBill(game);
  const can =
    "coin" in bill
      ? coin >= bill.coin + (ship.hands < crewKept(game) ? 0 : RESERVE)
      : toHand(game, "provisions") >= CREW.signOn + crewFood(game) / 2;
  return can ? { type: "hire" } : null;
}

/** Look after an island: bring food and hands, and take away what it made. */
function tendHere(game: Game, me: Landlord, holding: Holding): Command | null {
  const { ship } = game;
  const stores = holding.link === null ? holding.stores : game.stores;
  const want = holding.link === null ? larderFor(game, holding) : pantry(game);
  const give = Math.min(want - stores.provisions, spareFood(game));
  if (give >= 1) return { type: "store", good: "provisions", amount: give };

  const short = handsFor(game, holding) - holding.garrison;
  // Whoever has just been beaten won't stay so by themselves, and the crew can be made up in a harbour.
  const kept = isNew(game, holding) ? HULLS[ship.kind].minHands + 1 : crewKept(game);
  const spare = short > 0 ? ship.hands - kept : HULLS[ship.kind].maxHands - ship.hands;
  const hands = Math.sign(short) * Math.min(Math.abs(short), Math.max(0, spare));
  if (hands !== 0) return { type: "station", hands };

  const { project } = me;
  if (project?.what === "build" && project.island === holding.island) {
    if (holding.building || holding.buildings.includes(project.building)) me.project = null;
    else if (canAfford(game, project.needs)) {
      me.project = null;
      return { type: "build", building: project.building };
    }
  }

  if (holding.link !== null) return null;
  const extra = stores.provisions - want - 3;
  if (extra >= 1 && roomFor(game, "provisions") >= 1)
    return { type: "load", good: "provisions", amount: extra };
  const needs = project?.what === "build" && project.island === holding.island ? project.needs : {};
  for (const [good, n] of entries(needs)) {
    const amount = Math.min(ship.hold[good], n - stores[good]);
    if (amount >= 1) return { type: "store", good, amount };
  }
  const goods = GOOD_IDS.filter((g) => g !== "provisions" && stores[g] > 0 && !(g in needs));
  const [best] = goods.sort((a, b) => worth(b) - worth(a));
  // Leave room for food: it is what the next island wants.
  const room = Math.min(best ? roomFor(game, best) : 0, best ? spaceUnder(game, 0.85, best) : 0);
  if (best && room >= 1) return { type: "load", good: best, amount: room };
  return null;
}

/** Days after taking an island by force in which it leaves whoever it can spare there. */
const NEW = 1;
const isNew = (game: Game, { how, since }: Holding): boolean =>
  how === "force" && game.tick - since < NEW * DAY;

const worth = (good: Good) => GOODS[good].value / GOODS[good].weight;

/** How many of a good fit before the hold passes this share of full. */
const spaceUnder = (game: Game, share: number, good: Good) =>
  Math.floor((capacity(game) * share - weightOf(game.ship.hold)) / GOODS[good].weight);

/** At home: keep what the workshop can use, make things, and take what is wanted elsewhere. */
function atHomeQuay(game: Game, me: Landlord, depot: Depot): Command | null {
  const { stores } = depot;
  const { hold } = game.ship;
  const needs = owing(game, me.project);
  const change = changeShip(game) ?? sellOld(game, me) ?? startAtHome(game, me);
  if (change) return change;
  // Everything there is goes into the ship it wants for itself first.
  const hull = me.project?.what === "ship" ? null : layDown(game, captainsFor(game, me));
  if (hull) return hull;
  if (!isBusy(game)) {
    const recipe = nextRecipe(game, me);
    // A full queue would refuse it. Whatever it was for is still wanted when there is room.
    if (recipe && barToQueue(game, depot, { recipe }) === null) {
      if (me.project?.what === "fit" && recipe === me.project.gear) me.project = null;
      return { type: "craft", recipe };
    }
  }
  const aboard = (good: Good): number => {
    const all = owned(game, good);
    if (good === "provisions") {
      const wanted = crewFood(game) + foodAfield(game);
      return Math.min(all, wanted, Math.max(crewFood(game), all - pantry(game)));
    }
    const wanted = isForHome(game, me.project) ? 0 : Math.min(all, needs[good] ?? 0);
    const extra = Math.max(0, all - wanted - (SHELF[good] ?? 0));
    return Math.max(wanted + extra, Math.min(all, toBurn(game, good)));
  };
  for (const good of GOOD_IDS)
    if (hold[good] > aboard(good))
      return { type: "store", good, amount: hold[good] - aboard(good) };
  const byUse = [...GOOD_IDS].sort((a, b) => Number(b in needs) - Number(a in needs));
  for (const good of byUse) {
    const n = Math.min(aboard(good) - hold[good], stores[good], roomFor(game, good));
    if (n >= 1) return { type: "load", good, amount: n };
  }
  return null;
}

/** What has still to be brought to the island a building is for. For anything else, all of it. */
function owing(game: Game, project: Project | null): Partial<Goods> {
  const there = project?.what === "build" ? depotOn(game, project.island)?.stores : undefined;
  const needs = entries(project?.needs ?? {}).map(([g, n]) => [g, n - (there?.[g] ?? 0)] as const);
  return Object.fromEntries(needs.filter(([, n]) => n > 0));
}

/** Whether a project is finished at home, out of what is stored there. */
export const isForHome = (game: Game, project: Project | null): boolean =>
  project !== null &&
  (project.what === "fit" || project.what === "ship" || project.island === game.home);

/** Build whatever it was that home was wanted for, once there is enough for it. */
function startAtHome(game: Game, me: Landlord): Command | null {
  const { project } = me;
  if (!project || !isForHome(game, project) || !canAfford(game, project.needs)) return null;
  if (project.what === "ship" && barToBuild(game, project.hull)) return null;
  if (project.what !== "ship" && project.what !== "build") return null;
  me.project = null;
  if (project.what === "ship") return { type: "build-ship", hull: project.hull };
  return { type: "build", building: project.building };
}

/** Move to a bigger ship, if one is ready here, taking along whatever was fitted to the old one. */
function changeShip(game: Game): Command | null {
  const { ship, laidUp, home, locker } = game;
  const which = laidUp.findIndex(
    (l) => l.island === home && l.how === "kept" && isBigger(l.ship, ship),
  );
  const next = laidUp[which];
  if (!next) {
    const gear = locker.find((id) => barToFit(ship, id) === null);
    return gear ? { type: "fit", gear } : null;
  }
  // The rest can be signed on once it is aboard.
  if (ship.hands + next.ship.hands < HULLS[next.ship.kind].minHands - 1) return null;
  const [gear] = ship.gear;
  const cargo = GOOD_IDS.find((g) => g !== "provisions" && ship.hold[g] > 0);
  if (gear && cargo) return { type: "store", good: cargo, amount: ship.hold[cargo] };
  // Nothing comes off a ship that couldn't carry its food without it.
  const over = Math.ceil(ship.hold.provisions - HULLS[ship.kind].hold);
  if (gear && over > 0) return { type: "store", good: "provisions", amount: over };
  return gear ? { type: "unfit", gear } : { type: "take-ship", which };
}

/**
 * Sell what it has outgrown. There are only so many berths at home, and every ship lost at sea leaves
 * one more skiff in them, until there is nowhere left to build anything better.
 */
function sellOld(game: Game, me: Landlord): Command | null {
  if (!me.want.campaign && !me.want.trades) return null;
  const { laidUp, home, ship, captains } = game;
  const isOld = (l: (typeof laidUp)[number]) =>
    l.island === home &&
    l.how === "kept" &&
    l.ship.kind !== FLAGSHIP &&
    !isBigger(l.ship, ship) &&
    l.ship.hands === 0 &&
    weightOf(l.ship.hold) === 0;
  // One of them does for the next captain.
  const wanted = Math.max(0, captainsFor(game, me) - captains.length);
  if (laidUp.filter(isOld).length <= wanted) return null;
  return { type: "sell-ship", which: laidUp.findIndex(isOld) };
}

/** What the workshop at home could be getting on with. */
export function nextRecipe(game: Game, me: Landlord): RecipeId | null {
  const can = (id: RecipeId) =>
    mayMake(game, id) && entries(RECIPES[id].needs).every(([g, n]) => owned(game, g) >= n);
  const { project } = me;
  if (project?.what === "fit" && !isFitted(game, project.gear) && can(project.gear))
    return project.gear;
  for (const [good, n] of entries(project?.needs ?? {})) {
    const from = RAW[good];
    if (from && owned(game, good) < n && can(from)) return from;
  }
  for (const [good, from] of Object.entries(RAW) as [Good, RecipeId][]) {
    const { makes }: Recipe = RECIPES[from];
    const each = "good" in makes ? makes.amount : 0;
    if (owned(game, good) + each <= (SHELF[good] ?? 0) && can(from)) return from;
  }
  return null;
}

function buyHere(game: Game, me: Landlord, port: Port): Command | null {
  const { ship } = game;
  const coin = game.coin - payroll(game);
  const order = (good: Good, most: number, price: number, keep: number): Command | null => {
    const { buy } = priceOf(port, good);
    const n = Math.min(4, Math.floor(most), roomFor(game, good), port.stock[good]);
    return n >= 1 && buy <= price && coin - keep >= buy ? { type: "buy", good, amount: n } : null;
  };
  const food = crewFood(game) + foodOwed(game) - ship.hold.provisions;
  // Coin that isn't spent on food makes more of itself, so some is kept unless somebody is hungry.
  const urgent = ship.hold.provisions < crewFood(game) / 2 || hungriest(game) < HUNGRY;
  const dear = GOODS.provisions.value * (urgent ? DEAR.hungry : DEAR.usual);
  const fed = order("provisions", food, dear, urgent ? 0 : RESERVE * 1.5);
  if (fed) return fed;
  for (const [good, n] of entries(owing(game, me.project))) {
    const have = isForHome(game, me.project) ? owned(game, good) : ship.hold[good];
    const bought = order(good, n - have, GOODS[good].value * 2, RESERVE * 1.5);
    if (bought) return bought;
  }
  // Anything cheap here and dear elsewhere pays for the trip.
  if (urgent) return null;
  for (const good of GOOD_IDS) {
    if (good === "provisions") continue;
    const price = bestPrice(game, me, good, port.island) * CHEAP;
    const lot = PORTS.keeps[good] * (me.want.campaign ? 1 : LOT);
    const most = Math.min(spaceUnder(game, 0.8, good), lot - ship.hold[good]);
    const some = order(good, most, price, RESERVE);
    if (!some) continue;
    me.stocked = port.island;
    return some;
  }
  return null;
}

/** Take the island here, if it is the one that was wanted and nothing stands in the way. */
function claimHere(game: Game, me: Landlord): Command | null {
  const { project } = me;
  if (project?.what !== "claim") return null;
  const { how, island } = project;
  const here = claimsHere(game).find((c) => c.how === how);
  if (holdingOn(game, island)) me.project = null;
  if (here?.island !== island) return null;
  if (here.bar || !isFairTarget(game, me, island)) {
    // It was worth coming to look, and it won't do.
    me.project = null;
    return null;
  }
  if (how === "force") {
    me.project = null;
    const likes = domainOn(game, island) ? DARES : LIKES;
    return strengthOf(game.ship) < militiaOf(game, island) * likes ? null : { type: "assault" };
  }
  if (how === "agreement" && game.coin < askingPrice(portHere(game)?.goodwill ?? 0) + RESERVE)
    return null;
  me.project = null;
  return { type: "claim", how };
}
