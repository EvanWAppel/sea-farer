import {
  GOOD_IDS,
  GOODS,
  type Good,
  type Goods,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import { BUILDINGS, CLAIM, OFFICE, REGION, STABILITY } from "../content/holdings";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { REALM } from "../content/powers";
import { SITE_KINDS } from "../content/sites";
import { CREW, DAY_SECONDS, HULL, WORK } from "../content/tuning";
import { capacity, roomFor, weightOf } from "../sim/cargo";
import { levelOf } from "../sim/experience";
import type { Command, Game, GameEvent } from "../sim/game";
import { dist, type Vec } from "../sim/geometry";
import { barTo, depotHere, depotOn, domainOn, holdingOn, inReach } from "../sim/holdings";
import { hubIsland } from "../sim/hub";
import { barToOffice, isTended, officeBill } from "../sim/offices";
import { sailToward } from "../sim/pilot";
import { isFitted, owned } from "../sim/port";
import { hullsOrdered } from "../sim/queue";
import { defenceOf, holdOdds, militiaOf } from "../sim/raids";
import { heldIn, regionOf } from "../sim/regions";
import { moodOf, type Site, siteById, siteInReach } from "../sim/sites";
import { appetiteOf } from "../sim/stability";
import { boatById, type Holding } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { coastRadius, type Region, regionAt } from "../sim/world";
import {
  anchorage,
  isBusy,
  isLow,
  isReady,
  nearest,
  newBot,
  offCoast,
  safe,
  think,
  toBurn,
  toGather,
  walkOn,
} from "./bot";
import { command, isBigger, pantry, payroll } from "./captains";
import { DARES, fromHome, nextClaim, openRegions, prizesOf } from "./claims";
import { isFairTarget, isThreatened, parley } from "./envoys";
import { deal, flee, newHunter, pounce } from "./hunt";
import { isFitFor, isWaitedFor, settle } from "./middle";
import {
  type Ambition,
  bestPrice,
  bestRoute,
  canPay,
  comfort,
  crewFood,
  crewKept,
  DAY,
  daysBetween,
  dueIn,
  type Errand,
  entries,
  FLAGSHIP,
  foodOwed,
  forSale,
  guessPrice,
  guessStock,
  guessTakings,
  HUNGRY,
  harbours,
  hungriest,
  type Landlord,
  landAt,
  larderFor,
  lastFood,
  type Project,
  spareFood,
  spoilsIn,
  type Why,
} from "./outlook";
import { pickPerk } from "./perks";
import { ashore, isForHome, nextRecipe } from "./quay";
import { heed } from "./rim";
import { shelter } from "./shelter";
import { report, wage } from "./war";

export const newLandlord = (want: Ambition): Landlord => ({
  want,
  armer: newBot(["muskets"]),
  hunter: newHunter(),
  errand: null,
  out: null,
  stocked: null,
  project: null,
  notes: {},
  searched: [],
  sacked: [],
  done: {},
  comfort: { tick: 0, days: 0 },
  war: null,
  peace: Number.NEGATIVE_INFINITY,
  mused: Number.NEGATIVE_INFINITY,
});

/** How much stronger than a raid it wants to be before it turns up for one, with a skiff to lose and with more, */
const LIKES = { skiff: 1.15, campaign: 1.5 };
/** and than anybody else it could leave alone, in a campaign. Hands cost more than most cargoes. */
const CHOOSY = 1.8;
/** and how likely the island must be to manage by itself before it stays away. */
const MANAGES = 0.85;
/** Days in hand it likes to arrive with. */
const MARGIN = 0.4;
/** Days before an errand is worth running again. */
const AGAIN = 0.35;
/** Fewest days left on every island before it takes on another. */
const COMFORTABLE = 10;
/** How low the shared pantry can run, and a load worth landing. */
const LOW = 0.35;
const WORTH_LANDING = 8;
/** Coin worth going shopping with. */
const WORTH_SHOPPING = 30;
/** Coin a day from what its islands have made, at which it is worth calling for: when broke, and ever. */
const WORTH_PICKING = 50;
const RICH = 150;
/** Days on the way somewhere, against the wind as like as not, after which it thinks of somewhere else. */
const PATIENCE = 2;
/** Coin worth going to market for. */
const WORTH_SELLING = 70;

/** Strength over a pirate's at which it would sooner fight than pay, and a toll worth risking a skiff for. */
const SAFE = 1.3;
const DEAR = 60;

/** Take in the news: an island that has lost a raid wants walls. */
export function hear(game: Game, me: Landlord, events: readonly GameEvent[]): void {
  report(game, me, events);
  for (const e of events) {
    if (e.type === "raid" && !e.held && !me.sacked.includes(e.island)) me.sacked.push(e.island);
    // What one ship set out to do is seldom a job for the next.
    if (e.type === "sunk" || e.type === "lost-over-rim") me.errand = null;
  }
}

/** The orders for now, as far as the weather lets it. */
export const rule = (game: Game, me: Landlord): Command[] => shelter(game, reason(game, me));

function reason(game: Game, me: Landlord): Command[] {
  if (game.tale) return [walkOn(game.tale.id)];
  if (me.armer.plan.length > 0) {
    if (!isFitted(game, "muskets")) return think(game, me.armer);
    me.armer.plan = [];
  }
  const armed = isFitted(game, "muskets");
  const { campaign } = me.want;
  const { ship } = game;
  const urgent =
    pay(game, me) ??
    deal(game, armed, campaign ? CHOOSY : undefined) ??
    (campaign && !ship.anchored ? heed(game) : null) ??
    flee(game, armed);
  if (urgent) return urgent;
  const perk = pickPerk(game);
  if (perk) return [perk];
  const last = campaign ? settle(game) : null;
  if (last) return [last];
  if (me.want.campaign) wage(game, me);
  const letter =
    command(game, me.want.patrols ?? 0) ?? (me.want.campaign ? parley(game, me.war) : null);
  if (letter) return [letter];
  const here = game.world.regions[game.region] as Region;
  if (dist(here, ship) < 700 && !me.searched.includes(here.id)) me.searched.push(here.id);

  const raid = defend(game, me);
  if (raid && me.errand?.why !== "raid") me.errand = raid;
  const prey = me.want.campaign && armed && !raid ? pounce(game, me.hunter, CHOOSY) : null;
  if (prey) return prey;
  // What was near enough for the last ship may not be for this one.
  if (me.errand && me.errand.why !== "raid" && !safe(me.errand.at, game)) me.errand = null;
  if (!ship.anchored && me.errand?.why !== "raid" && me.errand?.why !== "fuel")
    me.errand = stoke(game, me) ?? me.errand;
  me.errand ??= choose(game, me);
  const { errand } = me;
  if (me.out?.errand !== errand) me.out = { errand, since: game.tick };
  if (!ship.anchored) me.stocked = null;
  if (!isThere(game, errand)) {
    if (game.tick - me.out.since > PATIENCE * DAY) return giveUp(game, me, errand);
    if (campaign && ship.anchored && heed(game)) return [];
    return sailToward(game, errand.at);
  }
  if (!ship.anchored) {
    if (errand.why === "look") return finish(game, me);
    return [{ type: "anchor", down: true }];
  }
  const order = business(game, me, errand);
  if (order) return order;
  return finish(game, me);
}

/** Pay a toll rather than risk the ship, unless it is worth more than one or the fight is a safe one. */
function pay(game: Game, { want }: Landlord): Command[] | null {
  const { meeting, ship } = game;
  if (!meeting?.toll) return null;
  const edge = strengthOf(ship) / strengthOf(boatById(game, meeting.boat).ship);
  // A campaign has the ship, whatever is aboard, and a day or two of getting another to think of.
  const dear = want.campaign ? Number.POSITIVE_INFINITY : DEAR;
  return edge < SAFE && meeting.toll < dear ? [{ type: "pay-toll" }] : null;
}

/** There is no getting there. A region it only wanted a look at can go without. */
function giveUp(game: Game, me: Landlord, { why, at }: Errand): Command[] {
  if (why === "look") me.searched.push(regionAt(game.world, at).id);
  return finish(game, me);
}

function finish(game: Game, me: Landlord): Command[] {
  if (me.errand) me.done[keyOf(me.errand)] = game.tick;
  me.errand = null;
  return [];
}

const keyOf = ({ why, island, site, at }: Errand) =>
  `${why}:${island ?? "-"}:${site ?? "-"}:${island === null && site === null ? Math.round(at.x) : ""}`;

/** What there is to do here. An empty list means waiting, and null that it is done. */
function business(game: Game, me: Landlord, errand: Errand): Command[] | null {
  const { ship } = game;
  if (errand.site !== null) return workAt(game, me, siteById(game.world, errand.site), errand.why);
  const order = ashore(game, me);
  if (order) return [order];
  const { island } = errand;
  if (errand.why === "raid" && island !== null && holdingOn(game, island)?.raid) return [];
  // Nothing it could think of was worth doing, so it lets some time go by.
  if (errand.why === "look" && ship.anchored && !hasWaited(game, me)) return [];
  return null;
}

const hasWaited = (game: Game, me: Landlord) =>
  Object.values(me.done).every((tick) => game.tick - tick > DAY / 10);

function workAt(game: Game, me: Landlord, site: Site, why: Why): Command[] | null {
  const { hold } = game.ship;
  if (!game.work || moodOf(site) === 2) return null;
  const { good } = SITE_KINDS[site.kind];
  if (why === "food" && hold.provisions >= crewFood(game) + foodOwed(game)) return null;
  if (why === "fuel" && hold[good] >= toBurn(game, good)) return null;
  if (why === "kit" && (rawWanted(game, me)[good] ?? 0) < 1) return null;
  if (weightOf(hold) > capacity(game) * 0.95) return null;
  return [];
}

const rawWanted = (game: Game, me: Landlord): Goods => toGather(game, [me.project?.needs ?? {}]);

/** Whether the ship is where the errand is. */
function isThere(game: Game, { why, island, site, at }: Errand): boolean {
  const { ship } = game;
  if (site !== null) return siteInReach(game)?.id === site;
  if (island === null) return dist(at, ship) < 650;
  if (ship.anchored) return inReach(game, [{ island }]).length > 0;
  const land = landAt(game, island);
  const gap = dist(ship, land) - coastRadius(land, Math.atan2(ship.y - land.y, ship.x - land.x));
  return gap < 120 || (why === "look" && gap < 400);
}

function toIsland(game: Game, why: Why, island: number): Errand {
  const land = landAt(game, island);
  const angle = Math.atan2(game.ship.y - land.y, game.ship.x - land.x);
  return { why, island, site: null, at: offCoast(game, island, angle) };
}

const toSite = (game: Game, why: Why, site: Site): Errand => ({
  why,
  island: null,
  site: site.id,
  at: anchorage(game, site),
});

const isFresh = (game: Game, me: Landlord, errand: Errand | null): errand is Errand =>
  errand !== null && game.tick - (me.done[keyOf(errand)] ?? Number.NEGATIVE_INFINITY) > AGAIN * DAY;

const away = (game: Game, island: number) => daysBetween(game, game.ship, landAt(game, island));

/** What to do next, by what can least afford to wait. */
export function choose(game: Game, me: Landlord): Errand {
  const ways = [
    refit,
    mend,
    defend,
    press,
    eat,
    descend,
    advance,
    keep,
    collect,
    prospect,
    pursue,
    scout,
    earn,
    explore,
  ];
  for (const way of ways) {
    const errand = way(game, me);
    if (isFresh(game, me, errand)) return errand;
  }
  return { ...toIsland(game, "look", game.home) };
}

/** Something to burn, before there is none: from home if there is any there, or else from where it is dug or cut. */
function stoke(game: Game, me: Landlord): Errand | null {
  if (!isLow(game)) return null;
  const { coal, timber } = game.stores;
  const ways = [
    ...(coal + timber >= WORTH_LANDING ? [toIsland(game, "fuel", game.home)] : []),
    ...sitesOf(game, ["coal", "timber"]).map((site) => toSite(game, "fuel", site)),
  ].filter((errand) => isFresh(game, me, errand));
  return (
    nearest(
      ways.map((errand) => ({ ...errand.at, errand })),
      game.ship,
    )?.errand ?? null
  );
}

/** Home, for a better ship than this one, if there is one waiting. */
export function refit(game: Game): Errand | null {
  const { home, laidUp, ship, tick } = game;
  const waits = laidUp.some(
    (l) => l.island === home && l.how === "kept" && l.ready <= tick && isBigger(l.ship, ship),
  );
  return waits ? toIsland(game, "kit", home) : null;
}

/** Hull and rig a ship goes on with, and hands it can be short of a full crew: a skiff, and in a campaign. */
const FIT = { hull: 50, rig: 45 };
const FITTER = { hull: 65, rig: 60, short: 3 };

/** A harbour, if the ship is in no state to go on. */
export function mend(game: Game, me: Landlord): Errand | null {
  const { ship, coin } = game;
  const { campaign } = me.want;
  const { hull, rig } = campaign ? FITTER : FIT;
  const fewest = HULLS[ship.kind].minHands + 1;
  const crew = campaign ? Math.max(fewest, crewKept(game) - FITTER.short) : fewest;
  if (ship.hull > hull && ship.rig > rig && ship.hands >= crew) return null;
  const cargo = guessTakings(game, me, -1, forSale(game, me));
  const ports = coin + cargo >= 15 ? harbours(game) : [];
  const timber = owned(game, "timber") > 0 || ship.hull > 50 ? [game.home] : [];
  const near = [...ports, ...timber].sort((a, b) => away(game, a) - away(game, b));
  for (const id of near) {
    const errand = toIsland(game, "mend", id);
    if (isFresh(game, me, errand)) return errand;
  }
  if (ship.hull > HULL.holed + 10) return null;
  const wood = sitesOf(game, ["timber"])[0];
  return wood ? toSite(game, "mend", wood) : null;
}

/** Days a campaign will go out of its way for a raid: there is always one somewhere. A power takes the island. */
const OUT_OF_THE_WAY = { raiders: 0.3, power: 0.8 };

/** An island about to be raided, if the ship can be there and expects to win. */
export function defend(game: Game, { want: { campaign } }: Landlord): Errand | null {
  const { ship, tick } = game;
  if (!isFitted(game, "muskets")) return null;
  const mine = strengthOf(ship);
  const likes = LIKES[campaign ? "campaign" : "skiff"];
  const worth = game.holdings.filter((h) => {
    if (!h.raid || mine < h.raid.strength * likes) return false;
    if (holdOdds(defenceOf(game, h), h.raid.strength) > MANAGES) return false;
    const far = OUT_OF_THE_WAY[h.raid.by ? "power" : "raiders"];
    if (campaign && away(game, h.island) > far) return false;
    const left = (h.raid.lands - tick) / DAY - away(game, h.island);
    // Early enough to be there, and not so early as to wait about for it.
    return left > -0.05 && left < 0.35;
  });
  const [first] = worth.sort((a, b) => a.stability - b.stability);
  return first ? toIsland(game, "raid", first.island) : null;
}

/** To the middle, by way of a harbour if the ship isn't fit for it, once there is a way down. */
function descend(game: Game, me: Landlord): Errand | null {
  if (!me.want.campaign || !isWaitedFor(game)) return null;
  return isFitFor(game) ? toIsland(game, "middle", hubIsland(game).id) : hireAt(game);
}

/** Coin over what is owed at which a campaign gets on with something new before it goes on its rounds. */
const IDLE = 150;
/** Days late a visit can be for the sake of one. They grumble before they do anything about it. */
const LATE = 1;

/** A look for more land, or the next project, ahead of any visit that can wait: what an office sees to needs no more visits. */
function advance(game: Game, me: Landlord): Errand | null {
  if (!me.want.campaign || game.coin < payroll(game) + IDLE) return null;
  const isPressing = (h: Holding) =>
    canReach(game, h) && spoilsIn(game, h) + LATE < away(game, h.island);
  return game.holdings.some(isPressing) ? null : (prospect(game, me) ?? pursue(game, me));
}

/** Whether this ship can get back from an island. Of what a sloop took, a skiff can't always. */
const canReach = (game: Game, { island }: Holding): boolean => safe(landAt(game, island), game);

/**
 * The next island of a region it has made a start on, while what it takes is aboard. One alone out
 * there waits for every visit, and has mostly been lost before there was a second.
 */
export function press(game: Game, me: Landlord): Errand | null {
  const { region, ship } = game;
  // Home is no start on a region: it isn't going anywhere.
  const isBegun = game.holdings.some((h) => regionOf(game, h.island) === region);
  if (!me.want.campaign || !isBegun || heldIn(game, region) >= REGION.hold) return null;
  const { outpost } = CLAIM;
  // Fewer than it likes will do to get to the next island. It can hire once the region is held.
  if (
    ship.hands <= HULLS[ship.kind].minHands + 1 ||
    entries(outpost).some(([g, n]) => ship.hold[g] < n)
  )
    return null;
  const [next] = prizesOf(game, me)
    .filter(
      ({ project: p, region: r }) => r === region && p.what === "claim" && p.how === "outpost",
    )
    .sort((a, b) => away(game, a.project.island) - away(game, b.project.island));
  if (!next) return null;
  me.project = next.project;
  return toIsland(game, "claim", next.project.island);
}

/** Something for the crew, before anything else. */
function eat(game: Game, me: Landlord): Errand | null {
  const { ship } = game;
  // With nothing to buy food with, what its own islands have made gets more of it than looking does.
  const broke = me.want.campaign && purseOf(game, me) < WORTH_SHOPPING;
  if (broke && ship.hold.provisions > ship.hands) {
    const [best] = pickings(game, me)
      .filter((o) => isFresh(game, me, o.errand))
      .sort((a, b) => b.rate - a.rate);
    if (best && best.rate > WORTH_PICKING) return best.errand;
  }
  return ship.hold.provisions < lastFood(game) ? findFood(game, me, crewFood(game)) : null;
}

/** Whichever island needs a visit soonest, by way of somewhere with food if there isn't enough. */
function keep(game: Game, me: Landlord): Errand | null {
  // Keep enough provisions in the shared stock for every linked island.
  const wanted = pantry(game);
  if (game.stores.provisions < wanted * LOW) {
    // Gathering stops when the pantry is covered.
    if (spareFood(game) >= Math.min(WORTH_LANDING, wanted - game.stores.provisions)) {
      const here = depotHere(game);
      if (here?.stores === game.stores) return toIsland(game, "food", here.island);
      const ports = [
        game.home,
        ...game.holdings.filter((h) => h.link !== null && canReach(game, h)).map((h) => h.island),
      ];
      const nearest = ports.reduce((a, b) => (away(game, a) <= away(game, b) ? a : b));
      return toIsland(game, "food", nearest);
    }
    // Without coin or anything to sell, earning some first gets more food than looking for it does.
    if (purseOf(game, me) < WORTH_SHOPPING && hungriest(game) > HUNGRY) return null;
    // Nor is there any sense in going from port to port with a hold that is full of something else.
    const room = !me.want.campaign || roomFor(game, "provisions") >= WORTH_LANDING;
    const food = room && findFood(game, me, Math.min(capacity(game) * 0.6, foodOwed(game)));
    if (food) return food;
  }
  const waits = game.holdings
    .filter((h) => canReach(game, h))
    .map((h) => ({ h, left: dueIn(game, h) - away(game, h.island) }))
    .filter(({ h }) => isFresh(game, me, toIsland(game, "visit", h.island)));
  // On a round, whatever is close by and will want something before long is done as well.
  const due = waits.filter(
    ({ h, left }) => left < MARGIN || (left < 2 && away(game, h.island) < 0.3),
  );
  const [first] = due.sort((a, b) => urgency(game, a) - urgency(game, b));
  if (!first) return null;
  const { h } = first;
  const owed = larderFor(game, h) - (h.link === null ? h.stores : game.stores).provisions;
  const hungry = appetiteOf(game, h).lasts < STABILITY.lately;
  if (hungry && spareFood(game) < Math.min(owed, 5)) {
    const food = findFood(game, me, Math.min(capacity(game) * 0.6, foodOwed(game)));
    if (food) return food;
  }
  return toIsland(game, "visit", h.island);
}

const urgency = (game: Game, { h, left }: { h: Holding; left: number }) =>
  left + 4 * away(game, h.island);

/** Coin, and what the cargo would probably make. */
const purseOf = (game: Game, me: Landlord): number =>
  game.coin + guessTakings(game, me, -1, forSale(game, me)) * 0.8;

/** Calls for food, lately, after which a campaign has something better to do than make another. */
const CALLS = 2;

function hasForaged(game: Game, { done }: Landlord): boolean {
  const lately = game.tick - AGAIN * DAY;
  const calls = Object.entries(done).filter(([key, at]) => key.startsWith("food:") && at > lately);
  return calls.length >= CALLS;
}

/** Fewest provisions worth a call. A big crew with no coin could go from one harbour to the next for ever. */
const LEAST = { skiff: 2, campaign: 6 };

/** Where to get this many provisions soonest. */
function findFood(game: Game, me: Landlord, wanted: number): Errand | null {
  const { ship } = game;
  if (me.want.campaign && ship.hold.provisions > ship.hands && hasForaged(game, me)) return null;
  const want = Math.max(4, Math.min(wanted, roomFor(game, "provisions")));
  const offers: { errand: Errand; gets: number; days: number }[] = [];
  const add = (errand: Errand, gets: number, days: number) => {
    if (gets >= LEAST[me.want.campaign ? "campaign" : "skiff"] && isFresh(game, me, errand))
      offers.push({ errand, gets: Math.min(want, gets), days });
  };
  const at = (id: number) => away(game, id) + 0.06;
  add(toIsland(game, "food", game.home), game.stores.provisions - pantry(game), at(game.home));
  const purse = purseOf(game, me);
  for (const id of harbours(game)) {
    const price = me.notes[id] ? guessPrice(game, me, id, "provisions") * 1.3 : 2.5;
    if (price > 7.5) continue;
    add(
      toIsland(game, "food", id),
      Math.min(purse / price, guessStock(game, me, id, "provisions") * 0.6),
      at(id),
    );
  }
  for (const h of game.holdings.filter((h) => canReach(game, h)))
    add(
      toIsland(game, "food", h.island),
      h.stores.provisions - larderFor(game, h) - 3,
      at(h.island),
    );
  for (const site of sitesOf(game, ["provisions"])) {
    const gets = Math.min(7, site.stock);
    add(toSite(game, "food", site), gets, daysBetween(game, ship, site) + workDays(game, gets));
  }
  const rate = (o: (typeof offers)[number]) => o.gets / (o.days + 0.1);
  return offers.sort((a, b) => rate(b) - rate(a))[0]?.errand ?? null;
}

const workDays = (game: Game, loads: number) =>
  (loads * WORK.seconds) / game.ship.hands / DAY_SECONDS;

/** Known places to gather any of these that are open and in a good mood, nearest first. */
function sitesOf(game: Game, goods: readonly Good[]): Site[] {
  return game.world.sites
    .filter(
      (s) =>
        s.known &&
        safe(s, game) &&
        s.shutUntil === null &&
        s.stock >= 4 &&
        moodOf(s) === 0 &&
        goods.includes(SITE_KINDS[s.kind].good) &&
        roomFor(game, SITE_KINDS[s.kind].good) > 1,
    )
    .sort((a, b) => dist(a, game.ship) - dist(b, game.ship));
}

/** Share of what the ship can carry at which it delivers part of what a building takes. */
const LOADED = 0.55;

/** The next step toward whatever it is putting together. */
function pursue(game: Game, me: Landlord): Errand | null {
  if (me.project && isPointless(game, me, me.project)) me.project = null;
  me.project ??= newProject(game, me);
  const { project } = me;
  if (!project) return null;
  const { hold, hands } = game.ship;
  if (weightOf(hold) > capacity(game) * 0.6 && isReady(game))
    return toIsland(game, "kit", game.home);
  const { island, what } = project;
  const at = (id: number) => toIsland(game, "kit", id);
  const fewer =
    what === "claim" && project.how === "force" && domainOn(game, island)
      ? strengthOf(game.ship) < militiaOf(game, island) * DARES
      : what === "claim" && project.how === "outpost" && hands <= crewKept(game);
  if (fewer) {
    const hiring = hireAt(game);
    if (hiring) return hiring;
  }
  // A local outpost can draw the shortfall from home without a voyage to fetch it.
  // Campaigns provision several claims at once, so keep their combined checklist.
  if (
    !me.want.campaign &&
    what === "claim" &&
    project.how === "outpost" &&
    !barTo(game, island, "outpost")
  )
    return packFor(game, me, project) ?? toIsland(game, "claim", island);
  // What has been landed there already counts, because the biggest buildings take two trips.
  const there = what === "build" ? depotOn(game, island)?.stores : undefined;
  const lack = entries(project.needs).filter(([g, n]) => hold[g] + (there?.[g] ?? 0) < n);
  const useful = entries(project.needs).reduce(
    (sum, [g, n]) => sum + Math.min(n, hold[g]) * GOODS[g].weight,
    0,
  );
  if (there && useful > capacity(game) * LOADED) return toIsland(game, "build", island);
  if (isForHome(game, project)) {
    if (lack.every(([g, n]) => owned(game, g) >= n)) return at(game.home);
  } else if (lack.length === 0)
    return packFor(game, me, project) ?? toIsland(game, what === "claim" ? what : "build", island);

  // What is for home can be brought there in several trips.
  const have = (g: Good) =>
    isForHome(game, project) ? owned(game, g) : hold[g] + (there?.[g] ?? 0);
  const missing = Object.fromEntries(
    lack.filter(([g, n]) => have(g) < n).map(([g, n]) => [g, n - have(g)]),
  ) as Partial<Goods>;
  if (entries(missing).every(([g, n]) => game.stores[g] >= n)) return at(game.home);
  const shops = harbours(game)
    .filter((id) => canBuyAt(game, me, id, missing))
    .sort((a, b) => away(game, a) - away(game, b));
  for (const id of shops) if (isFresh(game, me, at(id))) return at(id);
  // The workshop has something ready, or has what it takes to make a start.
  if (isBusy(game) ? isReady(game) : makesAny(nextRecipe(game, me), project.needs))
    return at(game.home);
  const raw = rawWanted(game, me);
  const wanted = GOOD_IDS.filter((g) => raw[g] > 0);
  if (wanted.length === 0) return null;
  // What its own islands have of it is there for the loading.
  const [store] = game.holdings
    .filter((h) => canReach(game, h) && fetched(game, h, raw) >= WORTH_FETCHING)
    .map((h) => at(h.island))
    .filter((errand) => isFresh(game, me, errand))
    .sort((a, b) => dist(a.at, game.ship) - dist(b.at, game.ship));
  if (store) return store;
  const [site] = sitesOf(game, wanted);
  return site ? toSite(game, "kit", site) : null;
}

/** Days it takes to see to a whole region, once there. */
const SEES_TO = 0.8;

/** More food first, if there isn't enough to claim everything it means to claim out there. */
function packFor(game: Game, me: Landlord, { what, island, needs }: Project): Errand | null {
  if (!me.want.campaign || what !== "claim") return null;
  const { hands, hold } = game.ship;
  const eaten = hands * CREW.eats * (away(game, island) + SEES_TO);
  // Never more than it would buy.
  const short = Math.min(eaten, crewFood(game)) + (needs.provisions ?? 0) - hold.provisions;
  return short >= 1 && roomFor(game, "provisions") >= WORTH_LANDING
    ? findFood(game, me, short)
    : null;
}

/** Raw goods worth calling at an island for, in coin: about what a crew gathers at one site. */
const WORTH_FETCHING = 20;

/** What an island has of these, in coin, and no more than there is a use or room for. */
const fetched = (game: Game, { stores }: Holding, raw: Goods): number =>
  GOOD_IDS.reduce(
    (sum, g) => sum + Math.min(raw[g], stores[g], roomFor(game, g)) * GOODS[g].value,
    0,
  );

/** What the ship should have, in order. All but the muskets can wait for the first island. */
const GEAR: readonly RecipeId[] = ["muskets", "sails", "hold"];

/** Whether a recipe makes any of these goods. */
function makesAny(id: RecipeId | null, goods: Partial<Goods>): boolean {
  if (id === null) return false;
  const { makes }: Recipe = RECIPES[id];
  return "good" in makes && makes.good in goods;
}

/** The nearest place with hands looking for work. */
function hireAt(game: Game): Errand | null {
  const places = [game.home, ...(game.coin >= 40 ? harbours(game) : [])];
  const [near] = places.sort((a, b) => away(game, a) - away(game, b));
  if (near === undefined) return null;
  return toIsland(game, "mend", near);
}

/** Share of what it wants that is worth going to a harbour for, by value. */
const WORTH_THE_TRIP = 0.35;

/** Whether a harbour probably has some of this, enough to be worth going for, and it has the coin. */
function hasSomeOf(game: Game, me: Landlord, port: number, list: Partial<Goods>): boolean {
  let [bill, gets, all] = [0, 0, 0];
  for (const [good, n] of entries(list)) {
    const price = guessPrice(game, me, port, good) * 1.2;
    const some = Math.min(n, guessStock(game, me, port, good) * 0.7);
    all += n * GOODS[good].value;
    if (price > GOODS[good].value * 1.7) continue;
    gets += some * GOODS[good].value;
    bill += price * some * 1.15;
  }
  const share = Math.min(1, Math.max(0, game.coin - payroll(game) - 40) / bill);
  return bill > 0 && gets * share >= all * WORTH_THE_TRIP;
}

/** Whether a harbour probably has everything on this list, at a price it would pay. */
function canBuyAt(game: Game, me: Landlord, port: number, list: Partial<Goods>): boolean {
  if (!me.notes[port]) return false;
  if (me.want.campaign) return hasSomeOf(game, me, port, list);
  let bill = 0;
  for (const [good, n] of entries(list)) {
    if (guessStock(game, me, port, good) < n) return false;
    const price = guessPrice(game, me, port, good) * 1.2;
    if (price > GOODS[good].value * 1.7) return false;
    bill += price * n * 1.15;
  }
  return bill + 25 <= game.coin;
}

/** Whether a project has been overtaken by events. */
export function isPointless(game: Game, me: Landlord, project: Project): boolean {
  const holding = holdingOn(game, project.island);
  if (project.what === "fit") return isFitted(game, project.gear);
  if (project.what === "ship" && me.want.trades)
    return !isBigger({ kind: project.hull }, game.ship) || hullsOrdered(game).length > 0;
  if (project.what === "ship")
    return wantsShip(game) !== project.hull && (project.hull !== FLAGSHIP || hasSpare(game));
  if (!isFitted(game, "muskets")) return true;
  if (project.what === "claim")
    return (
      holding !== null ||
      !isFairTarget(game, me, project.island) ||
      (project.how !== "force" && domainOn(game, project.island) !== null) ||
      !wantsMore(game, me)
    );
  if (project.building === "office" && barToOffice(game, project.island)) return true;
  if (project.island === game.home) return false;
  return !holding || holding.building !== null || holding.buildings.includes(project.building);
}

export function newProject(game: Game, me: Landlord): Project | null {
  const { home, holdings } = game;
  const making = game.jobs.flatMap((job) => ("recipe" in job ? [job.recipe] : []));
  const fit = GEAR.find((gear) => !isFitted(game, gear) && !making.includes(gear));
  if (fit && (fit === "muskets" || holdings.length > 0))
    return { what: "fit", gear: fit, island: home, needs: RECIPES[fit].needs };
  const next = nextStep(game, me);
  if (next) return next;
  const wall = holdings.find(
    (h) => lacks(h, "fort") && (me.sacked.includes(h.island) || isThreatened(game, h)),
  );
  if (wall && me.want.builds.includes("fort")) return toBuild(wall, "fort");
  if (wantsMore(game, me)) return nextClaim(game, me);
  const far = [...holdings].sort((a, b) => fromHome(game, b.island) - fromHome(game, a.island));
  for (const building of me.want.builds)
    for (const h of building === "office" ? [] : far)
      if (lacks(h, building)) return toBuild(h, building);
  return null;
}

const lacks = (h: Holding, building: Holding["buildings"][number]) =>
  !h.building && !h.buildings.includes(building);

const toBuild = (h: Holding, building: Holding["buildings"][number]): Project => ({
  what: "build",
  building,
  island: h.island,
  needs: BUILDINGS[building].needs,
});

/** The ships to campaign in, and how many islands to hold before each is worth the planks. */
const FLAGSHIPS = [
  { hull: FLAGSHIP, islands: 2 },
  { hull: "cutter", islands: 0 },
] as const;
/** Days of pay to have for every office, with another, before building it. */
const PAID = 1.5;

/** The ship it has outgrown its own for, if it has, and there isn't one on the way. */
function wantsShip(game: Game): HullId | null {
  const { ship, laidUp, holdings } = game;
  const next = FLAGSHIPS.find(({ islands }) => holdings.length >= islands);
  const kind = next?.hull ?? "skiff";
  const ordered = hullsOrdered(game).map(({ hull }) => ({ kind: hull }));
  const has = [ship, ...laidUp.map((l) => l.ship), ...ordered];
  return has.every((s) => isBigger({ kind }, s)) ? kind : null;
}

/**
 * The next hull up from its own, for somebody who puts what a trade makes into the next ship: once it
 * could pay for it, and home could build it. With a project in hand it would stop trading too soon.
 */
function nextHull(game: Game): HullId | null {
  const { ship, laidUp } = game;
  const kinds = [ship, ...laidUp.map((l) => l.ship)].map((s) => HULL_IDS.indexOf(s.kind));
  const next = HULL_IDS[Math.max(...kinds) + 1];
  if (!next || !HULLS[next].home) return null;
  const { level, needs } = HULLS[next];
  if (level > levelOf(game) || !canPay(game, needs)) return null;
  return hullsOrdered(game).length > 0 ? null : next;
}

/** What it needs before another island: an office for each region, and in a campaign a ship to hold it with. */
function nextStep(game: Game, { want }: Landlord): Project | null {
  const hull = want.campaign ? wantsShip(game) : want.trades ? nextHull(game) : null;
  if (hull) return { what: "ship", hull, island: game.home, needs: HULLS[hull].needs };
  if (!want.builds.includes("office")) return null;
  if (game.coin < (officeBill(game) + OFFICE.coin) * PAID) return null;
  const spots = [game.home, ...game.holdings.map((h) => h.island)]
    .filter((island) => barToOffice(game, island) === null && !holdingOn(game, island)?.building)
    .sort((a, b) => away(game, a) - away(game, b));
  const { needs } = BUILDINGS.office;
  const [island] = spots;
  if (island !== undefined) return { what: "build", building: "office", island, needs };
  const isRich = game.coin >= payroll(game) + SPARE.coin && game.holdings.length >= SPARE.islands;
  if (!want.campaign || !isRich || hasSpare(game)) return null;
  return { what: "ship", hull: FLAGSHIP, island: game.home, needs: HULLS[FLAGSHIP].needs };
}

/** What a spare ship comes to, and how many islands there have to be to lose for want of one. */
const SPARE = { coin: 350, islands: 6 };

/** Whether another of what it sails is laid up at home, or on home's queue. */
const hasSpare = ({ laidUp, home, jobs }: Game): boolean =>
  laidUp.some((l) => l.island === home && l.how === "kept" && l.ship.kind === FLAGSHIP) ||
  jobs.some((job) => "hull" in job && job.hull === FLAGSHIP);

/** Whether to take on another island. Not while one it has is in trouble. */
function wantsMore(game: Game, me: Landlord): boolean {
  const { islands } = me.want;
  if (me.want.campaign) return canSpread(game);
  if (game.holdings.some((h) => h.stage === "raids" || h.stage === "unrest")) return false;
  if (islands === null) return comfort(game, me) >= COMFORTABLE;
  return game.holdings.length < islands;
}

/** Share of its islands that can be in trouble before a campaign stops to see to them, */
const TROUBLED = 0.1;
/** islands it looks after itself before that is enough, and coin over what is owed that is worth one more, */
const STRETCHED = { usual: 4, each: 150 };
/** and days of pay for its offices it wants in hand. */
const PURSE = 3;

/** Whether a campaign can afford another island: in coin, and in islands nobody else looks after. */
function canSpread(game: Game): boolean {
  const { holdings, coin } = game;
  const troubled = holdings.filter((h) => h.stage === "raids" || h.stage === "unrest");
  const mine = holdings.filter((h) => !isTended(game, regionOf(game, h.island)));
  // Some are in regions there is no finishing, and would be in the way of any other for good.
  const more = Math.max(0, Math.floor((coin - payroll(game)) / STRETCHED.each));
  return (
    troubled.length <= holdings.length * TROUBLED &&
    mine.length <= STRETCHED.usual + more &&
    coin >= officeBill(game) * PURSE
  );
}

/** How much more it thinks of takings from the harbour it hopes to win over. */
const COURTS = 1.5;

/** The harbour that likes it best and could still like it better, if it means to win any that way. */
function courted(game: Game, me: Landlord): number | null {
  if (!me.want.ways.includes("agreement") || !wantsMore(game, me)) return null;
  const goodwill = (id: number) => me.notes[id]?.goodwill ?? Number.NEGATIVE_INFINITY;
  const free = harbours(game).filter((id) => !holdingOn(game, id) && goodwill(id) > CLAIM.starts);
  return free.sort((a, b) => goodwill(b) - goodwill(a))[0] ?? null;
}

/** What there is to take away from its own islands, made without anybody lifting a hand of its own. */
function pickings(game: Game, me: Landlord): { errand: Errand; rate: number }[] {
  if (!me.want.campaign) return [];
  const room = capacity(game) * 0.85 - weightOf(game.ship.hold);
  const near = game.holdings.filter((h) => canReach(game, h));
  return near.map(({ island, stores }) => {
    let left = room;
    let coin = 0;
    for (const good of GOOD_IDS) {
      if (good === "provisions") continue;
      const n = Math.min(stores[good], Math.max(0, Math.floor(left / GOODS[good].weight)));
      left -= n * GOODS[good].weight;
      coin += n * Math.max(bestPrice(game, me, good), GOODS[good].value * 0.5);
    }
    return { errand: toIsland(game, "earn", island), rate: coin / (away(game, island) + 0.05) };
  });
}

/** More hands than this gather faster, and stay for more. */
const CREW_OF_SKIFF = 6;

/** Sell what there is, or gather what sells. */
function earn(game: Game, me: Landlord): Errand | null {
  const cargo = forSale(game, me);
  const friend = courted(game, me);
  const offers = harbours(game).map((id) => ({
    errand: toIsland(game, "earn", id),
    coin: guessTakings(game, me, id, cargo) * (id === friend ? COURTS : 1),
    days: away(game, id) + 0.08,
  }));
  const markets = offers
    .filter((o) => o.coin > 15 && isFresh(game, me, o.errand))
    .sort((a, b) => b.coin / b.days - a.coin / a.days);
  const full = weightOf(game.ship.hold) > capacity(game) * 0.7;
  const [market] = markets;
  if (market && (market.coin >= WORTH_SELLING || full)) return market.errand;

  const loads = game.ship.hands < CREW_OF_SKIFF ? 7 : 10;
  const sites = sitesOf(game, GOOD_IDS)
    .map((site) => {
      const { good } = SITE_KINDS[site.kind];
      const gets = Math.min(loads, site.stock, roomFor(game, good));
      const price = Math.max(bestPrice(game, me, good), GOODS[good].value * 0.5);
      const days = daysBetween(game, game.ship, site) + workDays(game, gets) + 0.05;
      return { errand: toSite(game, "earn", site), rate: (gets * price) / days };
    })
    .filter((o) => isFresh(game, me, o.errand))
    .sort((a, b) => b.rate - a.rate);
  sites.push(...pickings(game, me).filter((o) => isFresh(game, me, o.errand)));
  sites.sort((a, b) => b.rate - a.rate);
  const route = bestRoute(game, me);
  if (route && route.profit > 15 && route.profit / route.days > (sites[0]?.rate ?? 0)) {
    const errand = toIsland(game, "earn", route.from);
    if (isFresh(game, me, errand)) return errand;
  }
  return sites[0]?.errand ?? market?.errand ?? null;
}

/** Whatever its islands have made that is worth going out of its way for. */
function collect(game: Game, me: Landlord): Errand | null {
  const [best] = pickings(game, me)
    .filter((o) => isFresh(game, me, o.errand))
    .sort((a, b) => b.rate - a.rate);
  return best && best.rate > RICH ? best.errand : null;
}

/** A campaign that knows of nowhere to go next has a look for somewhere. */
function scout(game: Game, me: Landlord): Errand | null {
  if (!me.want.campaign || me.project || !canSpread(game)) return null;
  return explore(game, me);
}

/** Regions it wants to know it could take, over and above what it holds, while there are any it hasn't seen. */
const AHEAD = 3;

/**
 * The next region to look at, in a ship fit for it, before what it knows of runs out. The powers go
 * on taking islands all the while, so what is left is mostly where nobody has looked.
 */
function prospect(game: Game, me: Landlord): Errand | null {
  if (!me.want.campaign || me.project?.what === "ship" || wantsShip(game)) return null;
  if (!canSpread(game) || game.holdings.length < REALM.modest) return null;
  const known = openRegions(game, prizesOf(game, me)).length;
  return known < AHEAD ? unseen(game, me) : null;
}

/** Somewhere it hasn't been: a harbour it has only seen, or the middle of the next region. */
function explore(game: Game, me: Landlord): Errand | null {
  const [port] = harbours(game)
    .filter((id) => !me.notes[id])
    .sort((a, b) => away(game, a) - away(game, b));
  if (port !== undefined && away(game, port) < 0.6) return toIsland(game, "earn", port);
  return unseen(game, me);
}

/** The middle of the nearest region it hasn't been to. */
function unseen(game: Game, me: Landlord): Errand | null {
  const region = nearest(
    game.world.regions.filter(
      (r) => r.ring !== "hub" && safe(r, game) && !me.searched.includes(r.id),
    ),
    game.ship,
  );
  return region ? { why: "look", island: null, site: null, at: region as Vec } : null;
}
