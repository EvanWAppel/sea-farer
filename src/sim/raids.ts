import { FIELD } from "../content/battle";
import { BOATS, SENT } from "../content/boats";
import { GOOD_IDS, type Goods } from "../content/goods";
import { ASSAULT, GUARD, RAIDS, STABILITY } from "../content/holdings";
import { HULLS, type HullId } from "../content/hulls";
import { OPINION, POWER_IDS, type PowerId } from "../content/powers";
import { rules as nobles } from "../content/seas/much-obliged-words";
import { breakOff, isArmed, startBattle } from "./battle";
import { type Build, fitOut, match, scatter } from "./boats";
import type { Foe } from "./company";
import { boatBoundFor } from "./convoy";
import { goToWar, offend, wound } from "./dealings";
import { clearWaterNear } from "./field";
import { holdingLost } from "./fleet";
import { callHome } from "./fleets";
import { dist, type Vec } from "./geometry";
import {
  barTo,
  bewary,
  claimsHere,
  domainOn,
  emptyShore,
  holdingOn,
  resent,
  showOfArms,
  takeIsland,
} from "./holdings";
import { controls, holdsRegion, landOf, outerBand, raidShare, regionOf } from "./regions";
import { next, type Rng, range, seedRng } from "./rng";
import { patrolOver, wearPatrols } from "./routes";
import { challengeAt, conflictAt, remember, written } from "./sea-memory";
import { promoted } from "./seas/much-obliged-water";
import { guardOn } from "./stability";
import {
  type Boat,
  type Domain,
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
type Raid = NonNullable<Holding["raid"]>;

/** What an island can put up by itself: hands, walls, and the islanders if they like you. */
export function ashoreOn({ garrison, buildings, stage }: Holding): number {
  const walls = buildings.includes("fort") ? RAIDS.fort : 1;
  const willing = stage === "calm" ? 1 : stage === "grumbling" ? RAIDS.grudging : 0;
  return garrison * RAIDS.hand * walls + RAIDS.islanders * willing;
}

/** What an island can put up against a raid, with any patrol of the player's in its region. */
export const defenceOf = (game: Game, holding: Holding): number =>
  ashoreOn(holding) +
  patrolOver(game, regionOf(game, holding.island)) +
  (promoted(game) ? nobles.knightDefence : 0);

/** Chance from 0 to 1 of holding off a raid this strong without the player. */
export function holdOdds(defence: number, strength: number): number {
  const { curve, luck } = RAIDS.odds;
  const [ours, theirs] = [defence ** curve, strength ** curve];
  return luck + (1 - 2 * luck) * (ours / (ours + theirs));
}

/** Chance from 0 to 1 that an island holds off the raid on its way to it, if the player isn't there. */
export const raidOdds = (game: Game, holding: Holding, { strength }: Raid): number =>
  holdOdds(defenceOf(game, holding), strength);

/** H1. Only unwritten waters still use raids on holdings until there are colonies. */
export function safeClaim(game: Game, region: number) {
  return game.world.regions[region]?.difficulty === 0 || !!written(game.world, region);
}

/** Raids gathering, announced, and landing. If the player is near, landing one starts a fight. */
export function passRaids(game: Game, days: number, away = false): GameEvent[] {
  const events: GameEvent[] = [];
  for (const holding of game.holdings) {
    const region = regionOf(game, holding.island);
    if (safeClaim(game, region)) {
      if (holding.raid) {
        callHome(game, (f) => f.why === "attack" && f.to === holding.island);
        holding.raid = null;
      }
      continue;
    }
    const { raid, rested } = holding;
    if (raid) {
      if (game.tick >= raid.lands) events.push(...land(game, holding, raid, away));
    } else if (game.tick >= rested && isTried(game, holding, days))
      events.push(gather(game, holding));
  }
  return events;
}

/**
 * Chance in a day that somebody decides to raid it. Word gets round about an empty wall, unless there
 * is a patrol to say otherwise.
 */
export const raidChance = (game: Game, holding: Holding): number =>
  temptation(game, holding, patrolShare(game, holding));

/** Whether anybody does. The patrols are only counted if they could make a difference: it is slow. */
function isTried(game: Game, holding: Holding, days: number): boolean {
  const roll = next(game.rng) / days;
  return roll < temptation(game, holding, 0) && roll < raidChance(game, holding);
}

/** The same chance, with patrols that come to this share of the guard there should be. */
function temptation(game: Game, holding: Holding, patrols: number): number {
  const region = regionOf(game, holding.island);
  if (safeClaim(game, region)) return 0;
  const short = 1 - Math.min(1, guardOn(game, holding) + patrols);
  return RAIDS.chance[holding.stage] + RAIDS.tempting * short;
}

/** A patrol's strength, as a share of what an island this far out ought to have on guard. */
function patrolShare(game: Game, { island }: Holding): number {
  const region = regionOf(game, island);
  return patrolOver(game, region) / GUARD[outerBand(game, region)];
}

/** Raiders set out. Somebody always sees them. */
function gather(game: Game, holding: Holding): GameEvent {
  const { rng, tick } = game;
  const { island } = holding;
  const region = regionOf(game, island);
  const [weakest, strongest] = RAIDS.strength[outerBand(game, region)];
  const sent = range(rng, weakest, strongest) * raidShare(game, region);
  const strength = Math.max(RAIDS.least, sent);
  const lands = tick + ticksIn(range(rng, ...RAIDS.warning));
  holding.raid = { lands, strength };
  return { type: "raid-coming", island, days: (lands - tick) / ticksIn(1), strength };
}

/** They are here. It is the player's fight if they are near enough, armed, and not in another. */
function land(game: Game, holding: Holding, raid: Raid, away: boolean): GameEvent[] {
  const { island } = holding;
  if (away || isHeld(game) || !isArmed(game.ship) || !isNear(game, island))
    return settleAshore(game, holding, raid);
  const band = outerBand(game, regionOf(game, island));
  const build = match(game.rng, BOATS.raider, band, RAIDS.ship, raid.strength);
  return contest(game, { island, what: "raid" }, build, game.rng, raid.by);
}

function isNear(game: Game, id: number): boolean {
  const { ship } = game;
  const island = landOf(game, id);
  const coast = coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x));
  return dist(island, ship) - coast <= RAIDS.near;
}

/** Where whoever comes for an island, or out of it, is met: to seaward of the player. */
export function metAt({ ship, world }: Game, island: number, kind: HullId): Vec {
  const { x, y } = landOf({ world }, island);
  const seaward = Math.atan2(ship.y - y, ship.x - x);
  return clearWaterNear(world, ship, HULLS[kind].radius, FIELD.apart * FIELD.hex, seaward);
}

/** Whoever would come out if an island were attacked now, and where: enough to say who would join in. */
export function guardOff(game: Game, island: number): Foe {
  const { build } = muster(game, island);
  const flag = domainOn(game, island)?.by;
  const ship = metAt(game, island, build.kind);
  return { id: game.nextBoat, kind: SENT.assault, ship, ...(flag && { flag }) };
}

export function fightChallenge(game: Game, island: number) {
  const duel = challengeAt(game, island);
  if (!duel) return refuse("not-now");
  return contest(
    game,
    { island, what: "assault" },
    { ...duel.build, gear: [...duel.build.gear] },
    game.rng,
    undefined,
  );
}

/** Bring out whoever is on the other side, from the open sea, and start the fight. */
function contest(
  game: Game,
  stake: Stake,
  build: Build,
  rng: Rng,
  flag: PowerId | undefined,
): GameEvent[] {
  const { ship } = game;
  const island = landOf(game, stake.island);
  // A fleet that has been about has a boat already, and that is the one that lands.
  const known = stake.what === "raid" && flag ? boatBoundFor(game, stake.island) : null;
  const at = metAt(game, stake.island, (known?.ship ?? build).kind);
  const band = outerBand(game, island.region);
  const boat = known ?? fitOut(game, rng, SENT[stake.what], band, build, at);
  const duel = challengeAt(game, stake.island);
  if (duel) {
    boat.name = duel.name;
    boat.ship.drive = duel.drive;
  }
  const defenders = stake.what === "assault" && conflictAt(game.world, island)?.force;
  if (defenders && game.claims.conflicts.some((c) => c.island === island.id && c.result === null))
    boat.name = defenders.name;
  if (flag) boat.flag = flag;
  Object.assign(boat.ship, at, { heading: Math.atan2(ship.y - at.y, ship.x - at.x) });
  if (known) Object.assign(known, { kind: SENT.raid, mood: "sailing" });
  else game.boats.push(boat);
  game.stake = stake;
  const events = startBattle(game, boat.id, stake.what === "raid" ? "them" : "you");
  // Going first, they can finish it before the player has done anything.
  return game.battle ? events : [...events, ...settleStake(game, events)];
}

/** The raid meets whatever the island and any patrol have, and the player hears about it. */
function settleAshore(
  game: Game,
  holding: Holding,
  raid: Raid,
  fought: readonly number[] = [],
): GameEvent[] {
  const region = regionOf(game, holding.island);
  const against = raid.strength / defenceOf(game, holding);
  const events = decide(game, holding, raid);
  const held = events.some((e) => e.type === "raid" && e.held);
  return [...events, ...wearPatrols(game, region, against, held, fought)];
}

function decide(game: Game, holding: Holding, raid: Raid): GameEvent[] {
  const { rng } = game;
  const { island, stores, garrison, stability } = holding;
  const odds = raidOdds(game, holding, raid);
  if (next(rng) < odds) {
    const { close } = RAIDS;
    const hurt = odds < close.odds && garrison > 1 && next(rng) < close.falls;
    return heldOff(game, holding, hurt ? 1 : 0);
  }
  if (raid.by) return fallTo(game, holding, raid.by, raid.strength);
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

/** A power's raid that gets through is there to stay, and what is left of it is the new garrison. */
function fallTo(game: Game, holding: Holding, by: PowerId, strength: number): GameEvent[] {
  const { island } = holding;
  const { costs, least } = RAIDS.stays;
  const region = regionOf(game, island);
  const had = controls(game, region);
  const left = Math.max(strength * least, strength - defenceOf(game, holding) * costs);
  game.holdings = game.holdings.filter((h) => h !== holding);
  const events = holdingLost(game, holding, by);
  game.domains.push({ island, by, strength: left, since: game.tick });
  if (had && !controls(game, region)) events.push({ type: "region-lost", region });
  return events;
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

/**
 * The ship a free port has to defend it, or an island of a power's. Chance has no part in it, so it
 * is there to be looked at.
 */
function muster(game: Game, island: number): { build: Build; rng: Rng } {
  const rng = seedRng(`militia:${game.seed}:${island}`);
  const band = outerBand(game, regionOf(game, island));
  const theirs = domainOn(game, island);
  const share = theirs ? ASSAULT.garrison : ASSAULT.militia[band];
  return { build: match(rng, BOATS.militia, band, share, theirs?.strength ?? 1), rng };
}

/** How strong the defenders of a free port are, or of an island of a power's. */
export function militiaOf(game: Game, island: number): number {
  return emptyShore(game, island) ? 0 : strengthOf(muster(game, island).build);
}

/**
 * A show of arms claims an empty shore at once. A fight for a power’s island means war,
 * whatever was agreed. Winning the fight takes the island.
 */
export function assault(game: Game): GameEvent[] {
  const here = claimsHere(game).find((c) => c.how === "force");
  if (!here) return refuse("not-now");
  const { island } = here;
  const bar = barTo(game, island, "force");
  if (bar) return refuse(bar);
  const region = regionOf(game, island);
  const by = domainOn(game, island)?.by;
  resent(game, region);
  if (showOfArms(game, island)) return takeIsland(game, island, "force");
  scatter(game);
  const events: GameEvent[] = [];
  if (by) {
    wound(game, by, OPINION.assaulted);
    events.push(...goToWar(game, by, "you"));
  } else
    for (const id of POWER_IDS)
      if (holdsRegion(game, id, region)) offend(game, id, OPINION.meddled);
  const { build, rng } = muster(game, island);
  return [...events, ...contest(game, { island, what: "assault" }, build, rng, by)];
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
  if (what === "raid") {
    const fought = events.flatMap((e) => (e.type === "battle-over" && e.captains) || []);
    return settleRaid(game, island, failed ? (sent as Boat) : null, fought);
  }
  const sea = written(game.world, regionOf(game, island));
  const challenge = challengeAt(game, island);
  if (sea && challenge) {
    if (!failed) remember(game, sea).facts.victory = true;
    return [{ type: "claim-log", text: failed ? challenge.lost : challenge.won }];
  }
  const theirs = domainOn(game, island);
  if (!failed) {
    if (theirs) offend(game, theirs.by, OPINION.taken);
    const defenders = conflictAt(game.world, landOf(game, island))?.force;
    const open = game.claims.conflicts.some((c) => c.island === island && c.result === null);
    const taken = takeIsland(game, island, "force");
    if (open && defenders) taken.push({ type: "claim-log", text: defenders.log });
    return taken;
  }
  if (theirs) weaken(game, theirs, sent as Boat);
  bewary(game, island, ASSAULT.wary);
  return [];
}

/**
 * An old save can be in the middle of a fight for an island that has since been given a story, or a
 * sea where nobody fights. There is no way left to win it, so both sides go home, and the island
 * stays as it was. Returns whether there was such a fight. Nobody ever fought over an empty shore.
 */
export function callOffAssault(game: Game): boolean {
  const { stake, boats, battle, home } = game;
  const sent = boats.find((b) => b.kind === SENT.assault);
  // By the spoils the player may have seen to the island's boat already, with others still waiting.
  if (!battle || (!sent && battle.stage !== "spoils") || stake?.what !== "assault") return false;
  const { island } = stake;
  const known = game.world.islands.some((i) => i.id === island);
  if (!known || island === home || holdingOn(game, island) || emptyShore(game, island))
    return false;
  game.stake = null;
  breakOff(game, true);
  game.boats = game.boats.filter((b) => b !== sent);
  return true;
}

/** What their ship lost in seeing the player off, their island has lost. */
function weaken(game: Game, theirs: Domain, { ship }: Boat): void {
  const lost = Math.max(0, militiaOf(game, theirs.island) - strengthOf(ship));
  theirs.strength = Math.max(0, theirs.strength - lost);
}

/** Once the player has met a raid at sea. `left` is the raiders, if they are still coming. */
function settleRaid(
  game: Game,
  island: number,
  left: Boat | null,
  fought: readonly number[],
): GameEvent[] {
  const holding = holdingOn(game, island);
  if (!holding) throw new Error(`island ${island} isn't held`);
  if (!left) return heldOff(game, holding, 0);
  const raid = { ...(holding.raid as Raid), strength: strengthOf(left.ship) };
  return settleAshore(game, holding, raid, fought);
}
