import { BOATS, HAGGLE, TRAFFIC } from "../content/boats";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORTS } from "../content/ports";
import { DISC, HULL, RIG, TICKS_PER_SECOND } from "../content/tuning";
import { battleOf, spoilsRoom } from "../sim/battle";
import { boatsInSight, isEnemy, isShy } from "../sim/boats";
import { noGoods, roomIn, weightOf } from "../sim/cargo";
import { mostHands } from "../sim/fittings";
import { chooseAct } from "../sim/foe";
import type { Command, Game } from "../sim/game";
import { dist, polar, type Vec } from "../sim/geometry";
import { handlingAt } from "../sim/handling";
import { priceOf } from "../sim/market";
import { demandOdds } from "../sim/meeting";
import { sailToward } from "../sim/pilot";
import { hireBill, inPort, isShut, openPortHere, repairBill } from "../sim/port";
import { windIn } from "../sim/relics";
import { type Boat, boatById, isNight, secondsOf } from "../sim/state";
import { strengthNow, strengthOf } from "../sim/strength";
import { coastRadius, islandById, regionAt } from "../sim/world";

/**
 * The bot once it is armed: a pirate with a shopping list. It fights whoever it expects to beat,
 * takes any bigger ship it wins, and goes to a port when it is short of ship, crew or food.
 */
export interface Hunter {
  /** Boats it gave up on, and the one it is after, with the tick it started. */
  bored: number[];
  prey: { boat: number; since: number } | null;
  /** Regions it has been through, and the harbour it is making for. */
  searched: number[];
  port: number | null;
}

export const newHunter = (): Hunter => ({ bored: [], prey: null, searched: [], port: null });

/** Odds it wants before it starts a fight, as its strength over theirs. */
const LIKES = 1.15;
/** and before it would sooner fight than pay. */
const STANDS = 0.9;
/** Ticks before a boat it can't catch isn't worth it. */
const PATIENCE = 3 * 60 * TICKS_PER_SECOND;
/** What it has aboard when it leaves a port, for each hand, and at least. */
const FOOD = { each: 1.5, least: 12 };
/** How near a boat has to come to be worth leaving off something else for. */
const POUNCES = 1500;
/** How far ahead it looks when it is only getting away. */
const AWAY = 1500;

const edgeOver = (game: Game, boat: Boat) => strengthNow(game) / strengthOf(boat.ship);

/** Any order that can't wait: a fight, its spoils, or a conversation. `likes` is as for `LIKES`. */
export function deal(game: Game, armed: boolean, likes = LIKES): Command[] | null {
  if (game.battle) return [inBattle(game)];
  const { meeting } = game;
  if (!meeting) return null;
  const boat = boatById(game, meeting.boat);
  const edge = armed ? edgeOver(game, boat) : 0;
  if (meeting.toll !== null) return [{ type: edge >= STANDS ? "part" : "pay-toll" }];
  if (!meeting.talked) return [{ type: "talk" }];
  if (!isFairGame(game, boat)) return [{ type: "part" }];
  if (armed && !meeting.demanded && demandOdds(game) > 0.5 && !isBigger(game, boat))
    return [{ type: "demand" }];
  return [{ type: edge >= likes ? "attack" : "part" }];
}

/**
 * Whether it may be robbed. Never its own captains, and under a flag only an enemy's: anybody else's
 * would cost more than they are worth.
 */
const isFairGame = (game: Game, boat: Boat) =>
  boat.captain === undefined && (!boat.flag || isEnemy(game, boat));

const isBigger = (game: Game, boat: Boat) =>
  HULLS[boat.ship.kind].hold > HULLS[game.ship.kind].hold;

/** Whether its own crew could sail this one. */
const canTake = (game: Game, boat: Boat) =>
  isBigger(game, boat) && game.ship.hands >= HULLS[boat.ship.kind].minHands;

function inBattle(game: Game): Command {
  const battle = battleOf(game);
  if (battle.stage === "fight") return { type: "battle", act: chooseAct(game, battle.turn) };
  const beaten = battle.fighters.find((f) => f.side === "them" && f.out === "struck");
  const boat = boatById(game, beaten?.boat as number);
  const choose = canTake(game, boat) ? "commandeer" : "loot";
  const from = choose === "loot" ? boat.ship.hold : game.ship.hold;
  return { type: "spoils", choose, take: best(from, spoilsRoom(game, choose)) };
}

/** The most valuable load for its weight. */
function best(from: Goods, room: number): Goods {
  const take = noGoods();
  let left = room;
  const worth = (good: Good) => GOODS[good].value / GOODS[good].weight;
  for (const good of [...GOOD_IDS].sort((a, b) => worth(b) - worth(a))) {
    take[good] = Math.min(from[good], Math.floor(left / GOODS[good].weight));
    left -= take[good] * GOODS[good].weight;
  }
  return take;
}

/** Whether a port could put something right. Without coin or cargo to sell, none can. */
function needsPort({ ship, coin }: Game): boolean {
  const { minHands } = HULLS[ship.kind];
  const cargo = GOOD_IDS.some((g) => g !== "provisions" && ship.hold[g] > 0);
  if (coin < PORTS.signOn && !cargo) return false;
  // Food can be more than a port will buy, so it is no reason to go back to one.
  const full = weightOf({ ...ship.hold, provisions: 0 }) > roomIn(ship) * 0.6;
  const worn = ship.hull < HULL.max * 0.6 || ship.rig < RIG.max * 0.6;
  const thin = ship.hands < Math.min(mostHands(ship), minHands + 3);
  return worn || thin || full || ship.hold.provisions < ship.hands;
}

/** Away from a patrol that has come to fight and would win: into a port, if it can get to one first. */
export function flee(game: Game, armed: boolean): Command[] | null {
  const { ship } = game;
  if (inPort(game) || game.tick < game.quiet) return null;
  const after = boatsInSight(game).find(
    (b) => b.kind === "patrol" && b.mood === "chasing" && (!armed || edgeOver(game, b) < STANDS),
  );
  if (!after) return null;
  const port = nearestPort(game);
  const at = port === null ? null : roadOf(game, port);
  if (at && dist(at, ship) < dist(at, after.ship))
    return dist(at, ship) < 60 ? [{ type: "anchor", down: true }] : sailToward(game, at);
  const off = polar(Math.atan2(ship.y - after.ship.y, ship.x - after.ship.x), AWAY);
  const to = { x: ship.x + off.x, y: ship.y + off.y };
  const pull = Math.min(1, (DISC.radius * TRAFFIC.safe) / Math.hypot(to.x, to.y));
  return sailToward(game, { x: to.x * pull, y: to.y * pull });
}

/** How much faster than a pirate it has to be to get away in reasonable time, and a toll worth the trouble. */
const OUTRUNS = 1.1;
const TROUBLE = 12;
/** How far off straight away it will turn for a better wind, in radians, and in how many steps. */
const VEERS = { most: 1.2, steps: 4 };

/** How fast a ship is with this rig and crew, whatever the wind. */
const paceOf = (game: Game, ship: Boat["ship"]): number =>
  HULLS[ship.kind].speed * handlingAt(game, ship, isNight(game)).speed;

/**
 * Away from a pirate it can outrun and wouldn't fight, unless it is all but in port: a toll is a share
 * of all the coin there is, wherever it is kept, and they give up once they are far enough behind.
 */
export function evade(game: Game, likes: number, port: Vec | null = null): Command[] | null {
  const { ship } = game;
  const toll = Math.min(game.coin, Math.floor(game.coin * HAGGLE.toll));
  if (toll < TROUBLE || inPort(game) || game.tick < game.quiet) return null;
  const [after] = boatsInSight(game)
    .filter((b) => b.mood === "chasing" && BOATS[b.kind].tolls && edgeOver(game, b) < likes)
    .sort((a, b) => dist(a.ship, ship) - dist(b.ship, ship));
  if (!after || paceOf(game, ship) < paceOf(game, after.ship) * OUTRUNS) return null;
  if (port && dist(port, ship) < dist(after.ship, ship)) return null;
  const straight = Math.atan2(ship.y - after.ship.y, ship.x - after.ship.x);
  const wind = windIn(game.world, ship, secondsOf(game)).to;
  let best: { at: Vec; gain: number } | null = null;
  for (let i = -VEERS.steps; i <= VEERS.steps; i++) {
    const veer = (i / VEERS.steps) * VEERS.most;
    const off = polar(straight + veer, AWAY);
    const at = { x: ship.x + off.x, y: ship.y + off.y };
    if (Math.hypot(at.x, at.y) > DISC.radius * TRAFFIC.safe) continue;
    // Best with the wind behind, and no worse than that for being nearly so.
    const gain = Math.cos(veer) * (2 + Math.cos(straight + veer - wind));
    if (gain > (best?.gain ?? 0)) best = { at, gain };
  }
  return best && sailToward(game, best.at);
}

/** Orders for the open sea, once there is nothing left to make. */
export function hunt(game: Game, me: Hunter): Command[] {
  const { ship } = game;
  if (inPort(game)) {
    const orders = ashore(game);
    if (orders.length > 0) return orders;
    me.port = null;
  }
  if (me.port !== null && isShut(game, me.port)) me.port = null;
  if (me.port === null && needsPort(game) && !inPort(game)) me.port = nearestPort(game);
  if (me.port !== null) {
    me.prey = null;
    const at = roadOf(game, me.port);
    return dist(at, ship) < 60 ? [{ type: "anchor", down: true }] : sailToward(game, at);
  }
  return chase(game, me) ?? wander(game, me);
}

function ashore(game: Game): Command[] {
  const { ship, coin } = game;
  const port = openPortHere(game);
  const larder = Math.max(FOOD.least, Math.ceil(ship.hands * FOOD.each));
  // One order at a time: each changes what the next would cost.
  if (port) {
    const goods = GOOD_IDS.filter((g) => ship.hold[g] > (g === "provisions" ? larder : 0));
    for (const good of goods)
      if (priceOf(port, good).sell > 0)
        return [
          { type: "sell", good, amount: ship.hold[good] - (good === "provisions" ? larder : 0) },
        ];
    const food = Math.min(larder - ship.hold.provisions, port.stock.provisions);
    if (food >= 1 && coin >= priceOf(port, "provisions").buy)
      return [{ type: "buy", good: "provisions", amount: food }];
  }
  const bill = repairBill(game);
  if ("coin" in bill && bill.coin > 0 && coin > 0) return [{ type: "repair" }];
  const hand = hireBill(game);
  if ("coin" in hand && coin >= hand.coin && ship.hands < mostHands(ship))
    return [{ type: "hire" }];
  return [];
}

function nearestPort(game: Game): number | null {
  const near = game.world.ports
    .filter((p) => !isShut(game, p.island))
    .map((p) => islandById(game.world, p.island))
    .filter((i) => Math.hypot(i.x, i.y) < DISC.radius * TRAFFIC.safe)
    .sort((a, b) => dist(a, game.ship) - dist(b, game.ship));
  return near[0]?.id ?? null;
}

function roadOf(game: Game, id: number): Vec {
  const island = islandById(game.world, id);
  const angle = Math.atan2(game.ship.y - island.y, game.ship.x - island.x);
  const off = polar(angle, coastRadius(island, angle) + 90);
  return { x: island.x + off.x, y: island.y + off.y };
}

/** Orders for a ship that isn't out hunting, and won't say no: after anybody near enough, if it is fit for it. */
export function pounce(game: Game, me: Hunter, likes: number): Command[] | null {
  const { ship } = game;
  if (ship.anchored || needsPort(game)) return null;
  const near = boatsInSight(game).some((b) => dist(b.ship, ship) < POUNCES);
  return near || me.prey ? chase(game, me, likes) : null;
}

function chase(game: Game, me: Hunter, likes = LIKES): Command[] | null {
  const { ship, tick } = game;
  if (me.prey && tick - me.prey.since > PATIENCE) {
    me.bored.push(me.prey.boat);
    me.prey = null;
  }
  const wanted = boatsInSight(game).filter(
    (b) =>
      isFairGame(game, b) &&
      !isShy(game, b) &&
      !me.bored.includes(b.id) &&
      edgeOver(game, b) >= likes,
  );
  const prey =
    wanted.find((b) => b.id === me.prey?.boat) ??
    wanted.sort((a, b) => dist(a.ship, ship) - dist(b.ship, ship))[0];
  if (!prey) {
    me.prey = null;
    return null;
  }
  if (me.prey?.boat !== prey.id) me.prey = { boat: prey.id, since: tick };
  if (dist(prey.ship, ship) <= TRAFFIC.hail && !inPort(game))
    return [{ type: "hail", boat: prey.id }];
  return sailToward(game, prey.ship);
}

/** On to the nearest region it has not been through, over and over. */
function wander(game: Game, me: Hunter): Command[] {
  const { ship, world } = game;
  const here = regionAt(world, ship).id;
  if (!me.searched.includes(here) && isInMiddle(game, world.regions[here] as Vec))
    me.searched.push(here);
  const open = world.regions.filter((r) => r.ring === "inner" || r.ring === "middle");
  if (open.every((r) => me.searched.includes(r.id))) me.searched = [here];
  const next = open
    .filter((r) => !me.searched.includes(r.id))
    .sort((a, b) => dist(a, ship) - dist(b, ship))[0] as Vec;
  return sailToward(game, next);
}

/** Whether it has got to the middle of a region, or to whatever land there is on top of that. */
function isInMiddle({ ship, world }: Game, middle: Vec): boolean {
  if (dist(middle, ship) < 700) return true;
  return world.islands.some(
    (i) =>
      dist(i, middle) < coastRadius(i, Math.atan2(middle.y - i.y, middle.x - i.x)) &&
      dist(i, ship) < i.reach + 400,
  );
}
