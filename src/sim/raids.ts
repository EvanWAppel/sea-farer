import { FIELD } from "../content/battle";
import { BOATS, SENT } from "../content/boats";
import { GOOD_IDS, type Goods } from "../content/goods";
import { ASSAULT, RAIDS, STABILITY } from "../content/holdings";
import { HULLS } from "../content/hulls";
import { isArmed, startBattle } from "./battle";
import { type Build, fitOut, match, scatter } from "./boats";
import { boatBoundFor } from "./convoy";
import { clearWaterNear } from "./field";
import { callHome } from "./fleets";
import { dist } from "./geometry";
import { barTo, bewary, claimsHere, holdingOn, resent, takeIsland } from "./holdings";
import { landOf, outerRing, raidShare, regionOf } from "./regions";
import { next, type Rng, range, seedRng } from "./rng";
import { guardOn } from "./stability";
import {
  type Boat,
  type Game,
  type GameEvent,
  type Holding,
  isHeld,
  refuse,
  ticksIn,
} from "./state";
import { strengthOf } from "./strength";
import { coastRadius } from "./world";

type Stake = NonNullable<Game["stake"]>;

/** What an island can put up against a raid: hands, walls, and the islanders if they like you. */
export function defenceOf(_game: Game, holding: Holding): number {
  const { garrison, buildings, stage } = holding;
  const walls = buildings.includes("fort") ? RAIDS.fort : 1;
  const willing = stage === "calm" ? 1 : stage === "grumbling" ? RAIDS.grudging : 0;
  return garrison * RAIDS.hand * walls + RAIDS.islanders * willing;
}

/** Chance from 0 to 1 of holding off a raid this strong without the player. */
export function holdOdds(defence: number, strength: number): number {
  const { curve, luck } = RAIDS.odds;
  const [ours, theirs] = [defence ** curve, strength ** curve];
  return luck + (1 - 2 * luck) * (ours / (ours + theirs));
}

/** Raids gathering, announced, and landing. If the player is near, landing one starts a fight. */
export function passRaids(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const holding of game.holdings) {
    const { raid, rested } = holding;
    if (raid) {
      if (game.tick >= raid.lands) events.push(...land(game, holding, raid.strength));
    } else if (game.tick >= rested && next(game.rng) < raidChance(game, holding) * days)
      events.push(gather(game, holding));
  }
  return events;
}

/** Chance in a day that somebody decides to raid it. Word gets round about an empty wall. */
export function raidChance(game: Game, holding: Holding): number {
  const short = 1 - Math.min(1, guardOn(game, holding));
  return RAIDS.chance[holding.stage] + RAIDS.tempting * short;
}

/** Raiders set out. Somebody always sees them. */
function gather(game: Game, holding: Holding): GameEvent {
  const { rng, tick } = game;
  const { island } = holding;
  const region = regionOf(game, island);
  const [weakest, strongest] = RAIDS.strength[outerRing(game, region)];
  const sent = range(rng, weakest, strongest) * raidShare(game, region);
  const strength = Math.max(RAIDS.least, sent);
  const lands = tick + ticksIn(range(rng, ...RAIDS.warning));
  holding.raid = { lands, strength };
  return { type: "raid-coming", island, days: (lands - tick) / ticksIn(1), strength };
}

/** They are here. It is the player's fight if they are near enough, armed, and not in another. */
function land(game: Game, holding: Holding, strength: number): GameEvent[] {
  const { island } = holding;
  if (isHeld(game) || !isArmed(game.ship) || !isNear(game, island))
    return settleAshore(game, holding, strength);
  const ring = outerRing(game, regionOf(game, island));
  const build = match(game.rng, BOATS.raider, ring, RAIDS.ship, strength);
  return contest(game, { island, what: "raid" }, build, game.rng);
}

function isNear(game: Game, id: number): boolean {
  const { ship } = game;
  const island = landOf(game, id);
  const coast = coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x));
  return dist(island, ship) - coast <= RAIDS.near;
}

/** Bring out whoever is on the other side, from the open sea, and start the fight. */
function contest(game: Game, stake: Stake, build: Build, rng: Rng): GameEvent[] {
  const { ship, world } = game;
  const island = landOf(game, stake.island);
  const seaward = Math.atan2(ship.y - island.y, ship.x - island.x);
  const off = FIELD.apart * FIELD.hex;
  // A fleet that has been about has a boat already, and that is the one that lands.
  const known = stake.what === "raid" ? boatBoundFor(game, stake.island) : null;
  const { radius } = HULLS[(known?.ship ?? build).kind];
  const at = clearWaterNear(world, ship, radius, off, seaward);
  const ring = outerRing(game, island.region);
  const boat = known ?? fitOut(game, rng, SENT[stake.what], ring, build, at);
  Object.assign(boat.ship, at, { heading: Math.atan2(ship.y - at.y, ship.x - at.x) });
  if (known) Object.assign(known, { kind: SENT.raid, mood: "sailing" });
  else game.boats.push(boat);
  game.stake = stake;
  const events = startBattle(game, boat.id, stake.what === "raid" ? "them" : "you");
  // Going first, they can finish it before the player has done anything.
  return game.battle ? events : [...events, ...settleStake(game, events)];
}

/** The raid meets whatever the island has, and the player hears about it. */
function settleAshore(game: Game, holding: Holding, strength: number): GameEvent[] {
  const { rng } = game;
  const { island, stores, garrison, stability } = holding;
  const odds = holdOdds(defenceOf(game, holding), strength);
  if (next(rng) < odds) {
    const { close } = RAIDS;
    const hurt = odds < close.odds && garrison > 1 && next(rng) < close.falls;
    return heldOff(game, holding, hurt ? 1 : 0);
  }
  const lost: Partial<Goods> = {};
  for (const good of GOOD_IDS) {
    const taken = Math.floor(stores[good] * RAIDS.takes.stores);
    if (taken === 0) continue;
    stores[good] -= taken;
    lost[good] = taken;
  }
  const hands = Math.floor(garrison * RAIDS.takes.garrison);
  holding.garrison -= hands;
  // At 0 it isn't lost yet. That is for the islanders to say, once there has been a warning.
  holding.stability = Math.max(0, stability - RAIDS.takes.stability);
  rest(game, holding);
  return [{ type: "raid", island, held: false, hands, lost }];
}

function heldOff(game: Game, holding: Holding, hands: number): GameEvent[] {
  holding.garrison -= hands;
  holding.stability = Math.min(STABILITY.max, holding.stability + RAIDS.beaten);
  rest(game, holding);
  return [{ type: "raid", island: holding.island, held: true, hands, lost: {} }];
}

/** The raid is over, and the fleet it was, if it was one. Nobody else comes for a while. */
function rest(game: Game, holding: Holding): void {
  callHome(game, (f) => f.why === "attack" && f.to === holding.island);
  holding.raid = null;
  holding.rested = game.tick + ticksIn(RAIDS.rest);
}

/** The ship a free port has to defend it. Chance has no part in it, so it is there to be looked at. */
function muster(game: Game, island: number): { build: Build; rng: Rng } {
  const rng = seedRng(`militia:${game.seed}:${island}`);
  const ring = outerRing(game, regionOf(game, island));
  return { build: match(rng, BOATS.militia, ring, ASSAULT.militia[ring], 1), rng };
}

/** How strong the defenders of a free port are. */
export function militiaOf(game: Game, island: number): number {
  return strengthOf(muster(game, island).build);
}

/** Attack the port the ship is anchored at. Winning the fight takes the island. */
export function assault(game: Game): GameEvent[] {
  const here = claimsHere(game).find((c) => c.how === "force");
  if (!here) return refuse("not-now");
  const { island } = here;
  const bar = barTo(game, island, "force");
  if (bar) return refuse(bar);
  resent(game, regionOf(game, island));
  scatter(game);
  const { build, rng } = muster(game, island);
  return contest(game, { island, what: "assault" }, build, rng);
}

/** A fight over an island has ended, one way or another. Settles what it was about. */
export function settleStake(game: Game, events: readonly GameEvent[]): GameEvent[] {
  const { stake } = game;
  if (!stake) throw new Error("the fight wasn't about an island");
  const { island, what } = stake;
  const sent = game.boats.find((b) => b.kind === SENT[what]);
  game.stake = null;
  // They came for the fight, and go home after it, whatever the player decided to do with them.
  game.boats = game.boats.filter((b) => b !== sent);
  const failed = events.some(
    (e) => e.type === "battle-over" && (e.how === "lost" || e.how === "fled"),
  );
  if (what === "raid") return settleRaid(game, island, failed ? (sent as Boat) : null);
  if (!failed) return takeIsland(game, island, "force");
  bewary(game, island, ASSAULT.wary);
  return [];
}

/** Once the player has met a raid at sea. `left` is the raiders, if they are still coming. */
function settleRaid(game: Game, island: number, left: Boat | null): GameEvent[] {
  const holding = holdingOn(game, island);
  if (!holding) throw new Error(`island ${island} isn't held`);
  return left ? settleAshore(game, holding, strengthOf(left.ship)) : heldOff(game, holding, 0);
}
