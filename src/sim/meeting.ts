import { HAGGLE, TRAFFIC } from "../content/boats";
import { SEA_CLAIMS } from "../content/claiming";
import { GOODS, type Good } from "../content/goods";
import { LEVELS } from "../content/levels";
import { OPINION } from "../content/powers";
import { LOCAL } from "../content/reasonable";
import { notices } from "../content/seas/kopekiya";
import { rules as mourning } from "../content/seas/not-amused-words";
import { T, TENA } from "../content/seas/tena";
import { startBattle } from "./battle";
import {
  confront,
  encounterFight,
  hostile,
  isEnemy,
  isHunter,
  isShy,
  leaveBe,
  scatter,
} from "./boats";
import { fitsOn, roomFor, roomIn } from "./cargo";
import { boatOfCaptain, wasRobbed } from "./convoy";
import { offend } from "./dealings";
import { canGetTo } from "./deeps";
import { gain, levelOf } from "./experience";
import { hunting } from "./gatherers";
import { dist, type Vec } from "./geometry";
import { holdingOn } from "./holdings";
import { inPort } from "./port";
import { meet, powerOf } from "./powers";
import { reasonable } from "./reasonableSea";
import { next, pick } from "./rng";
import { effectiveSail } from "./sailing";
import { curse } from "./seas/join";
import { inspection } from "./seas/kopekiya-water";
import { comic } from "./seas/not-amused";
import {
  type Boat,
  boatById,
  type Captain,
  type Game,
  type GameEvent,
  isHeld,
  type PortNews,
  refuse,
} from "./state";
import { isArmed, strengthNow, strengthOf } from "./strength";
import { inUr } from "./temples";
import { type Island, islandById, regionAt } from "./world";

/** The meeting is over, and the other boat has had enough of the player for a while. A captain never has. */
function end(game: Game, boat: Boat): void {
  game.meeting = null;
  if (isCaptains(boat)) return;
  leaveBe(game, boat);
}

/** One of the player's own. There is nothing to ask of them that an order wouldn't do. */
const isCaptains = ({ captain }: Boat): boolean => captain !== undefined;

export function hail(game: Game, id: number, via?: Captain): GameEvent[] {
  if (isHeld(game) || (!via && inPort(game))) return refuse("engaged");
  const boat = boatById(game, id);
  const ship = via ? boatOfCaptain(game, via)?.ship : game.ship;
  if (!ship || dist(boat.ship, ship) > TRAFFIC.hail) return refuse("too-far");
  if (
    hostile(game, boat) &&
    (reasonable(game.world, ship) ||
      reasonable(game.world, boat.ship) ||
      reasonable(game.world, game.ship))
  )
    return refuse("home-border");
  if (
    boat.kind === "gatherer" &&
    (!hunting(game) || !inUr(game.world, ship) || !inUr(game.world, boat.ship))
  )
    return refuse("too-far");
  if (isShy(game, boat)) return refuse("shy");
  if (levelOf(game) < LOCAL.hailLevel && effectiveSail(game.world, ship) === 2)
    return refuse("slow-hail");
  if (boat.flag) meet(game, boat.flag);
  // It was coming to say something of its own.
  if (!via && boat.mood === "chasing" && isHunter(game, boat) && game.tick >= game.quiet)
    return confront(game, boat);
  game.meeting = {
    ...(via ? { via: via.id } : {}),
    boat: id,
    by: "you",
    toll: null,
    talked: false,
    demanded: false,
  };
  return [];
}

/**
 * What attacking a boat would cost, or robbing it, in the opinion of the power it sails for. Nothing in
 * a war, or if it is on its way to take an island of the player's: they can't have expected better.
 */
export function offenceOf(game: Game, boat: Boat, how: "attacked" | "robbed"): number {
  if (!boat.flag || powerOf(game, boat.flag).terms.kind === "war") return 0;
  const fleet = game.fleets.find((f) => f.id === boat.fleet);
  return fleet?.why === "attack" && holdingOn(game, fleet.to) ? 0 : OPINION[how];
}

/** Hold it against the player, if there is anything to hold. */
export function affront(game: Game, boat: Boat, how: "attacked" | "robbed"): void {
  const by = offenceOf(game, boat, how);
  if (boat.flag && by > 0) offend(game, boat.flag, by);
}

/** Hear of somewhere new, or what they are paying somewhere, or failing that, hear something. */
export function talk(game: Game): GameEvent[] {
  const { meeting } = game;
  if (meeting?.toll != null) {
    const boat = boatById(game, meeting.boat);
    const papers = inspection(game, boat);
    if (papers) {
      end(game, boat);
      return [{ type: "claim-log", text: game.gender === "neither" ? papers : notices.dismissed }];
    }
  }
  // Nobody makes conversation while waiting to be paid.
  if (!meeting || meeting.toll !== null || meeting.talked) return refuse("not-now");
  meeting.talked = true;
  const boat = boatById(game, meeting.boat);
  // They know what the player knows.
  if (isCaptains(boat)) return [{ type: "gossip" }];
  const news = tidingsFrom(game, boat);
  const island = news && next(game.rng) < HAGGLE.newsy ? null : hearOf(game);
  if (island) {
    island.seen = true;
    return [{ type: "rumour", island: island.id }];
  }
  if (!news) return [{ type: "gossip" }];
  islandById(game.world, news.island).seen = true;
  return [{ type: "gossip", news }];
}

/** Those of these places that the ship can get to. All of them, if it can't get to any. */
function withinReach<T extends Vec>(game: Game, places: readonly T[]): readonly T[] {
  const able = places.filter((at) => canGetTo(game, at));
  return able.length > 0 ? able : places;
}

/** News of a port near here, from a trader. */
function tidingsFrom(game: Game, boat: Boat): PortNews | null {
  if (boat.kind !== "trader") return null;
  const heard = game.world.ports.flatMap(({ island, news }) => {
    const { x, y } = islandById(game.world, island);
    const away = dist({ x, y }, game.ship);
    if (!news || away > HAGGLE.hearsay) return [];
    const { what, good, times } = news;
    return [{ x, y, away, news: { island, what, good, times } }];
  });
  const nearest = withinReach(game, heard)
    .toSorted((a, b) => a.away - b.away)
    .slice(0, HAGGLE.mentions);
  return nearest.length > 0 ? pick(game.rng, nearest).news : null;
}

/** An uncharted island near here: one the ship can get to, if there is one, and then one with something on it. */
function hearOf(game: Game): Island | null {
  const { world, ship } = game;
  const useful = new Set([...world.ports, ...world.sites].map((p) => p.island));
  const news = withinReach(
    game,
    world.islands.filter((i) => !i.seen && dist(i, ship) <= HAGGLE.hearsay),
  ).toSorted((a, b) => dist(a, ship) - dist(b, ship));
  const best = news.filter((i) => useful.has(i.id));
  const heard = (best.length > 0 ? best : news).slice(0, HAGGLE.mentions);
  return heard.length > 0 ? pick(game.rng, heard) : null;
}

/** Chance from 0 to 1 that the other boat hands over its coin rather than fight. */
export function demandOdds(game: Game): number {
  if (!game.meeting) throw new Error("there is nobody to demand anything of");
  const boat = boatById(game, game.meeting.boat);
  if (!isArmed(game.ship) || isCaptains(boat)) return 0;
  const feared =
    !SEA_CLAIMS.some((s) => s.honest?.(game)) &&
    game.seas[TENA]?.facts.ending === "conquered" &&
    regionAt(game.world, game.ship).name !== TENA;
  const ratio = (strengthNow(game) * (feared ? T.demand : 1)) / strengthOf(boat.ship);
  const odds = Math.max(0, Math.min(1, (ratio - HAGGLE.never) / (HAGGLE.sure - HAGGLE.never)));
  return comic(game) ? odds * mourning.demand : odds;
}

export function demand(game: Game): GameEvent[] {
  const { meeting } = game;
  if (!meeting || meeting.toll !== null || meeting.demanded) return refuse("not-now");
  const boat = boatById(game, meeting.boat);
  if (isCaptains(boat)) return refuse("not-now");
  if (!isArmed(game.ship)) return refuse("unarmed");
  meeting.demanded = true;
  if (next(game.rng) >= demandOdds(game)) return [{ type: "stood-up", boat: boat.id }];
  const { coin } = boat;
  game.coin += coin;
  boat.coin = 0;
  wasRobbed(game, boat);
  affront(game, boat, "robbed");
  end(game, boat);
  scatter(game);
  boat.mood = "fleeing";
  return [{ type: "gave-in", boat: boat.id, coin }];
}

export function payToll(game: Game): GameEvent[] {
  const { meeting } = game;
  if (!meeting || meeting.toll === null) return refuse("not-now");
  const boat = boatById(game, meeting.boat);
  const paid = Math.min(meeting.toll, game.coin);
  game.coin -= paid;
  boat.coin += paid;
  const papers = inspection(game, boat);
  end(game, boat);
  if (papers) return [{ type: "claim-log", text: notices.dismissed }];
  return [
    { type: "parted", boat: boat.id },
    ...(paid && boat.kind === "pirate" ? curse(game, boat.id) : []),
  ];
}

/** What a boat asks for one of a good, and what it gives, in whole coins. Rounded their way. */
export function boatPrices(good: Good): { asks: number; gives: number } {
  const { value } = GOODS[good];
  return { asks: Math.ceil(value * HAGGLE.asks), gives: Math.floor(value * HAGGLE.gives) };
}

export function barter(game: Game, way: "buy" | "sell", good: Good, amount: number): GameEvent[] {
  if (!game.meeting) return refuse("not-now");
  const boat = boatById(game, game.meeting.boat);
  if (good === "bitumen" || good === "longBox" || boat.kind !== "trader") return refuse("not-now");
  if (isEnemy(game, boat)) return refuse("at-war");
  const { asks, gives } = boatPrices(good);
  const mine = game.ship.hold;
  const theirs = boat.ship.hold;
  // Once anything changes hands, what was paid can't be asked for back.
  const { meeting } = game;
  if (way === "buy") {
    if (theirs[good] === 0) return refuse("short");
    if (game.coin < asks) return refuse("no-coin");
    if (roomFor(game, good) === 0) return refuse("hold-full");
    const n = Math.min(amount, theirs[good], Math.floor(game.coin / asks), roomFor(game, good));
    const coin = n * asks;
    theirs[good] -= n;
    mine[good] += n;
    game.coin -= coin;
    boat.coin += coin;
    meeting.demanded = true;
    return [{ type: "bought", good, amount: n, coin }];
  }
  const room = fitsOn(boat.ship, roomIn(boat.ship), good);
  // Short of goods, or of a buyer who can pay for them.
  if (mine[good] === 0 || boat.coin < gives) return refuse("short");
  if (room <= 0) return refuse("hold-full");
  const n = Math.min(amount, mine[good], Math.floor(boat.coin / gives), room);
  const coin = n * gives;
  mine[good] -= n;
  theirs[good] += n;
  game.coin += coin;
  boat.coin -= coin;
  meeting.demanded = true;
  return [{ type: "sold", good, amount: n, coin }, ...gain(game, coin * LEVELS.earns.sold)];
}

export function attack(game: Game): GameEvent[] {
  if (!game.meeting) return refuse("not-now");
  const boat = boatById(game, game.meeting.boat);
  if (isCaptains(boat)) return refuse("not-now");
  if (!isArmed(game.ship)) return refuse("unarmed");
  affront(game, boat, "attacked");
  end(game, boat);
  scatter(game);
  return encounterFight(game, boat, () => startBattle(game, boat.id, "you"));
}

/** Go separate ways. Refusing a toll this way starts a fight. */
export function part(game: Game): GameEvent[] {
  const { meeting } = game;
  if (!meeting) return refuse("not-now");
  const boat = boatById(game, meeting.boat);
  end(game, boat);
  if (meeting.toll !== null)
    return encounterFight(game, boat, () => startBattle(game, boat.id, "them"));
  return [{ type: "parted", boat: boat.id }];
}
