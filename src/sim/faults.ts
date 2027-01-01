import { FIELD } from "../content/battle";
import { BOAT_KINDS, type BoatKind, SENT, TRAFFIC } from "../content/boats";
import { BLOCKADE, GUARDS, SELLERS } from "../content/breaking-in";
import { CAPTAINS, HABIT_IDS, HABITS, type Habit, LOYALTY } from "../content/captains";
import { SEA_CLAIMS } from "../content/claiming";
import { COMPANY } from "../content/company";
import { PEOPLE, ROLE_IDS, TRAIT_IDS, TRAITS, type Trait } from "../content/crew";
import { DEEP, PILOTS } from "../content/deep";
import { DRIVE_IDS, type DriveId, REFIT_IDS, REFITS, STARTERS } from "../content/drives";
import { EVENT_IDS, EVENTS, type EventId, type Happening } from "../content/events";
import { FITTING_IDS } from "../content/fittings";
import { GENDER_IDS } from "../content/gender";
import {
  type Gear,
  GOOD_IDS,
  type Goods,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import { HARBOUR_LEVELS, type HarbourLevel } from "../content/harbour";
import {
  ASSAULT,
  BUILDING_IDS,
  BUILDINGS,
  type BuildingId,
  CLAIM,
  RAIDS,
  STABILITY,
  STAGES,
} from "../content/holdings";
import { ANSWER_IDS, CONTEST } from "../content/hub";
import { HULL_IDS, HULLS, type HullId, SLOTS } from "../content/hulls";
import { LESSON_IDS } from "../content/lessons";
import { LEVELS, QUEUE } from "../content/levels";
import { NEON } from "../content/neon";
import { PERK_IDS, PERK_PAIRS, PERKS, type Perk } from "../content/perks";
import {
  ERRANDS,
  NEWS,
  NEWS_IDS,
  type NewsId,
  POWER_IDS,
  type PowerId,
  REALM,
  TERMS,
  TREATY,
  VIEW,
} from "../content/powers";
import { LOCAL, PRODUCTS } from "../content/reasonable";
import { BEAST_KINDS, HAZARD_KINDS, RELIC_KINDS, RIM_SEA } from "../content/rim";
import { SEA as ASYLUM } from "../content/seas/asylum-words";
import { SEA as MUCH } from "../content/seas/much-obliged-words";
import { TENA } from "../content/seas/tena";
import { SITE_KIND_IDS, type SiteKind } from "../content/sites";
import { MARK_IDS } from "../content/tales";
import type { Tale } from "../content/talk";
import { THEME_IDS } from "../content/themes";
import { TRADE_IDS, TRADES, type Trade, type TradeId } from "../content/trades";
import {
  DIFFICULTY,
  DISC,
  HULL,
  ISLANDS,
  PLAYER_NAME_LENGTH,
  REGIONS,
  RIG,
  SITES,
  STOPOVERS,
  TICKS_PER_SECOND,
  UNEASE,
} from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { UR_CONTACTS } from "../content/ur-gamesh";
import { MEMORIES } from "../content/ur-people";
import { SKY, WEATHER_KINDS } from "../content/weather";
import { cargoWeight } from "./cargo";
import { barToAnswer, claimCards, firstLanding, hasReply, storyOn } from "./claiming";
import { levelAt } from "./experience";
import { fittingOf, freeSlots, mostHands, mostRoom, recordedHands } from "./fittings";
import { oldWayTo, wayTo } from "./fleets";
import { settledGamesh } from "./gatherers";
import { dist, type Vec } from "./geometry";
import { FACINGS, type Hex, hexDistance } from "./hex";
import { showOfArms, waysOnto } from "./holdings";
import { validRun } from "./itinerary";
import { HOME_DEALS } from "./market";
import type { Ship } from "./sailing";
import {
  blankSea,
  challengeAt,
  conflictAt,
  resultOf,
  tradePaused,
  unfinished,
  written,
} from "./sea-memory";
import { type Game, type Supply, ticksIn } from "./state";
import { ending, hasTemple, inUr } from "./temples";
import { freshMemory, validCursor } from "./ur-people";
import { accessOf } from "./waterway";

/**
 * What is wrong with a save, which may be a file from anywhere. Everything the game reads is
 * checked here once, so that nothing else has to. Each function names the first fault, or null.
 */

type Rec = Record<string, unknown>;
type Fault = string | null;

/** No list in a save needs to be longer than this, whatever becomes of the planet. */
const LIMITS = {
  regions: 100,
  islands: 1000,
  sites: 2000,
  boats: 200,
  fighters: 8,
  log: 60,
  fleet: 1000,
  locker: 500,
  voyage: 60,
  fleets: 100,
  oddities: 200,
  beasts: 20,
  /** Every item takes a space at least, and the longest queue there is has this many. */
  queue: QUEUE.room(LEVELS.from.length),
};
/** More coin than this, or more of a good, is not a fortune but a mistake. */
const RICH = 1e9;
const HEAPS = 1e6;
/** A raid stronger than this is not one anybody could have sent. */
const HORDE = 1000;
/** A million million ticks is a thousand years of play. */
const AGES = 1e12;
/** How far past where the rule puts it a place can be, from rounding alone. */
const SLACK = 1;

export const isRecord = (v: unknown): v is Rec =>
  typeof v === "object" && v !== null && !Array.isArray(v);
/** A number no farther from zero than `limit`: absurd ones hang the chart or turn into NaN. */
const num = (v: unknown, limit = 1000): v is number =>
  typeof v === "number" && Math.abs(v) <= limit;
/** A number from 0 to `limit`. */
const upTo = (v: unknown, limit: number): v is number => num(v, limit) && v >= 0;
const share = (v: unknown): v is number => upTo(v, 1);
const count = (v: unknown, limit = Number.MAX_SAFE_INTEGER): v is number =>
  Number.isSafeInteger(v) && upTo(v, limit);
const flag = (v: unknown): v is boolean => typeof v === "boolean";
const text = (v: unknown): v is string => typeof v === "string" && v.length <= 200;
const oneOf = <T>(v: unknown, allowed: readonly T[]): v is T => allowed.some((a) => a === v);
/** Different entries, all from this list. */
const distinct = (v: unknown, allowed: readonly unknown[]): v is unknown[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every((i) => oneOf(i, allowed));
/** A list of things, each its own, no longer than `limit`. */
const list = (v: unknown, limit: number): v is Rec[] =>
  Array.isArray(v) && v.length <= limit && v.every(isRecord);
/** A count of each of these goods and of nothing else. */
const goodsOf = (v: unknown, ids: readonly string[]): v is Partial<Goods> =>
  isRecord(v) && Object.keys(v).length === ids.length && ids.every((id) => count(v[id], HEAPS));
const goods = (v: unknown): v is Goods => goodsOf(v, GOOD_IDS);
/** On the disc, with room for `reach` around it. */
const point = (v: Rec, reach = 0) =>
  num(v.x, DISC.radius) && num(v.y, DISC.radius) && Math.hypot(v.x, v.y) + reach <= DISC.radius;
/** A tick to wait for, no farther off than the game would ever set one. */
const soon = (v: unknown, now: number, days: number) => count(v, now + ticksIn(days));

/** Room that strange trades and people can add. What it held stays aboard when they go. */
const oddRoom = ({ effects }: Trade | Trait | Perk) => Math.max(0, effects.hold ?? 0);
/** Each trade can be held once, and one perk of each pair, but any number of people can have the same trait. */
const ODD_ROOM =
  Object.values<Trade>(TRADES).reduce((sum, trade) => sum + oddRoom(trade), 0) +
  PERK_PAIRS.reduce((sum, { of }) => sum + Math.max(...of.map((id) => oddRoom(PERKS[id]))), 0) +
  Math.max(...Object.values<Trait>(TRAITS).map(oddRoom)) * ROLE_IDS.length;
/** Some captains get more into a hold than there is room for, and it is still there when they go. */
const PACKED = Math.max(...Object.values<Habit>(HABITS).map(({ hold = 1 }) => hold));
/** The most this hull could have aboard, with every bit of room there is. */
const mostAboard = (kind: HullId) => mostRoom(kind) * PACKED + ODD_ROOM;

export function findFault(game: unknown): Fault {
  if (!isRecord(game)) return "no game";
  if (!text(game.seed) || !count(game.tick, AGES) || !count(game.losses)) return "header";
  const name = game.player;
  if (
    name !== null &&
    (!text(name) ||
      !name ||
      name !== name.trim() ||
      name.length > PLAYER_NAME_LENGTH ||
      /[\r\n]/.test(name))
  )
    return "player name";
  if (!oneOf(game.gender, GENDER_IDS)) return "gender";
  if (!flag(game.testing)) return "test mark";
  if (!isRecord(game.rng) || !count(game.rng.s)) return "rng";
  if (!isRecord(game.ship)) return "ship";
  const d = game.deep;
  if (
    !isRecord(d) ||
    (d.entered !== undefined && !count(d.entered, game.tick)) ||
    !flag(d.legacy) ||
    !flag(d.lost) ||
    !flag(d.sent) ||
    !distinct(d.order, Object.keys(PILOTS)) ||
    (d.sent && d.order.length < DEEP.count) ||
    !(d.shore === null || count(d.shore))
  )
    return "deep";
  return (
    faultInWorld(game) ??
    faultInNeon(game) ??
    faultInShip(game.ship, 1) ??
    faultInStart(game) ??
    faultInPurse(game) ??
    faultInPerks(game) ??
    faultInHarbour(game) ??
    faultInHomeStock(game) ??
    faultInHoldings(game) ??
    faultInClaims(game) ??
    faultInOffices(game) ??
    faultInWary(game) ??
    faultInFleet(game) ??
    faultInPeople(game) ??
    faultInJobs(game) ??
    faultInTrades(game) ??
    faultInBoats(game) ??
    faultInMeeting(game) ??
    faultInBattle(game) ??
    faultInPowers(game) ??
    faultInStake(game) ??
    faultInCaptains(game) ??
    faultInHub(game) ??
    faultInBeasts(game) ??
    faultInTale(game) ??
    faultInEvents(game) ??
    faultInSky(game) ??
    faultInLocal(game) ??
    faultInInner(game as unknown as Game) ??
    faultInSeas(game as unknown as Game) ??
    faultInMemory(game as unknown as Game) ??
    faultInReply(game as unknown as Game)
  );
}

function faultInNeon({ neon, world }: Rec): Fault {
  if (!isRecord(neon) || !flag(neon.asked) || !isRecord(neon.rng) || !count(neon.rng.s, 0xffffffff))
    return NEON.fault;
  const land = (world as Rec).islands as Rec[];
  if (!distinct(neon.islands, islandIds(world as Rec))) return NEON.fault;
  const seas = neon.islands.map((id) => land.find((i) => i.id === id)?.region);
  return new Set(seas).size === seas.length ? null : NEON.fault;
}

/** What a lost ship is made up for with. */
const faultInStart = ({ started }: Rec): Fault => (oneOf(started, STARTERS) ? null : "start");

function faultInPurse({ stores, coin, xp }: Rec): Fault {
  if (!goods(stores)) return "stores";
  if (!upTo(xp, RICH)) return "experience";
  return count(coin, RICH) ? null : "coin";
}

/** What the player has picked: things there are, once each, one of a pair, and none before its level. */
function faultInPerks({ perks, xp }: Rec): Fault {
  if (!distinct(perks, PERK_IDS)) return "perks";
  // The purse has passed, so this is a level there is.
  const level = levelAt(xp as number);
  const picked = PERK_PAIRS.filter(({ of }) => of.some((id) => perks.includes(id)));
  const each = picked.length === perks.length;
  return each && picked.every((pair) => pair.level <= level) ? null : "perks";
}

/**
 * Home's level and its market. There is a market from the level that brings one, and none before.
 * It has a count of every good it deals in, and none of the ones it doesn't. The step up that is
 * under way is on home's queue, and is looked at with that.
 */
function faultInHarbour({ harbour }: Rec): Fault {
  if (!isRecord(harbour)) return "harbour";
  const { level, market } = harbour;
  if (!count(level, HARBOUR_LEVELS.length) || level < 1) return "harbour";
  const okMarket = HARBOUR_LEVELS[level - 1]?.market
    ? goodsOf(market, HOME_DEALS)
    : market === null;
  return okMarket ? null : "harbour";
}

/**
 * How much home's own sites hold: no more than the most one starts with, times what home's level
 * makes of it, rounded as the step up rounds it. Comes after the harbour, which says the level.
 */
function faultInHomeStock({ world, harbour }: Rec): Fault {
  // The harbour has passed, so this is one of the levels there are.
  const level = HARBOUR_LEVELS[((harbour as Rec).level as number) - 1] as HarbourLevel;
  const most = Math.round(SITES.homeStock[1] * level.sites);
  const { sites } = world as { sites: Rec[] };
  return sites.every((s) => !s.home || (s.max as number) <= most) ? null : "home's sites";
}

/** Islands that won't have the player back yet. */
function faultInWary({ wary, world, home, tick }: Rec): Fault {
  if (!list(wary, LIMITS.islands)) return "wary";
  const others = islandIds(world as Rec).filter((id) => id !== home);
  const each = distinct(
    wary.map((w) => w.island),
    others,
  );
  const most = Math.max(ASSAULT.wary, CLAIM.wary);
  return each && wary.every((w) => soon(w.until, tick as number, most)) ? null : "wary";
}

function faultInHoldings(game: Rec): Fault {
  const { holdings, world, home, tick } = game;
  if (!list(holdings, LIMITS.islands)) return "holdings";
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const allowed = islands
    .filter((i) => i.id !== home && regions[i.region as number]?.ring !== "hub")
    .map((i) => i.id);
  if (
    !distinct(
      holdings.map((h) => h.island),
      allowed,
    )
  )
    return "holdings";
  const links = new Map(holdings.map((h) => [h.island, h.link]));
  for (const holding of holdings) {
    const fault = faultInHolding(holding, tick as number);
    if (fault) return `a holding's ${fault}`;
    if (holding.link === null) {
      if (holding.linkedAt !== null) return "trade boat";
      continue;
    }
    if (
      !count(holding.linkedAt, tick as number) ||
      holding.linkedAt < (holding.since as number) ||
      (GOOD_IDS.some((g) => (holding.stores as Goods)[g] !== 0) &&
        !tradePaused(game as unknown as Game, holding.island as number))
    )
      return "trade boat";
    let next: unknown = holding.link;
    for (let hops = 0; next !== home; hops++) {
      if (hops >= links.size || !links.has(next)) return "trade link";
      next = links.get(next);
    }
  }
  return null;
}

function faultInInner(g: Game): Fault {
  const i = g.inner;
  const sides = g.world.regions.filter((r) => r.ring === "inner").map((r) => r.id);
  if (
    !isRecord(i) ||
    !isRecord(i.guards) ||
    sides.some((id) => !oneOf(i.guards[id], Object.keys(GUARDS))) ||
    !distinct(Object.values(i.guards), Object.keys(GUARDS)) ||
    !flag(i.launched) ||
    !distinct(i.sellers, Object.keys(SELLERS)) ||
    (i.dieselOnly !== undefined && i.dieselOnly !== true) ||
    !distinct(i.open, sides) ||
    !distinct(i.broken, i.open) ||
    (i.yard !== undefined && !oneOf(i.yard, ["Temmet", "Batu"])) ||
    (i.launch !== undefined &&
      (!isRecord(i.launch) ||
        i.launched ||
        !text(i.launch.called) ||
        !g.world.islands.some((r) => r.id === i.launch?.island)))
  )
    return "inner";
  const ram = i.ram;
  if (
    ram !== undefined &&
    (!isRecord(ram) ||
      !oneOf(ram.side, sides) ||
      i.open.includes(ram.side) ||
      g.ship.kind !== "leviathan" ||
      !count(ram.foe) ||
      !count(ram.progress, BLOCKADE.seconds * TICKS_PER_SECOND - 1) ||
      !isRecord(ram.from) ||
      !point(ram.from) ||
      !isRecord(ram.to) ||
      !point(ram.to) ||
      (ram.from.x === ram.to.x && ram.from.y === ram.to.y) ||
      (g.battle && !g.battle.fighters.some((f) => f.side === "them" && f.boat === ram.foe)))
  )
    return "inner";
  return null;
}

function faultInSeas(g: Game): Fault {
  if (!isRecord(g.seas)) return "seas";
  for (const sea of SEA_CLAIMS) if (sea.all && resultOf(g, sea) && !g.seas[sea.sea]) return "seas";
  for (const [key, m] of Object.entries(g.seas)) {
    const sea = SEA_CLAIMS.find((s) => s.sea === key);
    if (
      !isRecord(m) ||
      ![m.seen, m.pressed, m.arrived].every(flag) ||
      (m.pressed && !m.seen) ||
      !(m.settled === null || count(m.settled, g.tick)) ||
      !isRecord(m.facts) ||
      Object.values(m.facts).some((v) => !text(v) && !flag(v) && !Number.isFinite(v))
    )
      return "seas";
    if (!sea || Object.keys(m).length !== Object.keys(blankSea()).length) return "seas";
    const locals = g.world.islands.filter((i) => g.world.regions[i.region]?.name === key);
    const ids = locals.map((i) => i.id);
    const result = resultOf(g, sea);
    if (
      !flag(m.replied) ||
      !flag(m.left) ||
      !isRecord(m.answers) ||
      ![m.reason, m.letter].every((v) => v === null || count(v, 2)) ||
      (m.reason !== null && (!result || !sea.people?.[String(result)])) ||
      (m.letter === null
        ? m.sent !== null || m.replied
        : m.reason === null || !count(m.sent, g.tick)) ||
      !distinct(
        m.bought,
        ids.filter((id) => g.claims.problems.some((p) => p.island === id && p.claimed)),
      ) ||
      !distinct(
        m.heard,
        ids.filter((id) => g.claims.forced.includes(id) || m.bought.includes(id)),
      ) ||
      !distinct(
        m.won,
        m.heard.filter((id) => g.claims.forced.includes(id)),
      ) ||
      !distinct(m.second, ids) ||
      (m.second.length && !result) ||
      !!result !== (m.settled !== null) ||
      (sea.valid && !sea.valid(g))
    )
      return "seas";
    for (const [id, answer] of Object.entries(m.answers)) {
      const i = locals.find((i) => String(i.id) === id);
      const problem = sea.problems.find((p) => p.island === i?.name);
      if (
        !i ||
        !problem ||
        !g.claims.problems.some((p) => p.island === i.id && p.step === null) ||
        !problem.steps.some(
          (s, step) =>
            "choices" in s &&
            [s, ...(s.elsewhere ?? [])].some(
              (card) =>
                card.choices.some((a, n) => (a.remember ?? n) === answer) ||
                (m.pressed &&
                  sea.button?.result === "works" &&
                  typeof sea.button.at === "object" &&
                  sea.button.at.island === i.name &&
                  sea.button.at.step === step &&
                  answer === card.choices.length),
            ),
        )
      )
        return "seas";
    }
  }
  // Only authored charts have the conflicts that back the order. Generated bot charts have none.
  if (
    !g.testing &&
    g.deep.order.some((name) => {
      const host = SEA_CLAIMS.find((s) => s.sea === name)?.conflict?.island;
      return !g.seas[name]?.facts.blessing && g.world.islands.some((i) => i.name === host);
    })
  )
    return "deep";
  if (g.deep.shore !== null && !g.world.islands.some((i) => i.id === g.deep.shore)) return "deep";
  if (g.deep.quay !== undefined && !g.world.islands.some((i) => i.id === g.deep.quay))
    return "deep";
  return null;
}

function faultInMemory(game: Game): Fault {
  const m = game.memory;
  if (!isRecord(m) || Object.keys(m).length !== Object.keys(freshMemory()).length) return "memory";
  const { claims } = game;
  const end = ending(game);
  const locals = game.world.islands.filter((i) => hasTemple(game.world, i.id));
  const contacts = locals.map((i) => i.id);
  // A second letter can still be in the post after Clara's guest has been and gone.
  const gamesh = locals.find((i) => i.name === "Gamesh");
  const correction = game.seas["Fixing To"]?.facts;
  const corrected =
    gamesh &&
    m.letter !== null &&
    correction?.[`used${gamesh.region}`] === gamesh.id &&
    written(game.world, gamesh.region)?.people?.[String(end)]?.letter.answers?.[m.letter]?.label ===
      correction[`now${gamesh.region}`];
  const claimed = claims.problems
    .filter((p) => p.claimed && contacts.includes(p.island))
    .map((p) => p.island);
  const win = locals
    .filter(
      (i) =>
        claims.forced.includes(i.id) &&
        (["Tell Ushmu", "Qarit", "Abna"].includes(i.name) ||
          game.seas["The Reasonable Sea"]?.facts.apology === i.id ||
          game.seas.Pleasure?.facts[`sorry${i.id}`] === true),
    )
    .map((i) => i.id);
  if (
    ![
      m.seen,
      m.pressed,
      m.arrived,
      m.quick,
      m.evening,
      m.askedAtDusk,
      m.left,
      m.introduced,
      m.replied,
      m.berthPending,
      m.truth,
      m.comb,
      m.picnic,
    ].every(flag) ||
    !isRecord(m.facts) ||
    !(m.settled === null || count(m.settled, game.tick)) ||
    (m.quick && !game.testing) ||
    ![m.reason, m.letter, m.guest].every((n) => n === null || count(n, 2)) ||
    (m.reason !== null && (!end || !m.introduced)) ||
    (m.letter !== null && (m.reason === null || !count(m.sent, game.tick))) ||
    (m.letter === null && (m.sent !== null || m.replied)) ||
    (m.guest !== null && !m.replied && !corrected) ||
    !distinct(m.second, contacts) ||
    (m.berthPending &&
      (end !== "burned" ||
        m.guest === null ||
        locals.some((i) => i.name === "Qarit" && m.second.includes(i.id)))) ||
    (m.truth && (end !== "kept" || m.guest !== 1)) ||
    !distinct(m.bought, claimed) ||
    !distinct(m.heard, [...m.bought, ...claims.forced.filter((id) => contacts.includes(id))]) ||
    !distinct(m.won, win) ||
    !m.won.every((id) => m.heard.includes(id)) ||
    (m.second.length && m.guest === null) ||
    ((m.comb || m.picnic) &&
      (end !== "kept" ||
        !locals.some((i) => i.name === "Tell Ushmu" && m.second.includes(i.id)))) ||
    (m.picnic && m.letter !== 2 && !corrected) ||
    !isRecord(m.answers)
  )
    return "memory";
  for (const [key, answer] of Object.entries(m.answers)) {
    const island = locals.find((i) => String(i.id) === key);
    const contact = UR_CONTACTS.find((c) => c.island === island?.name);
    if (
      !island ||
      !contact ||
      !MEMORIES[contact.name] ||
      !count(answer, 1) ||
      !claims.problems.some((p) => p.island === island.id && p.step === null)
    )
      return "memory";
  }
  if (m.active === null && m.read === null) return null;
  if (
    (game.battle && m.active?.scene !== "message") ||
    game.meeting ||
    game.tale ||
    game.hub.stage === "asking" ||
    claims.reply ||
    claims.altar !== null
  )
    return "conversation";
  if (m.read !== null) {
    if (!isRecord(m.read) || m.active !== null || !count(m.read.turn) || !count(m.read.island))
      return "reading";
    const card = claimCards(game).find((c) => c.island === m.read?.island);
    return card?.card.turns?.[m.read.turn] ? null : "reading";
  }
  const c = m.active;
  return isRecord(c) &&
    count(c.turn) &&
    (c.choice === null || count(c.choice, 2)) &&
    validCursor(game)
    ? null
    : "conversation";
}

function faultInReply(game: Game): Fault {
  const { reply } = game.claims;
  if (game.claims.altar !== null && game.hub.stage === "asking") return "altar";
  if (reply === null) return null;
  if (
    !isRecord(reply) ||
    Object.keys(reply).length !== 3 ||
    !count(reply.choice) ||
    game.battle ||
    game.tale ||
    game.meeting ||
    game.hub.stage === "asking"
  )
    return "reply";
  const { island, step, choice } = reply;
  const answer = claimCards(game).find((c) => c.island === island && c.step === step)?.card.choices[
    choice
  ];
  return answer && hasReply(answer) && !barToAnswer(game, island, answer, step) ? null : "reply";
}

/** A problem can outlive a holding, and the ruler can still be waiting after an island is lost. */
function faultInClaims(game: Rec): Fault {
  const { claims } = game;
  if (!isRecord(claims) || Object.keys(claims).length !== 8) return "claims";
  const { problems, things, forced, conflicts, burned, altar, rites } = claims;
  const { world, home, tick, holdings } = game as unknown as Game;
  const stories = new Map(world.islands.map((i) => [i.id, storyOn(world, i.id)]));
  const ids = world.islands
    .filter((i) => stories.get(i.id) && world.regions[i.region]?.ring !== "hub")
    .map((i) => i.id);
  const entries = (value: unknown, fields: number): value is Rec[] =>
    list(value, ids.length) &&
    value.every((p) => Object.keys(p).length === fields) &&
    distinct(
      value.map((p) => p.island),
      ids,
    );
  const temples = world.islands.filter((i) => hasTemple(world, i.id)).map((i) => i.id);
  if (!distinct(burned, temples)) return "burned";
  if (
    altar !== null &&
    (!oneOf(altar, temples) ||
      firstLanding(game as unknown as Game)?.id !== altar ||
      game.meeting ||
      game.battle ||
      game.tale)
  )
    return "altar";
  const pits = world.sites.filter((s) => s.kind === "bitumen");
  if (
    pits.length !== burned.length ||
    !distinct(
      pits.map((s) => s.island),
      burned,
    ) ||
    pits.some((s) => s.home || world.islands.find((i) => i.id === s.island)?.region !== s.region)
  )
    return "bitumen";
  if (!entries(problems, 4)) return "problems";
  const names: string[] = [];
  for (const sea of SEA_CLAIMS)
    if (sea.gifts && (game as unknown as Game).seas?.[sea.sea]) names.push(...sea.gifts);
  const declared = (id: unknown) =>
    typeof id === "number" && !!unfinished(game as unknown as Game, id);
  for (const { island, step, since, claimed } of problems) {
    const story = stories.get(island as number);
    if (
      !story ||
      !("steps" in story) ||
      !count(since, tick) ||
      !flag(claimed) ||
      (island === home && claimed) ||
      (step !== null && !count(step, story.steps.length - 1)) ||
      (island !== home &&
        !claimed &&
        (step === null || (!declared(island) && holdings.some((h) => h.island === island))))
    )
      return "problem";
    if (temples.includes(island as number) && !burned.length) return "before the fire";
    for (const card of story.steps) {
      if ("aboard" in card) continue;
      if (card.pickup) names.push(card.pickup);
      for (const a of card.choices) names.push(...(a.give ?? []));
      if (story.steps[step as number] === card)
        for (const other of card.elsewhere ?? [])
          for (const a of other.choices) names.push(...(a.give ?? []));
    }
  }
  if (!distinct(things, names)) return "things";
  if (!entries(conflicts, 2)) return "conflicts";
  // A former chart can credit a host even before its conflict opens.
  const occupied = new Set<number>();
  const g = game as unknown as Game;
  for (const land of world.islands) {
    const sea = written(world, land.region);
    if (!sea?.conflict || sea.all || sea.conflict.island !== land.name) continue;
    if (
      (g.seas && sea.conflict.occupied?.(g, land.id)) ||
      (!sea.conflict.occupied &&
        sea.former &&
        sea.chart &&
        g.seas?.[sea.sea]?.facts?.priorHost === land.id)
    )
      occupied.add(land.id);
  }
  const king = conflicts.find((c) => temples.includes(c.island as number));
  if (burned.length > 1 && king?.result !== "burned") return "temples";
  if (king?.result === "kept") {
    if (burned.length !== 1 || !oneOf(rites, ["travellers", "prisoners"])) return "sacrifices";
  } else if (king?.result === null) {
    if (burned.length !== 1 || !oneOf(rites, [null, "offer", "victims"])) return "offer";
  } else if (
    rites !== null ||
    (king && (king.result !== "burned" || burned.length !== temples.length))
  )
    return "temples";
  for (const { island, result } of conflicts) {
    const land = world.islands.find((i) => i.id === island);
    const sea = land && written(world, land.region);
    const story = land && conflictAt(world, land);
    if (
      !story ||
      !sea ||
      (!sea.all && island === home) ||
      (result === null
        ? !sea.all &&
          !(story.force && !story.force.as) &&
          !occupied.has(land.id) &&
          !("steps" in (stories.get(land.id) ?? {})) &&
          holdings.some((h) => h.island === island)
        : king?.island !== island &&
          !story.choices.some((a) => (a.as ?? true) === result) &&
          !(story.force?.as === result && Array.isArray(forced) && forced.includes(island)) &&
          !(sea.button?.result === "works" && sea.button.as === result))
    )
      return "conflict";
  }
  const taken = [
    ...occupied,
    ...problems.filter((p) => p.claimed || declared(p.island)).map((p) => p.island),
    ...conflicts
      .filter((c) => {
        const story = stories.get(c.island as number);
        return (
          story &&
          !("steps" in story) &&
          (c.result !== null ||
            (story.force &&
              !story.force.as &&
              (holdings.some((h) => h.island === c.island) ||
                (Array.isArray(forced) && forced.includes(c.island)))))
        );
      })
      .map((c) => c.island),
  ];
  for (const ruler of world.islands) {
    if (!conflictAt(world, ruler)) continue;
    const sea = written(world, ruler.region);
    const others = world.islands.filter(
      (i) => i.region === ruler.region && (sea?.all || i !== ruler) && i.id !== home,
    );
    const opened = conflicts.some((c) => c.island === ruler.id);
    // Every written island keeps its claim history even if it has since been lost.
    if (opened && others.some((i) => stories.get(i.id) && !taken.includes(i.id)))
      return "early conflict";
    if (!opened && others.length && others.every((i) => holdings.some((h) => h.island === i.id)))
      return "missing conflict";
  }
  if (!distinct(forced, taken) || forced.includes(home)) return "force";
  for (const h of holdings) {
    if (
      stories.get(h.island) &&
      (!taken.includes(h.island) || (h.how === "force" && !forced.includes(h.island)))
    )
      return "claim";
  }
  return null;
}

/** At most one to a region, home's among them, and none open in the hub. */
function faultInOffices({ offices, holdings, world, home, tick }: Rec): Fault {
  if (!isRecord(offices)) return "offices";
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const outer = regions.filter((r) => r.ring !== "hub" && r.ring !== "stopover").map((r) => r.id);
  if (!distinct(offices.open, outer)) return "offices";
  if (offices.home !== null && !soon(offices.home, tick as number, BUILDINGS.office.days))
    return "offices";
  const places = (holdings as Rec[])
    .filter((h) => (h.buildings as unknown[]).includes("office") || isOffice(h.building))
    .map((h) => h.island);
  if (offices.home !== null) places.push(home);
  const where = places.map((id) => islands.find((i) => i.id === id)?.region);
  return new Set(where).size === where.length ? null : "offices";
}

const isOffice = (building: unknown): boolean => isRecord(building) && building.id === "office";

function faultInHolding(holding: Rec, now: number): Fault {
  const { stability, buildings, building, jobs, raid } = holding;
  if (!oneOf(holding.how, ["agreement", "outpost", "force"])) return "origins";
  if (![holding.since, holding.visited, holding.warned].every((t) => count(t, now))) return "dates";
  if (!soon(holding.quiet, now, STABILITY.nags)) return "dates";
  // The rest after a raid can be counted from when one that has yet to land does.
  const [, warning] = RAIDS.warning;
  if (!soon(holding.rested, now, REALM.voyage + RAIDS.rest)) return "dates";
  if (!goods(holding.stores)) return "stores";
  // The stage can be behind, and it can be at 0 for a while: it isn't lost until fairly warned.
  if (!upTo(stability, STABILITY.max) || !oneOf(holding.stage, STAGES)) return "stability";
  if (!count(holding.garrison, HEAPS)) return "garrison";
  if (!share(holding.meal) || !share(holding.making) || !flag(holding.saidHungry))
    return "supplies";
  if (!distinct(buildings, BUILDING_IDS)) return "buildings";
  const okBuilding = (b: unknown) =>
    isRecord(b) &&
    oneOf(b.id, BUILDING_IDS) &&
    !buildings.includes(b.id) &&
    soon(b.ready, now, BUILDINGS[b.id as BuildingId].days);
  if (building !== null && !okBuilding(building)) return "buildings";
  // An island's queue never has a level of home's on it, and only a workshop works to a recipe.
  if (!okQueue(jobs, buildings.includes("workshop"), null)) return "workshop";
  const okRaid = (r: unknown) =>
    isRecord(r) &&
    soon(r.lands, now, "by" in r ? REALM.voyage : warning) &&
    (!("by" in r) || oneOf(r.by, POWER_IDS)) &&
    upTo(r.strength, HORDE) &&
    r.strength > 0;
  return raid === null || okRaid(raid) ? null : "raid";
}

/** What the present fight is about: a held island being raided, or a claim by force. */
function faultInStake(game: Rec): Fault {
  const { stake, battle, boats, holdings, world } = game;
  // Whoever is sent to fight over an island is only about for as long as that fight.
  const sent = (boats as Rec[]).filter((b) => oneOf(b.kind, Object.values<BoatKind>(SENT)));
  if (stake === null) return sent.length === 0 ? null : "stake";
  if (!isRecord(stake) || battle === null) return "stake";
  const { fighters, stage } = battle as { fighters: Rec[]; stage: unknown };
  const [boat, ...more] = sent;
  if (more.length > 0) return "stake";
  // Once it is beaten the player may have seen to it already, with others still waiting their turn.
  const isSeenTo = stage === "spoils" && !fighters.some((f) => f.boat === boat?.id);
  if (!isSeenTo && !fighters.some((f) => boat && f.boat === boat.id)) return "stake";
  const on = (places: unknown) =>
    list(places, LIMITS.islands) && places.some((p) => p.island === stake.island);
  const held = on(holdings);
  const fits =
    (stake.what === "raid" && held) ||
    (stake.what === "assault" &&
      !held &&
      stake.island !== game.home &&
      islandIds(world as Rec).includes(stake.island) &&
      ((waysOnto(game as unknown as Game, stake.island as number).includes("force") &&
        !showOfArms(game as unknown as Game, stake.island as number)) ||
        !!challengeAt(game as unknown as Game, stake.island as number)));
  const theirs = !boat || boat.kind === SENT[stake.what as keyof typeof SENT];
  return fits && theirs ? null : "stake";
}

/** Anybody's ship. Other people's can be left with nobody aboard, after a bad enough fight. */
export function faultInShip(ship: unknown, fewest: 0 | 1, sunk = false): Fault {
  if (!isRecord(ship)) return "ship";
  const { kind } = ship;
  if (!oneOf(kind, HULL_IDS)) return "ship kind";
  if (!point(ship) || !num(ship.heading) || !num(ship.speed) || !num(ship.turn)) return "ship";
  if (
    ship.departure !== undefined &&
    !count(ship.departure, REGIONS.rings.reduce((n, r) => n + r.count, 0) + STOPOVERS.gaps.length)
  )
    return "departure";
  const { rounding } = ship;
  if (
    rounding !== undefined &&
    (!isRecord(rounding) ||
      !count(rounding.island) ||
      !oneOf(rounding.side, [-1, 1]) ||
      (rounding.bearing !== undefined && !num(rounding.bearing, Math.PI)))
  )
    return "ship orders";
  if (!oneOf(ship.rudder, [-1, 0, 1]) || !oneOf(ship.sail, [0, 1, 2])) return "ship orders";
  if (!flag(ship.anchored) || !(ship.aground === null || count(ship.aground))) return "ship status";
  if (!upTo(ship.hull, HULL.max) || (ship.hull === 0) !== sunk) return "hull";
  if (!upTo(ship.rig, RIG.max)) return "rig";
  const { drive, fire, charge } = ship;
  if (!oneOf(drive, DRIVE_IDS)) return "drive";
  if (!share(fire) || !share(charge)) return "fuel";
  if (!fittings(ship.gear, kind, drive)) return "gear";
  if (!count(ship.hands, recordedHands(ship as unknown as Ship)) || ship.hands < fewest)
    return "crew";
  if (!flag(ship.hungry) || !share(ship.meal)) return "crew";
  if (ship.clay !== undefined && (drive !== "sail" || !count(ship.clay, DUST.scrape) || !ship.clay))
    return "clay";
  if (ship.tarred !== undefined && ship.tarred !== true) return "tar";
  if (ship.bunkeredTimber !== undefined && !count(ship.bunkeredTimber, LOCAL.fuel)) return "cargo";
  if (!goods(ship.hold) || cargoWeight(ship as unknown as Ship) > mostAboard(kind)) return "cargo";
  if (!upTo(ship.xp, RICH)) return "crew's standing";
  return null;
}

/** No more of each than a hull has room for, whatever was allowed when they were fitted. */
function fittings(gear: unknown, kind: HullId, drive: DriveId): gear is Gear[] {
  if (!Array.isArray(gear) || !gear.every((g) => oneOf(g, FITTING_IDS))) return false;
  // A part of something isn't any use to a ship by itself.
  if (gear.some((id) => fittingOf(id).part)) return false;
  const fitted = { kind, drive, gear };
  return SLOTS.every((slot) => freeSlots(fitted, slot) >= 0);
}

function faultInFleet({ called, laidUp, locker, holdings, home, tick }: Rec): Fault {
  if (!text(called)) return "ship's name";
  if (!Array.isArray(locker) || locker.length > LIMITS.locker) return "locker";
  if (!locker.every((g) => oneOf(g, FITTING_IDS))) return "locker";
  if (!list(laidUp, LIMITS.fleet)) return "fleet";
  const places = [home, ...(holdings as Rec[]).map((h) => h.island)];
  for (const berthed of laidUp) {
    const ok =
      text(berthed.called) &&
      oneOf(berthed.island, places) &&
      oneOf(berthed.how, ["kept", "coming"]) &&
      soon(berthed.ready, tick as number, LIMITS.voyage);
    if (!ok) return "fleet";
    const fault = faultInShip(berthed.ship, 0);
    if (fault) return `a laid up ship's ${fault}`;
  }
  return null;
}

const okPerson = (p: unknown) =>
  isRecord(p) &&
  text(p.name) &&
  oneOf(p.role, ROLE_IDS) &&
  oneOf(p.trait, TRAIT_IDS) &&
  upTo(p.owed, 1000);

function faultInPeople({ people, ship }: Rec): Fault {
  if (!list(people, ROLE_IDS.length) || !people.every(okPerson)) return "people";
  const roles = people.map((p) => p.role);
  if (new Set(roles).size !== roles.length) return "people";
  return people.length <= ((ship as Rec).hands as number) ? null : "people";
}

/** The ids of every island, once `faultInLand` has passed them. */
const islandIds = (world: Rec) => (world.islands as Rec[]).map((i) => i.id);

/** Regions, islands and home. */
function faultInLand(world: unknown, home: unknown): Fault {
  if (!isRecord(world) || !Array.isArray(world.regions) || !Array.isArray(world.islands))
    return "world";
  const { regions, islands } = world;
  if (regions.length === 0 || regions.length > LIMITS.regions) return "world size";
  if (islands.length > LIMITS.islands) return "world size";
  const okRegion = (r: unknown, i: number) =>
    isRecord(r) &&
    r.id === i &&
    point(r) &&
    text(r.name) &&
    count(r.difficulty, DIFFICULTY.hub) &&
    oneOf(r.ring, ["hub", "inner", "deep", "rim", "stopover"]);
  if (!regions.every(okRegion)) return "regions";
  const okIsland = (i: unknown) =>
    isRecord(i) &&
    count(i.id) &&
    count(i.region, regions.length - 1) &&
    upTo(i.reach, DISC.radius) &&
    point(i, i.reach) &&
    text(i.name) &&
    flag(i.seen) &&
    Array.isArray(i.coast) &&
    i.coast.length === ISLANDS.coastPoints &&
    i.coast.every((r) => upTo(r, i.reach as number) && r > 0);
  if (!islands.every(okIsland)) return "islands";
  const ids = islandIds(world);
  if (new Set(ids).size !== ids.length || !ids.includes(home) || !ids.includes(world.home))
    return "home";
  return null;
}

/** Check sites and ports once the land is sound. */
const faultInPlaces = (game: Rec, world: Rec): Fault =>
  faultInSites(game, world) ?? faultInPorts(game, world);

function faultInWorld(game: Rec): Fault {
  const land = faultInLand(game.world, game.home);
  if (land) return land;
  const world = game.world as Rec;
  if (!count(game.region, (world.regions as Rec[]).length - 1)) return "region";
  return (
    faultInNames(world) ??
    faultInPlaces(game, world) ??
    faultInWind(world.wind) ??
    faultInOddities(game, world)
  );
}

/** Region themes and the names the crew gives places. */
function faultInNames(world: Rec): Fault {
  const { regions, islands } = world as { islands: Rec[]; regions: Rec[] };
  // Every region has a theme but the hub, which has none.
  const okTheme = (r: Rec) => (r.ring === "hub" ? r.theme === null : oneOf(r.theme, THEME_IDS));
  if (!regions.every(okTheme)) return "themes";
  // No two places share one, or the log couldn't say where anything happened.
  const places = [...regions, ...islands];
  const nicks = places.map((place) => place.nick);
  const named = nicks.every((n) => text(n) && n.length > 0);
  if (!named || new Set(nicks).size !== nicks.length) return "nicknames";
  // Nor is one what the chart calls a place, or two places would answer to the same name.
  const official = new Set(places.map((place) => place.name));
  return nicks.some((n) => official.has(n)) ? "nicknames" : null;
}

/** Landmarks, and what is in the water. */
function faultInOddities({ tick }: Rec, world: Rec): Fault {
  const { landmarks, hazards, relics, slack, regions } = world;
  if (!share(slack)) return "current";
  const ids = islandIds(world);
  const each = (of: Rec[], what: string) =>
    distinct(
      of.map((o) => o[what]),
      what === "id" ? MARK_IDS : ids,
    );
  if (!list(landmarks, MARK_IDS.length) || !landmarks.every((l) => flag(l.told)))
    return "landmarks";
  if (!each(landmarks, "id") || !each(landmarks, "island")) return "landmarks";
  const okPlace = (p: Rec, i: number) =>
    p.id === i && point(p) && flag(p.known) && count(p.region, (regions as Rec[]).length - 1);
  const okHazard = (h: Rec, i: number) =>
    okPlace(h, i) &&
    oneOf(h.kind, HAZARD_KINDS) &&
    upTo(h.reach, 5000) &&
    share(h.phase) &&
    flag(h.met) &&
    (h.known || !h.met) &&
    (h.held === null || upTo(h.held, 100));
  if (!list(hazards, LIMITS.oddities) || !hazards.every(okHazard)) return "hazards";
  // Fed more than once, one can have a while to go.
  const okRelic = (r: Rec, i: number) =>
    okPlace(r, i) &&
    oneOf(r.kind, RELIC_KINDS) &&
    num(r.toward) &&
    (r.until === null || soon(r.until, tick as number, 100));
  return list(relics, LIMITS.oddities) && relics.every(okRelic) ? null : "relics";
}

function faultInSites(game: Rec, world: Rec): Fault {
  const regions = world.regions as Rec[];
  const ids = new Set(islandIds(world));
  if (!list(world.sites, LIMITS.sites)) return "sites";
  const okSite = (s: Rec, i: number) =>
    s.id === i &&
    point(s) &&
    oneOf(s.kind, SITE_KIND_IDS) &&
    count(s.region, regions.length - 1) &&
    regions[s.region]?.ring !== "hub" &&
    (s.island === null || ids.has(s.island)) &&
    upTo(s.max, 1000) &&
    upTo(s.stock, s.max) &&
    share(s.unease) &&
    (s.shutUntil === null || soon(s.shutUntil, game.tick as number, UNEASE.shut)) &&
    flag(s.known) &&
    flag(s.home);
  if (!world.sites.every(okSite)) return "sites";
  return faultInHomeSites(
    world.sites,
    (world.islands as Rec[]).find((i) => i.id === game.home),
  );
}

/**
 * Home's own sites: on its island, or as far off it as the shoal lies and no farther, of the kinds
 * home has and no two of a kind, charted from the start, and never uneasy or shut. Nothing else is
 * on the home island. A planet stripped of some or all of them can still be played, so that much is
 * let in. How much they hold depends on home's level: see `faultInHomeStock`.
 */
function faultInHomeSites(sites: Rec[], home: Rec | undefined): Fault {
  const own = sites.filter((s) => s.home);
  /** No farther from home's middle than its coast gets, and the shoal that and its distance off. */
  const okPlace = (s: Rec) =>
    home !== undefined &&
    dist(s as unknown as Vec, home as unknown as Vec) <=
      (home.reach as number) + (s.island === null ? SITES.homeOff : 0) + SLACK;
  const okOwn = (s: Rec) =>
    s.region === home?.region &&
    s.island === (s.kind === SITES.homeSea ? null : home?.id) &&
    okPlace(s) &&
    s.known === true &&
    s.unease === 0 &&
    s.shutUntil === null;
  const kinds: readonly SiteKind[] = [...SITES.homeLand, "coal", SITES.homeSea];
  const each = distinct(
    own.map((s) => s.kind),
    kinds,
  );
  const others = sites.every((s) => s.home || s.island !== home?.id);
  return each && own.every(okOwn) && others ? null : "home's sites";
}

function faultInPorts(game: Rec, world: Rec): Fault {
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const free = islands
    .filter((i) => i.id !== game.home && regions[i.region as number]?.ring !== "hub")
    .map((i) => i.id);
  if (!list(world.ports, LIMITS.islands)) return "ports";
  const { ports } = world;
  // Each at most once, or there would be two harbours to be in at the same time.
  if (
    !distinct(
      ports.map((p) => p.island),
      free,
    )
  )
    return "ports";
  const okBerth = (b: unknown) =>
    isRecord(b) &&
    (b.person === null || okPerson(b.person)) &&
    soon(b.until, game.tick as number, PEOPLE.stays * 2);
  const okBridge = (b: unknown) =>
    isRecord(b) &&
    (b.captain === null || okApplicant(b.captain)) &&
    soon(b.until, game.tick as number, CAPTAINS.stays * 2);
  const okPort = ({ makes, lacks, stock, usual, goodwill, ...rest }: Rec) =>
    (!("berth" in rest) || okBerth(rest.berth)) &&
    (!("bridge" in rest) || okBridge(rest.bridge)) &&
    (!("news" in rest) || okNews(rest.news, game.tick as number)) &&
    num(goodwill, CLAIM.most) &&
    distinct(makes, GOOD_IDS) &&
    distinct(lacks, GOOD_IDS) &&
    !makes.some((g) => lacks.includes(g)) &&
    goods(stock) &&
    goods(usual) &&
    // Prices divide by the usual stock. The priests and Bev sell separately.
    GOOD_IDS.every((id) =>
      id === "bitumen" || id === "longBox"
        ? !makes.includes(id) && !lacks.includes(id) && usual[id] === 0 && stock[id] === 0
        : usual[id] > 0 || (id === "oil" && stock[id] === 0),
    );
  return ports.every(okPort) ? null : "ports";
}

/** What a port's prices are moved by. It has to be about a good that such news could be about. */
function okNews(news: unknown, now: number): boolean {
  if (!isRecord(news) || !oneOf(news.what, NEWS_IDS)) return false;
  const { goods: about, times, days } = NEWS[news.what as NewsId];
  return (
    oneOf<unknown>(news.good, about) &&
    num(news.times) &&
    news.times >= times[0] &&
    news.times <= times[1] &&
    soon(news.until, now, days[1])
  );
}

function faultInWind(wind: unknown): Fault {
  if (!isRecord(wind) || !num(wind.heading) || !Array.isArray(wind.phases)) return "wind";
  return wind.phases.length === 4 && wind.phases.every((p) => num(p)) ? null : "wind";
}

/** What says which kind of thing an item on a queue is, and what else only that kind has. */
const JOB_KEYS = { recipe: ["left"], hull: ["called"], drive: ["for"], level: [] } as const;
const JOB_KINDS = Object.keys(JOB_KEYS) as (keyof typeof JOB_KEYS)[];

/**
 * Something on a queue: to be made, or made and not put down yet. It is one kind of thing, a
 * recipe, a hull, a drive or a level of home's, with nothing of another kind's: the queue goes by
 * whichever it finds first. None has more work left in it than it takes in all. A hull or a level has
 * some left, because finishing the work is what launches the one and reaches the other. What a recipe
 * made can rest on a queue, waiting for room, and so can a drive, waiting for its ship.
 */
function okJob(job: unknown, hasWorkshop: boolean, step: number | null): boolean {
  if (!isRecord(job)) return false;
  const [kind, ...more] = JOB_KINDS.filter((k) => k in job);
  if (!kind || more.length > 0) return false;
  const others = JOB_KINDS.filter((k) => k !== kind).flatMap((k) => JOB_KEYS[k]);
  if (others.some((key) => key in job)) return false;
  const within = (days: number) => count(job.ticks, ticksIn(days));
  if (kind === "hull")
    return (
      oneOf(job.hull, HULL_IDS) &&
      text(job.called) &&
      within(HULLS[job.hull].days) &&
      job.ticks !== 0
    );
  if (kind === "drive")
    return (
      oneOf(job.drive, REFIT_IDS) &&
      text(job.for) &&
      job.for !== "" &&
      within(REFITS[job.drive as DriveId].days)
    );
  if (kind === "level") {
    const level = HARBOUR_LEVELS[(job.level as number) - 1];
    return job.level === step && level !== undefined && within(level.days) && job.ticks !== 0;
  }
  if (!hasWorkshop || !oneOf(job.recipe, RECIPE_IDS)) return false;
  const { days, makes }: Recipe = RECIPES[job.recipe as RecipeId];
  const most = "good" in makes ? makes.amount : 0;
  const okLeft = !("left" in job) || (job.ticks === 0 && count(job.left, most) && job.left > 0);
  return okLeft && within(days);
}

/** A queue. `step` is the level of home's that could be on it: there is never more than the one. */
function okQueue(jobs: unknown, hasWorkshop: boolean, step: number | null): boolean {
  if (!list(jobs, LIMITS.queue)) return false;
  for (const only of ["level", "drive"])
    if (jobs.filter((job) => isRecord(job) && only in job).length > 1) return false;
  return jobs.every((job) => okJob(job, hasWorkshop, step));
}

/** The queue at home, and the site being worked. */
function faultInJobs({ jobs, harbour, work, ship, world }: Rec): Fault {
  // The harbour has passed, so its level is a number.
  if (!okQueue(jobs, true, ((harbour as Rec).level as number) + 1)) return "workshop";
  const sites = (world as Rec).sites as Vec[];
  const at = ship as unknown as Vec & { anchored: boolean };
  const okWork = (w: unknown) =>
    isRecord(w) &&
    share(w.progress) &&
    count(w.site, sites.length - 1) &&
    at.anchored &&
    dist(sites[w.site] as Vec, at) <= SITES.reach;
  return work === null || okWork(work) ? null : "work";
}

function faultInTrades({ trades, world, home, tick }: Rec): Fault {
  if (!list(trades, UNEASE.most)) return "trades";
  if (
    !distinct(
      trades.map((t) => t.id),
      TRADE_IDS,
    )
  )
    return "trades";
  const away = islandIds(world as Rec).filter((id) => id !== home);
  // Each has the way out that its kind has, and only that, or it would never end.
  const okTrade = (t: Rec) => {
    const { ending }: Trade = TRADES[t.id as TradeId];
    const okUntil =
      ending.how === "wait" ? soon(t.until, tick as number, ending.days) : t.until === null;
    const okTo = ending.how === "deliver" ? oneOf(t.to, away) : t.to === null;
    return okUntil && okTo;
  };
  return trades.every(okTrade) ? null : "trades";
}

/** Whether this boat has gone down in the present fight. It is only forgotten when that is over. */
const isSunk = (battle: unknown, id: unknown) =>
  isRecord(battle) &&
  list(battle.fighters, LIMITS.fighters) &&
  battle.fighters.some((f) => f.boat === id && f.out === "sunk");

function faultInBoats(game: Rec): Fault {
  const { boats, nextBoat, quiet, tick, world, battle, fleets, captains } = game;
  // One for each captain at most, and never somebody else's as well.
  const okCaptain = ({ id, captain, ...rest }: Rec) =>
    Array.isArray(captains) &&
    captains.some((c) => isRecord(c) && c.id === captain) &&
    !("flag" in rest) &&
    !("fleet" in rest) &&
    !(boats as Rec[]).some((b) => b.captain === captain && b.id !== id);
  // One for each fleet at most, under its own flag.
  const okFleet = ({ id, fleet, flag }: Rec) =>
    Array.isArray(fleets) &&
    fleets.some((f) => isRecord(f) && f.id === fleet && f.by === flag) &&
    !(boats as Rec[]).some((b) => b.fleet === fleet && b.id !== id);
  if (!soon(quiet, tick as number, TRAFFIC.quiet)) return "boats";
  if (!count(nextBoat, RICH) || !list(boats, LIMITS.boats)) return "boats";
  if (new Set(boats.map((b) => b.id)).size !== boats.length) return "boats";
  const ids = islandIds(world as Rec);
  const okBound = (b: unknown) =>
    isRecord(b) && point(b) && (b.island === null || oneOf(b.island, ids));
  const okBoat = (b: Rec) =>
    count(b.id) &&
    b.id < nextBoat &&
    oneOf(b.kind, BOAT_KINDS) &&
    text(b.name) &&
    count(b.coin, RICH) &&
    (b.bound === null || okBound(b.bound)) &&
    oneOf(b.mood, ["sailing", "chasing", "fleeing"]) &&
    count(b.shy, 2 * AGES) &&
    (!("flag" in b) || oneOf(b.flag, POWER_IDS)) &&
    (!("fleet" in b) || okFleet(b)) &&
    (!("captain" in b) || okCaptain(b)) &&
    // The one it follows can have been lost since it last looked.
    (!("lead" in b) || (b.kind === "pirate" && count(b.lead) && b.lead < nextBoat));
  for (const boat of boats) {
    if (!okBoat(boat)) return "boats";
    const fault = faultInShip(boat.ship, 0, isSunk(battle, boat.id));
    if (fault) return `another boat's ${fault}`;
    if (
      boat.kind === "gatherer" &&
      ("flag" in boat ||
        "captain" in boat ||
        // One can be just over the border until the boats are next looked over.
        settledGamesh(game as unknown as Game))
    )
      return "gatherer boat";
    // Only the player's crews learn anything, and captains are the player's.
    if (!("captain" in boat) && (boat.ship as Rec).xp !== 0)
      return "another boat's crew's standing";
  }
  return null;
}

/** Whether a boat of this id is about. */
const isAbout = (boats: unknown, id: unknown) => (boats as Rec[]).some((b) => b.id === id);

function faultInMeeting({ meeting, battle, boats, captains }: Rec): Fault {
  if (meeting === null) return null;
  const ok =
    isRecord(meeting) &&
    battle === null &&
    isAbout(boats, meeting.boat) &&
    (meeting.via === undefined ||
      (meeting.by === "you" &&
        meeting.toll === null &&
        Array.isArray(captains) &&
        captains.some((c) => isRecord(c) && c.id === meeting.via))) &&
    oneOf(meeting.by, ["you", "them"]) &&
    (meeting.toll === null || count(meeting.toll, RICH)) &&
    flag(meeting.talked) &&
    flag(meeting.demanded);
  return ok ? null : "meeting";
}

const facing = (v: unknown) => oneOf(v, FACINGS);
const hex = (v: unknown): v is Rec =>
  isRecord(v) &&
  num(v.q, FIELD.radius) &&
  num(v.r, FIELD.radius) &&
  Number.isInteger(v.q) &&
  Number.isInteger(v.r) &&
  hexDistance(v as unknown as Hex, { q: 0, r: 0 }) <= FIELD.radius;

function faultInBattle({ battle, boats, ship, seas }: Rec): Fault {
  if (battle === null) return null;
  if (!isRecord(battle)) return "battle";
  const { land, wind, drift, fighters, turn, round, stage, log, works } = battle;
  if (!list(land, 3 * FIELD.radius * (FIELD.radius + 1) + 1) || !land.every(hex))
    return "battle land";
  if (!isRecord(wind) || !facing(wind.to) || !share(wind.strength)) return "battle wind";
  const okDrift = (d: unknown) =>
    isRecord(d) && facing(d.to) && count(d.every, 1000) && d.every > 0;
  if (drift !== null && !okDrift(drift)) return "battle drift";
  const okWorks = (w: unknown) =>
    isRecord(w) && hex(w.at) && count(w.needs, 100) && upTo(w.done, w.needs) && count(w.done);
  if ("works" in battle && !okWorks(works)) return "battle works";

  if (!list(fighters, LIMITS.fighters) || fighters.length < 2) return "fighters";
  const [first, ...others] = fighters as [Rec, ...Rec[]];
  if (first.boat !== null || first.side !== "you") return "fighters";
  if (new Set(others.map((f) => f.boat)).size !== others.length) return "fighters";
  if (!others.every((f) => isAbout(boats, f.boat))) return "fighters";
  const shipOf = (f: Rec) =>
    (f.boat === null ? ship : (boats as Rec[]).find((b) => b.id === f.boat)?.ship) as Rec;
  const isCaptains = (f: Rec) =>
    (boats as Rec[]).some((b) => b.id === f.boat && b.captain !== undefined);
  const okFighter = (f: Rec) =>
    oneOf(f.side, ["you", "them"]) &&
    hex(f.at) &&
    facing(f.facing) &&
    upTo(f.most, 100) &&
    upTo(f.moves, f.most) &&
    flag(f.acted) &&
    oneOf(f.target, ["ship", "rig", "hold"]) &&
    (!("enemy" in f) ||
      (count(f.enemy, fighters.length - 1) && fighters[f.enemy]?.side !== f.side)) &&
    flag(f.braced) &&
    count(
      f.began,
      mostHands(shipOf(f) as unknown as Ship) +
        Number(f.side === "you" && isRecord(seas) && !!seas[ASYLUM]),
    ) &&
    oneOf(f.out, ["struck", "fled", "sunk", null]) &&
    (!("alone" in f) || (f.alone === true && isCaptains(f)));
  if (!fighters.every(okFighter)) return "fighters";
  // On the player's side is the player, and otherwise only captains, who are never on the other.
  if (!others.every((f) => (f.side === "you") === isCaptains(f))) return "fighters";
  const onSide = (side: string) => fighters.filter((f) => f.side === side).length;
  if (onSide("you") > COMPANY.side || onSide("them") > COMPANY.side) return "fighters";

  if (!count(turn, fighters.length - 1)) return "battle turn";
  if (!count(round, 10_000)) return "battle round";
  // Somebody has to be able to end it.
  const left = (side: string) => fighters.some((f) => f.side === side && f.out === null);
  const beaten = fighters.some((f) => f.side === "them" && f.out === "struck");
  const okStage =
    stage === "fight"
      ? first.out === null && left("them") && fighters[turn]?.out === null
      : stage === "spoils" && first.out === null && beaten && !left("them");
  if (!okStage) return "battle stage";
  if (!list(log, LIMITS.log) || !log.every((n) => okNote(n, fighters.length))) return "battle log";
  return null;
}

/** Each kind of note, and what the rest of it must be. */
function okNote(note: Rec, fighters: number): boolean {
  const who = (v: unknown) => count(v, fighters - 1);
  const amount = (v: unknown) => upTo(v, 1000);
  if (note.what === "round") return count(note.round, 10_000);
  if (!who(note.who)) return false;
  switch (note.what) {
    case "moved":
      return hex(note.from) && hex(note.to) && facing(note.facing);
    case "turned":
      return facing(note.facing);
    case "drifted":
    case "pushed":
      return hex(note.from) && hex(note.to);
    case "tended":
      return count(note.done, 100) && count(note.needs, 100);
    case "fired":
      return (
        who(note.at) &&
        oneOf(note.aim, ["hull", "rig", "crew"]) &&
        (!("by" in note) || oneOf(note.by, ["muskets", "guns", "chaser"])) &&
        (!("felled" in note) || amount(note.felled)) &&
        [note.shots, note.hits, note.lost].every(amount)
      );
    case "mended":
      return oneOf(note.part, ["hull", "rig"]) && amount(note.by);
    case "boarded":
      return who(note.at) && flag(note.won) && [note.lost, note.felled].every(amount);
    case "braced":
    case "struck":
    case "sank":
    case "fled":
      return true;
    default:
      return false;
  }
}

function faultInPowers(game: Rec): Fault {
  const { powers, world, tick } = game;
  if (!list(powers, POWER_IDS.length) || powers.length !== POWER_IDS.length) return "powers";
  const now = tick as number;
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const places = islands
    .filter((i) => regions[i.region as number]?.ring !== "hub" && i.id !== game.home)
    .map((i) => i.id);
  const wars = powers.map((p) => p.wars);
  // It takes two.
  const atWar = (a: number, b: number) =>
    Array.isArray(wars[a]) && (wars[a] as unknown[]).includes(POWER_IDS[b]);
  const okPower = (p: Rec, i: number) =>
    p.id === POWER_IDS[i] &&
    count(p.coin, RICH) &&
    (p.seat === null || oneOf(p.seat, places)) &&
    num(p.view, VIEW.most) &&
    isRecord(p.toward) &&
    Object.keys(p.toward).length === POWER_IDS.length &&
    POWER_IDS.every((id) => num((p.toward as Rec)[id], VIEW.most)) &&
    distinct(
      p.wars,
      POWER_IDS.filter((id) => id !== p.id),
    ) &&
    POWER_IDS.every((_, other) => atWar(i, other) === atWar(other, i)) &&
    okTerms(p.terms, now) &&
    (p.wants === null ||
      (isRecord(p.terms) && p.terms.kind !== "unaware" && okDemand(p.wants, now))) &&
    soon(p.thinks, now, 1) &&
    soon(p.hears, now, TREATY.sore);
  if (!powers.every(okPower)) return "powers";
  return faultInDomains(game, places) ?? faultInFleets(game, places);
}

function okTerms(terms: unknown, now: number): boolean {
  if (!isRecord(terms) || !oneOf(terms.kind, TERMS)) return false;
  const okUntil =
    terms.kind === "truce" ? soon(terms.until, now, TREATY.truce) : terms.until === null;
  const okTribute = (t: unknown) =>
    isRecord(t) &&
    oneOf(t.by, ["you", "them"]) &&
    count(t.coin, TREATY.most) &&
    t.coin > 0 &&
    soon(t.until, now, TREATY.tribute);
  // Nobody pays somebody they are fighting.
  return (
    okUntil &&
    (terms.tribute === null ||
      (terms.kind !== "unaware" && terms.kind !== "war" && okTribute(terms.tribute)))
  );
}

const okDemand = (wants: unknown, now: number) =>
  isRecord(wants) &&
  oneOf(wants.what, ["tribute", "truce", "pact"]) &&
  count(wants.coin, TREATY.most) &&
  wants.coin > 0 === (wants.what === "tribute") &&
  soon(wants.until, now, TREATY.waits);

function faultInDomains({ domains, holdings, tick }: Rec, places: unknown[]): Fault {
  if (!list(domains, LIMITS.islands)) return "domains";
  const held = (holdings as Rec[]).map((h) => h.island);
  const each = distinct(
    domains.map((d) => d.island),
    places.filter((id) => !held.includes(id)),
  );
  const okDomain = (d: Rec) =>
    oneOf(d.by, POWER_IDS) && upTo(d.strength, HORDE) && count(d.since, tick as number);
  return each && domains.every(okDomain) ? null : "domains";
}

/** Fleets, and the raids that some of them are. */
function faultInFleets(game: Rec, places: unknown[]): Fault {
  const { fleets, nextFleet, tick } = game;
  if (!count(nextFleet, RICH) || !list(fleets, LIMITS.fleets)) return "fleets";
  if (new Set(fleets.map((f) => f.id)).size !== fleets.length) return "fleets";
  // They can be bound for the player's home to trade, but never to take it.
  const ports = [...places, game.home];
  const okFleet = (f: Rec) =>
    count(f.id) &&
    f.id < nextFleet &&
    oneOf(f.by, POWER_IDS) &&
    oneOf(f.why, ERRANDS) &&
    upTo(f.strength, HORDE) &&
    f.strength > 0 &&
    oneOf(f.from, ports) &&
    oneOf(f.to, f.why === "trade" || f.why === "patrol" ? ports : places) &&
    (!("robbed" in f) || flag(f.robbed)) &&
    count(f.left, tick as number) &&
    soon(f.lands, tick as number, REALM.voyage);
  if (!fleets.every(okFleet)) return "fleets";
  // A power's raid on the player is a fleet on its way there, and the other way round.
  const holdings = game.holdings as Rec[];
  const raids = holdings.flatMap(({ island, raid }) =>
    isRecord(raid) && "by" in raid ? [`${raid.by} ${island} ${raid.lands}`] : [],
  );
  const attacks = fleets
    .filter((f) => f.why === "attack" && holdings.some((h) => h.island === f.to))
    .map((f) => `${f.by as PowerId} ${f.to} ${f.lands}`);
  const same = raids.length === attacks.length && raids.every((r) => attacks.includes(r));
  return same ? null : "fleets";
}

const okApplicant = (c: unknown) => isRecord(c) && text(c.name) && oneOf(c.habit, HABIT_IDS);

function faultInCaptains(game: Rec): Fault {
  const { captains, nextCaptain, world, tick } = game;
  const { sites, islands: land } = world as { sites: Rec[]; islands: Rec[] };
  const okHarvest = (v: unknown) => {
    if (v === undefined) return true;
    if (!isRecord(v) || !share(v.progress) || !count(v.site, sites.length - 1)) return false;
    const site = sites[v.site];
    return site?.known === true && site.region === land.find((i) => i.id === game.home)?.region;
  };
  const okCourse = (v: unknown) =>
    v === undefined ||
    (isRecord(v) &&
      point(v) &&
      oneOf(v.speed, [1, 2]) &&
      okHarvest(v.harvest) &&
      (v.chase === undefined ||
        (count(v.chase, RICH) && v.harvest === undefined && v.arrived === undefined)) &&
      (v.arrived === undefined || v.arrived === true));
  if (!okCourse(game.course)) return "course";
  const now = tick as number;
  const { ports } = world as { ports: Rec[] };
  if (
    !distinct(
      game.visitedMarkets,
      ports.map((p) => p.island),
    )
  )
    return "market visits";
  const claims = game.claimedSkiffs ?? [];
  if (
    !Array.isArray(claims) ||
    new Set(claims).size !== claims.length ||
    !claims.every((id) => land.some((i) => i.id === id && id !== game.home))
  )
    return "claim history";
  const seas = (game as unknown as Game).seas;
  const guests = [seas?.[TENA]?.facts?.sarnai, seas?.[MUCH]?.facts?.distress].filter(
    (id) => typeof id === "number",
  );
  if (!count(nextCaptain, RICH) || !list(captains, CAPTAINS.most + claims.length + guests.length))
    return "captains";
  const locals = captains.filter((c) => c.islander === true);
  if (
    captains.filter((c) => !c.islander && !guests.some((id) => id === c.id)).length >
      CAPTAINS.most ||
    new Set(locals.map((c) => c.origin)).size !== locals.length
  )
    return "captains";
  if (new Set(captains.map((c) => c.id)).size !== captains.length) return "captains";
  if (captains.filter((c) => c.local).length > 1) return "captains";
  const islands = islandIds(world as Rec);
  const { regions } = world as { regions: Rec[] };
  const okLeg = (l: unknown, to: number, ship: unknown) => {
    if (
      !isRecord(l) ||
      !oneOf(l.from, islands) ||
      (l.rim !== undefined && l.rim !== true) ||
      (l.loaded !== undefined && !oneOf(l.loaded, islands)) ||
      !count(l.left, now) ||
      !count(l.lands, AGES) ||
      l.lands < l.left
    )
      return false;
    if (l.pace === undefined) return soon(l.lands, now, REALM.voyage);
    // A damaged ship going round the ocean may need longer than a power's
    // fleet. Check its actual voyage at the pace it made when it left.
    if (!num(l.pace, RICH) || l.pace <= 0 || faultInShip(ship, 1) !== null) return false;
    const route = [
      game as unknown as Game,
      l.from as number,
      to,
      l.rim ? "deep" : accessOf(ship as Ship),
    ] as const;
    // The saved dates still govern position and landfall after the route is tuned.
    const expected = Math.max(2 * TRAFFIC.think, ticksIn(wayTo(...route) / l.pace));
    const duration = l.lands - l.left;
    if (duration > expected * CAPTAINS.routeTolerance)
      return duration === ticksIn(oldWayTo(...route) / l.pace);
    return duration >= expected / CAPTAINS.routeTolerance;
  };
  const okOrder = (o: unknown) => {
    if (!isRecord(o)) return false;
    if (o.kind === "supply") return validRun(game as unknown as Game, o as unknown as Supply, true);
    if (o.kind === "patrol") return count(o.region, regions.length - 1);
    return o.kind === "escort" || (o.kind === "raid" && oneOf(o.on, POWER_IDS));
  };
  const okOffer = (o: unknown) =>
    isRecord(o) &&
    oneOf(o.by, POWER_IDS) &&
    count(o.coin, RICH) &&
    soon(o.until, now, LOYALTY.notice);
  for (const c of captains) {
    const ok =
      okApplicant(c) &&
      c.pickups === undefined &&
      (c.islander === undefined || (c.islander === true && claims.includes(c.origin))) &&
      (c.local === undefined || c.local === true) &&
      okCourse(c.course) &&
      (c.course === undefined ||
        (isRecord(c.course) &&
          c.leg === null &&
          (c.course.from === undefined || oneOf(c.course.from, islands)) &&
          (game.boats as Rec[]).some((b) => b.captain === c.id))) &&
      c.after === undefined &&
      count(c.id) &&
      c.id < nextCaptain &&
      text(c.called) &&
      upTo(c.loyalty, LOYALTY.most) &&
      upTo(c.owed, 1000) &&
      oneOf(c.island, islands) &&
      soon(c.ready, now, REALM.voyage) &&
      (c.putBack === undefined || c.putBack === true) &&
      (c.leg === null || okLeg(c.leg, c.island as number, c.ship)) &&
      (c.order === null || okOrder(c.order)) &&
      (c.offer === null || okOffer(c.offer));
    if (!ok) return "captains";
    const fault = faultInShip(c.ship, 1);
    if (fault) return `a captain's ${fault}`;
  }
  return null;
}

function faultInHub({ hub, battle, boats, tick }: Rec): Fault {
  const now = tick as number;
  if (!isRecord(hub)) return "hub";
  const { stage, answer, settled, fight } = hub;
  const over = stage === "settled";
  const ok =
    oneOf(stage, ["sealed", "open", "asking", "settled"]) &&
    soon(hub.ready, now, CONTEST.reseals) &&
    flag(hub.cleared) &&
    count(hub.tries, RICH) &&
    (fight === null ||
      (battle !== null && stage === "open" && oneOf(fight, ["rivals", "machine"]))) &&
    (over ? oneOf(answer, ANSWER_IDS) && count(settled, now) : answer === null && settled === null);
  if (!ok) return "hub";
  // The machine is in the fight that is about it, and in no other. So are the wardens, and nobody else.
  if (isRecord(battle) && "works" in battle !== (fight === "machine")) return "hub";
  const built = (boats as Rec[]).filter((b) => b.kind === "warden").map((b) => b.id);
  const against =
    fight === "machine" ? ((battle as Rec).fighters as Rec[]).filter((f) => f.side === "them") : [];
  const fits = against.length === built.length && against.every((f) => built.includes(f.boat));
  return fits ? null : "hub";
}

/** As far out as a beast can be before it is lost sight of, which is looked into now and then. */
const BEYOND = DISC.radius + RIM_SEA.forgotten + 200;

function faultInBeasts({ beasts, nextBeast, tick, world }: Rec): Fault {
  if (!count(nextBeast, RICH) || !list(beasts, LIMITS.beasts)) return "beasts";
  // There is never more than one of a kind.
  for (const what of ["id", "kind"])
    if (new Set(beasts.map((b) => b[what])).size !== beasts.length) return "beasts";
  // An island for the day is worked at the last site in the list, which goes when it does.
  const { sites } = world as { sites: Rec[] };
  const last = sites.at(-1);
  const isOnSite = (b: Rec) =>
    last !== undefined && b.site === last.id && b.x === last.x && b.y === last.y;
  const okBeast = (b: Rec) =>
    count(b.id) &&
    b.id < nextBeast &&
    oneOf(b.kind, BEAST_KINDS) &&
    // One that is leaving goes wherever the ship isn't, over the edge if need be.
    num(b.x, BEYOND) &&
    num(b.y, BEYOND) &&
    Math.hypot(b.x, b.y) <= BEYOND &&
    num(b.heading) &&
    soon(b.until, tick as number, 30) &&
    flag(b.known) &&
    soon(b.next, tick as number, 30) &&
    count(b.had, HEAPS) &&
    (b.kind === "visitor" ? isOnSite(b) : b.site === null);
  return beasts.every(okBeast) ? null : "beasts";
}

/** As far out as weather can be before it is gone: well over the edge, and out of everybody's way. */
const ABROAD = DISC.radius + SKY.widest * 2;

function faultInSky({ sky, tick, world }: Rec): Fault {
  if (!isRecord(sky) || !isRecord(sky.rng) || !count(sky.rng.s)) return "sky";
  const { next, systems, brews, took } = sky;
  if (!count(next, RICH) || !list(systems, SKY.most) || !count(brews, AGES)) return "sky";
  // What it has taken off a ship that is mended all the while has no end to it.
  if (took !== null && !(isRecord(took) && upTo(took.rig, HEAPS) && upTo(took.hull, HEAPS)))
    return "sky";
  if (new Set(systems.map((s) => s.id)).size !== systems.length) return "weather";
  const okSystem = (s: Rec) =>
    count(s.id) &&
    s.id < next &&
    oneOf(s.kind, WEATHER_KINDS) &&
    count(s.strength, s.kind === "cloud" ? 1 : SKY.strengths) &&
    s.strength >= 1 &&
    num(s.x, ABROAD) &&
    num(s.y, ABROAD) &&
    (s.dust === undefined ||
      (s.dust === true &&
        s.kind === "storm" &&
        inUr(world as Game["world"], s as unknown as Vec))) &&
    upTo(s.reach, SKY.widest) &&
    count(s.since, tick as number) &&
    count(s.until, (s.since as number) + ticksIn(SKY.lasts)) &&
    s.until > s.since &&
    flag(s.told) &&
    !(s.told && s.kind === "cloud") &&
    // Nobody can have been under it for longer than it has been there, and cloud teaches nothing.
    ((s.ridden === null && s.kind === "storm") ||
      count(s.ridden, s.kind === "cloud" ? 0 : (tick as number) - (s.since as number)));
  return systems.every(okSystem) ? null : "weather";
}

/** The card that is up. A landmark's is only up at that landmark, before it has been told. An event's needs whoever it names. */
function faultInTale({ tale, meeting, battle, world, captains, people }: Rec): Fault {
  if (tale === null) return null;
  const { landmarks } = world as { landmarks: Rec[] };
  const ok =
    isRecord(tale) &&
    meeting === null &&
    battle === null &&
    (isEventWith(tale.id, captains as Rec[], people as Rec[]) ||
      landmarks.some((l) => l.id === tale.id && !l.told));
  return ok ? null : "tale";
}

/** Whether it is an event, and everybody in its words is there to be called by name. */
function isEventWith(id: unknown, captains: readonly Rec[], people: readonly Rec[]): boolean {
  if (!oneOf(id, EVENT_IDS)) return false;
  const { when }: Happening = EVENTS[id];
  const hasCaptain = !when?.captains || captains.length > 0;
  return hasCaptain && (!when?.role || people.some((p) => p.role === when.role));
}

/** What a choice is remembered as has to be something that one of them is. */
function okMark(id: string, as: unknown): boolean {
  const { choices }: Tale = EVENTS[id as EventId];
  return as === undefined || choices.some((c) => as === c.as || as === c.or?.as);
}

/** What has been told of what happens, when the next may, and what has been taught. */
function faultInEvents({ told, nextEvent, taught, tick }: Rec): Fault {
  const now = tick as number;
  const okTold =
    isRecord(told) &&
    distinct(Object.keys(told), EVENT_IDS) &&
    Object.entries(told).every(([id, t]) => isRecord(t) && count(t.at, now) && okMark(id, t.as));
  if (!okTold || !soon(nextEvent, now, 30)) return "events";
  return distinct(taught, LESSON_IDS) ? null : "lessons";
}

function faultInLocal(game: Rec): Fault {
  const { firstDrive, industry, wrecks, tick } = game;
  if (!flag(firstDrive)) return "first drive";
  const ours = [game.home, ...(game.holdings as Rec[]).map((h) => h.island)];
  const sites = (game.world as Rec).sites as Rec[];
  if (
    !list(industry, ours.length) ||
    !distinct(
      industry.map((w) => w.island),
      ours,
    )
  )
    return "industry";
  for (const { island, warehouses, collectors } of industry) {
    if (!count(warehouses, RICH) || !list(collectors, sites.length + PRODUCTS.length))
      return "industry";
    const islands = (game.world as Rec).islands as Rec[];
    const region = (id: unknown) => islands.find((i) => i.id === id)?.region;
    const allowed = region(island) === region(game.home) ? PRODUCTS : [];
    if (
      !distinct(
        collectors.filter((c) => "site" in c).map((c) => c.site),
        sites.filter((s) => s.known && s.island === island).map((s) => s.id),
      ) ||
      !distinct(
        collectors.filter((c) => "good" in c).map((c) => c.good),
        allowed,
      ) ||
      !collectors.every((c) => "site" in c !== "good" in c && soon(c.next, tick as number, 1))
    )
      return "collectors";
  }
  if (
    !list(wrecks, LOCAL.wreckLimit) ||
    new Set(wrecks.map((w) => w.id)).size !== wrecks.length ||
    !wrecks.every(
      (w) =>
        count(w.id, RICH) &&
        point(w) &&
        text(w.name) &&
        count(w.salvage, LOCAL.salvage) &&
        w.salvage > 0 &&
        soon(w.until, tick as number, LOCAL.wreckDays),
    )
  )
    return "wrecks";
  return null;
}
