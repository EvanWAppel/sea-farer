import {
  EVENT_IDS,
  EVENTS,
  type EventId,
  type Fact,
  HAPPENS,
  type Happening,
  type Place,
  type Span,
  type When,
} from "../content/events";
import { HULLS } from "../content/hulls";
import { oddOffers } from "../content/seas/kopekiya";
import { HULL } from "../content/tuning";
import { isSailing } from "./drives";
import { nearEdge } from "./fields";
import { dist } from "./geometry";
import { domainOn, holdingOn, inReach, portOn } from "./holdings";
import { spareHands } from "./people";
import { clearAhead, edgeRisk } from "./pilot";
import { atHome, isShut } from "./port";
import { reasonable } from "./reasonableSea";
import { bandOrHub, onRim, regionOf } from "./regions";
import { next, range } from "./rng";
import { bureaucrat } from "./seas/kopekiya-water";
import { weighted } from "./sites";
import { dayOf, type Game, type GameEvent, isNight, ticksIn } from "./state";
import { stormOn } from "./storm";
import { show } from "./tales";

/** Things that happen by themselves: when, and which. What is on the card is in the content, and what it does in tales.ts. */

const happening = (id: EventId): Happening => EVENTS[id];

/** Nothing else happens for a while after whatever is going on now. */
export function rest(game: Game): void {
  game.nextEvent = Math.max(game.nextEvent, game.tick + ticksIn(HAPPENS.rests));
}

/** News that the player will want to do something about first. */
const PRESSING: ReadonlySet<GameEvent["type"]> = new Set([
  "aground",
  "holed",
  "hungry",
  "raid-coming",
  "holding-lost",
  "envoy",
  "captain-offer",
  "storm-coming",
  "hub-open",
  "terms",
]);

/** Leave the player some time for this, if any of it is pressing. */
export function heed(game: Game, news: readonly GameEvent[]): void {
  if (news.some((e) => PRESSING.has(e.type))) rest(game);
}

/** Something may happen, over the `days` that end now. Chance is only asked once something could. */
export function passEvents(game: Game, days: number): GameEvent[] {
  if (game.tick < game.nextEvent) return [];
  const places = placesNow(game);
  const could = EVENT_IDS.filter((id) => canHappen(game, id, places));
  if (could.length === 0) return [];
  const comes = Math.max(...places.map((p) => HAPPENS.comes[p]));
  if (next(game.rng) >= comes * days || isInTrouble(game)) return [];
  const id = weighted<EventId>(game.rng, Object.fromEntries(could.map((c) => [c, weightOf(c)])));
  game.nextEvent = game.tick + ticksIn(range(game.rng, ...HAPPENS.every));
  return show(game, id);
}

function weightOf(id: EventId): number {
  const { weight = 1, when } = happening(id);
  return weight * (when?.follows ? HAPPENS.follows : 1);
}

// ---- Where

/** Every kind of place that the ship is at. None, if it is at somebody else's island. */
export function placesNow(game: Game): Place[] {
  const { ship, world, boats, region } = game;
  if (atHome(game)) return ["home"];
  const [here] = inReach(
    game,
    world.islands.map((i) => ({ island: i.id })),
  );
  if (here) return ashore(game, here.island);
  const isNear = boats.some(
    (b) => b.kind === "trader" && b.mood === "sailing" && dist(b.ship, ship) <= HAPPENS.near,
  );
  const places: Place[] = ["sea"];
  const sea = world.regions[region];
  if (sea && onRim(sea) && bandOrHub(sea) === "hard") places.push("rim");
  if (isNear) places.push("ship");
  return places;
}

function ashore(game: Game, island: number): Place[] {
  if (holdingOn(game, island)) return ["island"];
  if (portOn(game, island)) return isShut(game, island) ? [] : ["port"];
  const isHub = game.world.regions[regionOf(game, island)]?.ring === "hub";
  return isHub || domainOn(game, island) ? [] : ["empty"];
}

// ---- Which

/** Whether this could happen to the player now, in one of these places. */
export function canHappen(game: Game, id: EventId, places: readonly Place[]): boolean {
  if (bureaucrat(game) && oddOffers.includes(id)) return false;
  const { at, when = {} } = happening(id);
  if ((id === "rain" || when.war) && reasonable(game.world, game.ship)) return false;
  return at.some((p) => places.includes(p)) && isFresh(game, id) && isSo(game, when);
}

/** Whether it hasn't been told, or so long ago that it may be again. */
function isFresh({ told, tick }: Game, id: EventId): boolean {
  const last = told[id];
  if (!last) return true;
  const { again } = happening(id);
  if (again === undefined || tick < last.at + ticksIn(again)) return false;
  return Object.values(told).filter((t) => t.at > last.at).length >= HAPPENS.others;
}

const FACTS: Record<Fact, (game: Game) => number> = {
  day: dayOf,
  hands: ({ ship }) => ship.hands,
  spare: spareHands,
  captains: ({ captains }) => captains.length,
  islands: ({ holdings }) => holdings.length,
  coin: ({ coin }) => coin,
  provisions: ({ ship }) => ship.hold.provisions,
  hull: ({ ship }) => ship.hull,
  rig: ({ ship }) => ship.rig,
};

const within = (n: number, { least = n, most = n }: Span): boolean => n >= least && n <= most;

/** Whether everything that it needs is so. */
function isSo(game: Game, when: When): boolean {
  const { bands, night, role, talks, view = {}, sails, war, hub, follows } = when;
  const region = game.world.regions[game.region];
  const waters = region && bandOrHub(region);
  const standing = game.powers.filter((p) => p.seat !== null && p.terms.kind !== "unaware");
  const atWar = standing.filter((p) => p.terms.kind === "war").map((p) => p.id);
  const facts = Object.keys(FACTS) as Fact[];
  return (
    facts.every((f) => within(FACTS[f](game), when[f] ?? {})) &&
    (!when.edge || nearEdge(game.ship)) &&
    (!bands || bands.some((band) => band === waters)) &&
    (night === undefined || night === isNight(game)) &&
    (!role || game.people.some((p) => p.role === role)) &&
    (!talks || (standing.some((p) => p.id === talks) && !atWar.includes(talks))) &&
    game.powers.every(
      (p) => !view[p.id] || (p.terms.kind !== "unaware" && within(p.view, view[p.id] ?? {})),
    ) &&
    (!sails || isSailing(game.ship)) &&
    (!war || atWar.length > 0) &&
    (!hub || (hub === "settled" ? game.hub.stage === "settled" : game.hub.answer === hub)) &&
    (!follows || hasFollowed(game, follows))
  );
}

/** Whether what it follows from has happened, long enough ago. */
function hasFollowed(game: Game, follows: NonNullable<When["follows"]>): boolean {
  const { event, as, days } = follows;
  const cause = game.told[event as EventId];
  if (!cause?.as || !as.includes(cause.as)) return false;
  return game.tick >= cause.at + ticksIn(days);
}

// ---- When not

/** Whether the ship is in the middle of something that a card would be in the way of. */
export function isInTrouble(game: Game): boolean {
  const { ship, world, boats, holdings, tick } = game;
  return (
    ship.hull < HULL.holed ||
    boats.some((b) => b.mood === "chasing") ||
    world.hazards.some((h) => dist(h, ship) < h.reach + HAPPENS.hazard) ||
    holdings.some((h) => h.raid !== null && h.raid.lands - tick < ticksIn(HAPPENS.raid)) ||
    (!ship.anchored && (!isClear(game) || stormOn(game) !== null)) ||
    edgeRisk(game) !== "none"
  );
}

/** Whether there is open water ahead for as long as it takes to pick up the tiller again. */
function isClear({ ship, world }: Game): boolean {
  // It may be only just getting under way.
  const far = (ship.sail > 0 ? HULLS[ship.kind].speed : ship.speed) * HAPPENS.land;
  return ship.aground === null && clearAhead(world.islands, ship, ship.heading, far) === 1;
}
