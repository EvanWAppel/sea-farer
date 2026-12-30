import {
  AT_SEA,
  CAPTAIN_WORDS,
  COMMAND,
  HIRING,
  habitWords,
  MOOD_WORDS,
  OFFER,
  ORDERING,
  WHERE,
} from "../content/captain-words";
import { CAPTAINS, type Habit, islandPay, LOYALTY } from "../content/captains";
import { FORAY } from "../content/company";
import { inside, start } from "../content/empire-words";
import { GOOD_IDS, GOODS, type Good } from "../content/goods";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { MARKET_ROUTE } from "../content/market-route";
import type { PowerId } from "../content/powers";
import { SHIPPING as ROUTE } from "../content/shipping-words";
import { HULL, RIG } from "../content/tuning";
import {
  applicantHere,
  barToHire,
  barToPayOff,
  barToPromote,
  captainBill,
  captainStrength,
  captainWage,
  daysBehind,
  driftOf,
  habitOf,
  hireFee,
  islandPays,
  missingHands,
  moodOf,
  mostCaptains,
  promoteFee,
} from "../sim/captains";
import { boatOfCaptain, sailDays } from "../sim/convoy";
import { levelOf } from "../sim/experience";
import { quarryFor } from "../sim/forays";
import { type Depot, depotOn } from "../sim/holdings";
import { isTended } from "../sim/offices";
import { openPortHere } from "../sim/port";
import { ashoreOn, defenceOf, holdOdds } from "../sim/raids";
import { regionOf } from "../sim/regions";
import { isWatching, keptAt, patrolOver, shortOf as wantedAt } from "../sim/routes";
import { appetiteOf } from "../sim/stability";
import type { Boat, Captain, CaptainMood, Drop, Game, LaidUp, Order, Supply } from "../sim/state";
import { isArmed, strengthNow, strengthOf } from "../sim/strength";
import { harvestStatus } from "./harvest";
import { asPercent } from "./orders";
import { firstStop, toPatrol, toRaid } from "./passage";
import { officialName, officialRegion } from "./places";
import { shortOf } from "./powers";
import { workshopShortfall } from "./shipping";
import { aboardOf, conditionOf, crewStanding, fleetOf, gearWords, placeName } from "./ships";
import { whyNot } from "./trial";
import { daysUntil, listed, listGoods } from "./words";

/** Everything the page says about captains: hiring them, telling them what to do, and what they make of it. */

/** Whether there is any call to mention captains yet. */
export const knowsCaptains = (game: Game): boolean =>
  game.captains.length > 0 ||
  game.holdings.length >= CAPTAINS.islands ||
  (openPortHere(game) !== null && applicantHere(game) !== null);

const hullName = (kind: HullId): string => HULLS[kind].name;

// ---- Hiring

export interface HabitReport {
  name: string;
  habit: string;
  about: string;
  good: string;
  bad: string;
}

function habitReport(name: string, habit: Habit): HabitReport {
  const { good, bad } = habitWords(habit);
  return { name, habit: habit.name, about: habit.about, good: listed(good), bad: listed(bad) };
}

/** A ship that could be given to somebody. */
export interface Command {
  which: number;
  called: string;
  name: string;
  says: string;
  bar: string | null;
}

export interface Hiring {
  who: (HabitReport & { wages: string }) | null;
  ships: (Command & { condition: string })[];
}

/** Whoever is looking for a ship in the port here. Null where nobody would, or before anybody does. */
export function hiringHere(game: Game): Hiring | null {
  if (!openPortHere(game) || !knowsCaptains(game)) return null;
  const applicant = applicantHere(game);
  if (!applicant) return { who: null, ships: [] };
  const wage = (kind: HullId) => captainWage(applicant, { kind });
  const wages = listed(HULL_IDS.map((id) => HIRING.wageFor(hullName(id), wage(id))));
  const ships = fleetOf(game).map(({ which, called, hull, place, condition, aboard }) => {
    const laid = game.laidUp[which] as Game["laidUp"][number];
    const why = barToHire(game, which);
    return {
      which,
      called,
      name: HIRING.name(called),
      says: HIRING.says(
        hullName(hull),
        place,
        hireFee(applicant, laid),
        missingHands(laid.ship),
        wage(hull),
      ),
      condition: `${condition} ${CAPTAIN_WORDS.aboard}: ${aboard.toLowerCase()}.`,
      bar: why && whyNot("hire-captain", why),
    };
  });
  const who = habitReport(applicant.name, habitOf(applicant));
  return { who: { ...who, wages: HIRING.wages(wages) }, ships };
}

// ---- Who they are, and how they are

/** For labels and orders, so it is the chart's name. */
const regionName = (game: Game, region: number): string => inside(officialRegion(game, region));

function dropWords(s: Drop): string {
  const delivery = [s.target ? ROUTE.target : ROUTE.drop, s.amount, GOODS[s.good].name].join(" ");
  const pickup = s.pickup ? [ROUTE.back, s.pickup.amount, GOODS[s.pickup.good].name].join(" ") : "";
  return [delivery, pickup].filter(Boolean).join(" · ");
}

const cargoNames = (goods: readonly Good[]) => goods.map((g) => GOODS[g].name).join(", ");

export function orderWords(game: Game, order: Order | null): string {
  const { fullOrder, idle } = CAPTAIN_WORDS;
  switch (order?.kind) {
    case undefined:
      return idle;
    case "supply":
      if (order.market)
        return [
          placeName(game, order.from),
          placeName(game, order.to),
          portInstructions(game, order),
        ].join(" → ");
      if (order.workshop)
        return [placeName(game, order.from), placeName(game, order.to), ROUTE.types.workshop].join(
          " → ",
        );
      if (order.stops) {
        const start = placeName(game, order.from);
        return [
          start,
          ...order.stops.map((s) => [placeName(game, s.island), dropWords(s)].join(" · ")),
          start,
        ].join(" → ");
      }
      if (order.cargo) {
        const { out, back } = order.cargo;
        return (
          [placeName(game, order.from), cargoNames(out), placeName(game, order.to)].join(" → ") +
          (back.length ? ` → ${cargoNames(back)} → ${placeName(game, order.from)}` : "")
        );
      }
      return fullOrder.supply(placeName(game, order.from), placeName(game, order.to));
    case "patrol":
      return fullOrder.patrol(regionName(game, order.region));
    case "escort":
      return fullOrder.escort();
    case "raid":
      return fullOrder.raid(shortOf(order.on));
  }
}

const isSound = ({ ship }: Captain) => ship.hull >= HULL.max && ship.rig >= RIG.max;

export function whereWords(game: Game, captain: Captain): string {
  const { leg, island, order } = captain;
  if (captain.course) return harvestStatus(game, captain) ?? ROUTE.manual;
  const place = placeName(game, island);
  if (order?.kind === "escort" && boatOfCaptain(game, captain)) return WHERE.withYou;
  if (leg && order?.kind === "escort") return WHERE.following(place);
  if (leg) return WHERE.sailing(place, daysUntil(game, leg.lands));
  return !isSound(captain) && depotOn(game, island)?.harbour
    ? WHERE.mending(place)
    : WHERE.at(place);
}

function portInstructions(game: Game, order: Supply): string {
  if (order.workshop) {
    const depot = depotOn(game, order.to);
    if (!depot) return ROUTE.noWorkshop;
    const { planks, metal } = workshopShortfall(depot.stores);
    return ROUTE.short(planks, metal);
  }
  if (order.market) {
    const { sell, buy, budget } = order.market;
    return [
      [MARKET_ROUTE.sell, GOODS[sell].name].join(" "),
      ...(buy
        ? [[MARKET_ROUTE.buyShort, GOODS[buy].name].join(" "), MARKET_ROUTE.cap(budget)]
        : []),
    ].join(" · ");
  }
  if (!order.cargo) return ROUTE.auto;
  const { out, back } = order.cargo;
  const delivery = [ROUTE.drop, cargoNames(out)].join(" ");
  const pickup = back.length ? [ROUTE.back, cargoNames(back)].join(" ") : "";
  return [delivery, pickup].filter(Boolean).join(" · ");
}

/** Read the live orders on each refresh, including a loop suspended for a building job. */
export function routeDetails(game: Game, captain: Captain) {
  const { order, after } = captain;
  if (order?.kind !== "supply") return null;
  const stop = (island: number, instructions: string) => ({
    name: placeName(game, island),
    current: !captain.course && island === captain.island,
    instructions,
  });
  const from = placeName(game, order.from);
  const title = order.market
    ? MARKET_ROUTE.title
    : order.workshop
      ? ROUTE.types.workshop
      : order.stops
        ? ROUTE.types.repeat
        : order.cargo
          ? ROUTE.trade
          : ROUTE.types.automatic;
  const returnTrip = order.from === game.home ? ROUTE.returnHome : ROUTE.returnTo(from);
  return {
    title,
    where: whereWords(game, captain),
    from,
    stops: order.stops?.map((s) => stop(s.island, dropWords(s))) ?? [
      stop(order.to, portInstructions(game, order)),
    ],
    finish: order.workshop ? (after ? ROUTE.later : ROUTE.onFinish) : returnTrip,
    after: after ? orderWords(game, after) : null,
  };
}

export interface MoodReport {
  is: CaptainMood;
  name: string;
  at: number;
  /** What moves it, in points a day. All of them add up to how fast it does. */
  reasons: { label: string; by: number }[];
  /** When the next bad thing comes of it, or null while it is going well. */
  until: string | null;
}

/** The reasons behind `driftOf`, each worked out as if it were the only one. Nothing moves somebody who is leaving. */
function reasonsFor(captain: Captain): MoodReport["reasons"] {
  const { content, idle, unpaid } = MOOD_WORDS;
  if (captain.loyalty <= 0) return [];
  const reasons = [];
  if (captain.order === null && !captain.course)
    reasons.push({ label: idle as string, by: driftOf({ ...captain, owed: 0 }) });
  if (captain.owed >= 1)
    reasons.push({
      label: unpaid(daysBehind(captain)),
      by: driftOf({ ...captain, order: { kind: "escort" } }),
    });
  return reasons.length > 0 ? reasons : [{ label: content, by: driftOf(captain) }];
}

/** Whether there isn't the coin for what captains are owed, so that they go on being owed more. */
const isBroke = (game: Game): boolean =>
  game.coin <
  Math.max(
    1,
    game.captains.reduce((sum, c) => sum + Math.floor(c.owed), 0),
  );

/**
 * Days until somebody thinks this little of the player, or infinity if they never will as things are.
 * Hour by hour, as it goes, because debt grows and matters more as it does.
 */
function daysTo(game: Game, captain: Captain, least: number): number {
  if (!isBroke(game) || islandPays(captain)) {
    const drift = driftOf(captain);
    return drift < 0 ? (captain.loyalty - least) / -drift : Number.POSITIVE_INFINITY;
  }
  const wage = captainWage(captain, captain.ship);
  const later = { ...captain };
  let hours = 0;
  for (; later.loyalty > least; hours++) {
    later.owed = Math.min(wage * CAPTAINS.owed, later.owed + wage / 24);
    later.loyalty += driftOf(later) / 24;
  }
  return hours / 24;
}

function untilWords(game: Game, captain: Captain): string | null {
  if (captain.loyalty <= 0) return MOOD_WORDS.done;
  const { sour, forSale } = LOYALTY;
  const [next, least] = {
    content: ["sour", sour] as const,
    sour: ["for-sale", forSale] as const,
    "for-sale": ["gone", 0] as const,
  }[moodOf(captain)];
  const n = daysTo(game, captain, least);
  if (n === Number.POSITIVE_INFINITY) return null;
  const unpaid = isBroke(game) && (!islandPays(captain) || isLate(captain));
  return (unpaid ? MOOD_WORDS.unpaidUntil : MOOD_WORDS.until)[next](n);
}

export function moodReport(game: Game, captain: Captain): MoodReport {
  const is = moodOf(captain);
  return {
    is,
    name: CAPTAIN_WORDS.moods[is],
    at: captain.loyalty,
    reasons: reasonsFor(captain),
    until: untilWords(game, captain),
  };
}

export interface OfferReport {
  id: number;
  by: PowerId;
  title: string;
  says: string;
  match: string;
  later: string;
  /** Why it can't be matched, if it can't. */
  bar: string | null;
  waits: string;
}

/** What somebody else has offered a captain, or null if nobody has. */
export function offerFrom(game: Game, { id, name, called, offer }: Captain): OfferReport | null {
  if (!offer) return null;
  const { by, coin, until } = offer;
  return {
    id,
    by,
    title: OFFER.title(shortOf(by), name),
    says: OFFER.says(coin, called),
    match: OFFER.matchSays(coin),
    later: OFFER.laterSays(called),
    bar: game.coin < coin ? OFFER.poor(game.coin) : null,
    waits: OFFER.waits(daysUntil(game, until)),
  };
}

/** Whether they have been waiting for their pay long enough to mind. */
export const isLate = ({ owed }: Captain): boolean => owed >= 1;

export interface CaptainReport extends HabitReport {
  id: number;
  ship: string;
  condition: string;
  /** How good the crew is, what that does for the ship, and how far it is to being better. */
  crew: string;
  fitted: string;
  aboard: string;
  where: string;
  order: string;
  wage: string;
  owed: string;
  late: boolean;
  mood: MoodReport;
  offer: OfferReport | null;
}

export function captainReport(game: Game, captain: Captain): CaptainReport {
  const { id, name, called, ship, order, owed } = captain;
  const { name: standing, does, next } = crewStanding(ship);
  const rate = CAPTAIN_WORDS.wage(captainWage(captain, ship));
  return {
    ...habitReport(name, habitOf(captain)),
    id,
    ship: CAPTAIN_WORDS.shipOf(called, hullName(ship.kind)),
    condition: conditionOf(ship),
    crew: `${standing}. ${does} ${next}.`,
    fitted: gearWords(ship.gear),
    aboard: aboardOf(ship),
    where: whereWords(game, captain),
    order: !order && captain.course ? ROUTE.manual : orderWords(game, order),
    wage: islandPays(captain) ? islandPay(rate) : rate,
    owed: CAPTAIN_WORDS.owed(owed, daysBehind(captain)),
    late: isLate(captain),
    mood: moodReport(game, captain),
    offer: offerFrom(game, captain),
  };
}

/** Who a boat is, if it is a captain of the player's, and what they are about. */
export function captainAboard(
  game: Game,
  { captain: id }: Pick<Boat, "captain">,
): { id: number; name: string; about: string } | null {
  const captain = game.captains.find((c) => c.id === id);
  if (!captain) return null;
  const { name, called, ship, order } = captain;
  const about = AT_SEA.card(called, hullName(ship.kind), orderWords(game, order));
  return { id: captain.id, name, about };
}

/** Those who could be told to do something, and have nothing to do. */
export const idlers = (game: Game): Captain[] =>
  game.captains.filter((c) => !c.course && c.order === null && orderBar(c) === null);

/** How many the player has and could have, and which level brings room for another. */
export function captainsAllowed(game: Game): string {
  const most = mostCaptains(game);
  const more = CAPTAINS.byLevel.findIndex((n, i) => i + 1 > levelOf(game) && n > most);
  return CAPTAIN_WORDS.allowed(game.captains.length, most, more < 0 ? null : more + 1);
}

/** Coin a day for all of them. */
export const payroll = (game: Game): number => captainBill(game.captains);

// ---- Supply runs

type Run = Pick<Extract<Order, { kind: "supply" }>, "from" | "to">;

const depotAt = (game: Game, island: number): Depot => {
  const depot = depotOn(game, island);
  if (!depot) throw new Error(`island ${island} isn't the player's`);
  return depot;
};

const islandsOf = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

const spareFood = (game: Game, island: number): number => {
  const depot = depotAt(game, island);
  return depot.stores.provisions - keptAt(game, depot, "provisions");
};

/** A run to whichever island goes hungry first that nobody else is seeing to, from where there is most food. */
export function suggested(game: Game, captain: Captain): Run | null {
  const seen = game.captains.flatMap((c) =>
    c !== captain && c.order?.kind === "supply" ? [c.order.to] : [],
  );
  // An island with an office to see to it wants nobody.
  const needy = game.holdings.filter((h) => !isTended(game, regionOf(game, h.island)));
  const free = needy.filter((h) => !seen.includes(h.island));
  const lasts = new Map(game.holdings.map((h) => [h.island, appetiteOf(game, h).lasts]));
  const [to] = (free.length > 0 ? free : needy.length > 0 ? needy : game.holdings)
    .map((h) => h.island)
    .sort((a, b) => {
      const [x, y] = [lasts.get(a) ?? 0, lasts.get(b) ?? 0];
      return x === y ? sailDays(game, captain, a) - sailDays(game, captain, b) : x < y ? -1 : 1;
    });
  if (to === undefined) return null;
  const [from] = islandsOf(game)
    .filter((id) => id !== to)
    .sort((a, b) => spareFood(game, b) - spareFood(game, a));
  return { from: from as number, to };
}

/** What the suggestion comes to, in a line. */
export function suggestionWords(game: Game, run: Run | null): string {
  const { supply } = ORDERING;
  if (!run) return supply.nowhere;
  const { holding } = depotAt(game, run.to);
  const lasts = holding ? appetiteOf(game, holding).lasts : Number.POSITIVE_INFINITY;
  return supply.suggests(placeName(game, run.from), placeName(game, run.to), lasts);
}

/** One end that a supply run could have. */
export interface PlaceReport {
  island: number;
  name: string;
  has: string;
  lacks: string;
  /** How long its food lasts. Home doesn't eat. */
  food: string | null;
  far: string;
}

function placeReport(game: Game, captain: Captain, island: number, other: number): PlaceReport {
  const { supply } = ORDERING;
  const depot = depotAt(game, island);
  const { holding, stores } = depot;
  const most = (by: (good: (typeof GOOD_IDS)[number]) => number) =>
    listGoods(Object.fromEntries(GOOD_IDS.map((g) => [g, Math.max(0, by(g))])));
  return {
    island,
    name: start(placeName(game, island)),
    has: supply.spare(most((g) => stores[g] - keptAt(game, depot, g))),
    lacks: holding ? supply.lacks(most((g) => wantedAt(game, depot, g))) : supply.homeLacks,
    food: holding && supply.lasts(appetiteOf(game, holding).lasts),
    far: island === other ? supply.here : supply.away(sailDays(game, captain, island, other)),
  };
}

/** Every island either end could be, home first, and how each looks from the other end. */
export function placesFor(
  game: Game,
  captain: Captain,
  { from, to }: Run,
): Record<keyof Run, PlaceReport[]> {
  const from_ = (other: number) =>
    islandsOf(game).map((id) => placeReport(game, captain, id, other));
  return { from: from_(to), to: from_(from) };
}

export interface OrderReport {
  name: string;
  says: string;
  can: boolean;
  /** What they will be short of, if anything. */
  warns: string | null;
}

export function runWords(game: Game, captain: Captain, { from, to }: Run): OrderReport {
  const { supply } = ORDERING;
  const [load, bring] = [placeName(game, from), placeName(game, to)];
  const stop = firstStop(game, captain);
  const isAt = stop.island === from;
  const first = isAt ? stop.comes : stop.leaves + sailDays(game, captain, from, stop.island);
  const says = [
    supply.way(sailDays(game, captain, to, from)),
    ...(isAt && first === 0 ? [] : [supply.first(load, first)]),
    supply.back,
  ];
  const wants = wantedAt(game, depotAt(game, to), "provisions") > 0;
  return {
    name: supply.name(load, bring),
    says: says.join(" "),
    can: from !== to,
    warns: wants && spareFood(game, from) <= 0 ? supply.noFood(load) : null,
  };
}

// ---- Patrols, escorts and raids

export interface PatrolReport {
  region: number;
  name: string;
  says: string;
  /** What it would do about each raid on its way there. */
  raids: string[];
}

/** Regions with an island of the player's in them: those with nobody there first, and then those with most. */
export function patrolsFor(game: Game, captain: Captain): PatrolReport[] {
  const { patrol } = ORDERING;
  const at = (island: number) => regionOf(game, island);
  const heldAt = (region: number) => game.holdings.filter((h) => at(h.island) === region);
  const regions = [...new Set(game.holdings.map((h) => at(h.island)))];
  const now = captainStrength(captain);
  const others = (region: number) =>
    patrolOver(game, region) - (isWatching(game, captain, region) ? now : 0);
  const reports = regions.map((region) => {
    const isThere = isWatching(game, captain, region);
    const { days, later, mends } = toPatrol(game, captain, region);
    const strength = captainStrength(later);
    const raids = heldAt(region).flatMap((holding) => {
      const { raid, island } = holding;
      if (!raid || isThere) return [];
      const name = officialName(game, island);
      if (days >= daysUntil(game, raid.lands)) return [patrol.late(inside(name))];
      const was = holdOdds(defenceOf(game, holding), raid.strength);
      const would = holdOdds(ashoreOn(holding) + others(region) + strength, raid.strength);
      return [patrol.raid(name, asPercent(was), asPercent(would))];
    });
    const says = [
      patrol.adds(strength, heldAt(region).length),
      ...(others(region) > 0 ? [patrol.others(others(region))] : []),
      ...(mends ? [patrol.mend] : []),
      patrol.gets(days),
    ];
    return { region, name: regionName(game, region), says: says.join(" "), raids };
  });
  const order = (a: PatrolReport, b: PatrolReport) =>
    Number(others(a.region) > 0) - Number(others(b.region) > 0) ||
    heldAt(b.region).length - heldAt(a.region).length;
  return reports.sort(order);
}

export const escortWords = (game: Game, captain: Captain): string =>
  isArmed(captain.ship)
    ? // In a fight the player is in, a habit counts for nothing.
      ORDERING.escort.says(strengthOf(captain.ship), strengthNow(game))
    : ORDERING.escort.unarmed;

/** Why they won't be told anything, or null if they will. */
export const orderBar = ({ loyalty }: Captain): string | null =>
  loyalty <= 0 ? whyNot("order-captain", "goodwill") : null;

/** What having nothing to do costs them. */
export const idleWords = (captain: Captain): string =>
  ORDERING.idle.says(-driftOf({ ...captain, order: null, owed: 0 }));

export interface RaidReport {
  on: PowerId;
  name: string;
  /** Where they would go first, and what is there. */
  target: string;
  says: string;
  can: boolean;
}

/** What there is to take from each power the player is at war with. */
export function raidsFor(game: Game, captain: Captain): RaidReport[] {
  const { raid } = ORDERING;
  const { later, mends } = toRaid(game, captain);
  const own = captainStrength(later);
  return game.powers
    .filter((p) => p.terms.kind === "war")
    .map(({ id }) => {
      const name = raid.name(shortOf(id));
      const quarry = quarryFor(game, later, id);
      if (!quarry) return { on: id, name, target: raid.nothing, says: "", can: false };
      const { island, strength, fleet, odds, coin } = quarry;
      const sinks = later.ship.hull / HULL.max <= (FORAY.beaten * strength) / own;
      const says = [
        raid.odds(strength, own, asPercent(odds), coin),
        sinks ? raid.sinks : raid.limps,
        ...(mends ? [raid.mend] : []),
      ].join(" ");
      const target = (fleet ? raid.cargo : raid.quay)(inside(officialName(game, island)));
      return { on: id, name, target, says, can: true };
    });
}

// ---- Their ship, and letting them go

/** Ships a captain could be moved to where they are, or why there are none. */
export function shipsFor(
  game: Game,
  captain: Captain,
): { ships: (Command & { smaller: boolean })[]; bar: string | null } {
  const { leg, island, ship } = captain;
  if (leg || !depotOn(game, island)?.harbour)
    return { ships: [], bar: whyNot("promote", "not-in-port") };
  const now = captainWage(captain, ship);
  const size = (kind: HullId) => HULL_IDS.indexOf(kind);
  const ships = fleetOf(game)
    .filter((b) => b.island === island)
    .map(({ which, called, hull }) => {
      const by = size(hull) - size(ship.kind);
      const why = barToPromote(game, captain, which);
      const thinks = by > 0 ? COMMAND.bigger : by < 0 ? COMMAND.smaller : COMMAND.same;
      const fee = promoteFee(captain, game.laidUp[which] as LaidUp);
      const says = [
        COMMAND.says(hullName(hull), now, captainWage(captain, { kind: hull })),
        ...(fee > 0 ? [COMMAND.costs(fee)] : []),
        thinks,
      ];
      return {
        which,
        called,
        name: COMMAND.name(called),
        says: says.join(" "),
        smaller: by < 0,
        bar: why && whyNot("promote", why),
      };
    });
  return { ships, bar: ships.length > 0 ? null : COMMAND.none };
}

export function payOffWords(game: Game, captain: Captain): { says: string; bar: string | null } {
  const why = barToPayOff(game, captain);
  const place = placeName(game, captain.island);
  return {
    says: COMMAND.payOffSays(Math.floor(captain.owed), captain.called, place),
    bar: why && whyNot("pay-off", why),
  };
}
