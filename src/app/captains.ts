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
import { inside } from "../content/empire-words";
import { GOODS } from "../content/goods";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { MARKET_ROUTE } from "../content/market-route";
import type { PowerId } from "../content/powers";
import { labels as nobles } from "../content/seas/much-obliged-words";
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
  hiredCount,
  hireFee,
  islandPays,
  missingHands,
  moodOf,
  mostCaptains,
  promoteFee,
} from "../sim/captains";
import { boatOfCaptain } from "../sim/convoy";
import { levelOf } from "../sim/experience";
import { quarryFor } from "../sim/forays";
import { depotOn } from "../sim/holdings";
import { openPortHere } from "../sim/port";
import { ashoreOn, defenceOf, holdOdds } from "../sim/raids";
import { regionOf } from "../sim/regions";
import { isWatching, patrolOver } from "../sim/routes";
import { promoted, wageRate } from "../sim/seas/much-obliged-water";
import type { Boat, Captain, CaptainMood, Game, LaidUp, Order, Supply } from "../sim/state";
import { isArmed, strengthNow, strengthOf } from "../sim/strength";
import { harvestStatus } from "./harvest";
import { asPercent } from "./orders";
import { toPatrol, toRaid } from "./passage";
import { officialName, officialRegion } from "./places";
import { shortOf } from "./powers";
import { aboardOf, conditionOf, crewStanding, fleetOf, gearWords, placeName } from "./ships";
import { official, remoteShip } from "./the-united";
import { whyNot } from "./trial";
import { daysUntil, listed } from "./words";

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
  const wage = (kind: HullId) => captainWage(applicant, { kind }) * wageRate(game);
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

export function orderWords(game: Game, order: Order | null): string {
  const { fullOrder, idle } = CAPTAIN_WORDS;
  switch (order?.kind) {
    case undefined:
      return idle;
    case "supply":
      return [placeName(game, order.from), placeName(game, order.to), portInstructions(order)].join(
        " → ",
      );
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

function portInstructions(order: Supply): string {
  const { sell, buy, budget } = order.market;
  return [
    [MARKET_ROUTE.sell, GOODS[sell].name].join(" "),
    ...(buy ? [[MARKET_ROUTE.buyShort, GOODS[buy].name].join(" "), MARKET_ROUTE.cap(budget)] : []),
  ].join(" · ");
}

export function routeDetails(game: Game, captain: Captain) {
  const { order } = captain;
  if (order?.kind !== "supply") return null;
  const stop = (island: number, instructions: string) => ({
    name: placeName(game, island),
    current: !captain.course && island === captain.island,
    instructions,
  });
  const from = placeName(game, order.from);
  const title = MARKET_ROUTE.title;
  const returnTrip = order.from === game.home ? ROUTE.returnHome : ROUTE.returnTo(from);
  return {
    title,
    where: whereWords(game, captain),
    from,
    stops: [stop(order.to, portInstructions(order))],
    finish: returnTrip,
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
  const wage = captainWage(captain, captain.ship) * wageRate(game);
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
  const report = remoteShip(game, captain) ? official(ship.hungry ? "food" : "well") : null;
  const { name: standing, does, next } = crewStanding(ship);
  const rate = CAPTAIN_WORDS.wage(captainWage(captain, ship) * wageRate(game));
  return {
    ...habitReport(promoted(game) ? nobles.seniorCaptain(name) : name, habitOf(captain)),
    id,
    ship: CAPTAIN_WORDS.shipOf(called, hullName(ship.kind)),
    condition: report ?? conditionOf(ship),
    crew: report ?? `${standing}. ${does} ${next}.`,
    fitted: gearWords(ship.gear),
    aboard: report ?? aboardOf(ship),
    where: whereWords(game, captain),
    order: !order && captain.course ? ROUTE.manual : orderWords(game, order),
    wage: islandPays(captain) ? islandPay(rate) : rate,
    owed: report ?? CAPTAIN_WORDS.owed(owed, daysBehind(captain)),
    late: !report && isLate(captain),
    mood: report
      ? { is: "content", name: report, at: LOYALTY.most, reasons: [], until: null }
      : moodReport(game, captain),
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
  return CAPTAIN_WORDS.allowed(hiredCount(game), most, more < 0 ? null : more + 1);
}

/** Coin a day for all of them. */
export const payroll = (game: Game): number => captainBill(game.captains) * wageRate(game);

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
  const now = captainWage(captain, ship) * wageRate(game);
  const size = (kind: HullId) => HULL_IDS.indexOf(kind);
  const ships = fleetOf(game)
    .filter((b) => b.island === island)
    .map(({ which, called, hull }) => {
      const by = size(hull) - size(ship.kind);
      const why = barToPromote(game, captain, which);
      const thinks = by > 0 ? COMMAND.bigger : by < 0 ? COMMAND.smaller : COMMAND.same;
      const fee = promoteFee(captain, game.laidUp[which] as LaidUp);
      const says = [
        COMMAND.says(hullName(hull), now, captainWage(captain, { kind: hull }) * wageRate(game)),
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
