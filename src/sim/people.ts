import {
  PEOPLE,
  PEOPLE_NAMES,
  ROLE_IDS,
  ROLES,
  type RoleId,
  TRAIT_IDS,
  TRAITS,
  type Trait,
} from "../content/crew";
import { EDGE, MARKET } from "../content/seas/bleeding-edge";
import { mostHands } from "./fittings";
import { dist } from "./geometry";
import { inPort, noPort, openPortHere, portHere } from "./port";
import { int, next, pick, range } from "./rng";
import { getUp, returned } from "./seas/afterglow";
import { slowDeparture } from "./seas/mai-tai-town";
import { wageRate } from "./seas/much-obliged-water";
import { type Game, type GameEvent, type Person, refuse, ticksIn } from "./state";
import { islandById } from "./world";

/** Hands with names, who are paid, and can be lost (T-506). */

/** Coin a day. */
export function wageOf({ role, trait }: Pick<Person, "role" | "trait">): number {
  const { wage = 1 }: Trait = TRAITS[trait];
  return ROLES[role].wage * wage;
}

export const willing = (game: Game, person: Person) =>
  person.trait !== "brave" || game.seas[MARKET]?.facts.rail !== true;

/** Coin to sign somebody on. */
export const signOnFee = (person: Person, game?: Game): number =>
  Math.ceil(
    wageOf(person) *
      PEOPLE.signOn *
      (person.trait === "brave" && game?.seas[MARKET]?.facts.rail === false ? EDGE.fee : 1),
  );

/** How many days behind with their pay the player is. */
export const daysOwed = (person: Person): number => person.owed / wageOf(person);

/** Hands who could leave the ship for good: not those with names, and not the last one aboard. */
export const spareHands = ({ ship, people }: Pick<Game, "ship" | "people">): number =>
  ship.hands - Math.max(1, people.length);

/** Whoever is looking for a berth at the port the ship is in, if anybody is. */
export const berthHere = (game: Game): Person | null => portHere(game)?.berth?.person ?? null;

/** Take on whoever is looking for a berth at this port. */
export function signOn(game: Game): GameEvent[] {
  const { ship, people } = game;
  const port = openPortHere(game);
  if (!port) return refuse(noPort(game));
  const { berth } = port;
  if (!berth?.person || !willing(game, berth.person)) return refuse("no-hands");
  const { person } = berth;
  if (people.some((p) => p.role === person.role)) return refuse("fitted");
  if (ship.hands >= mostHands(ship)) return refuse("crew-full");
  const fee = signOnFee(person, game);
  if (game.coin < fee) return refuse("no-coin");
  game.coin -= fee;
  ship.hands++;
  people.push(person);
  berth.person = null;
  return [{ type: "signed-on", role: person.role }];
}

/** Put somebody ashore, with what they are owed if there is the coin for it. */
export function dismiss(game: Game, role: RoleId | null): GameEvent[] {
  if (!inPort(game)) return refuse(noPort(game));
  if (role === null) {
    if (spareHands(game) < 1) return refuse("no-hands");
    game.ship.hands--;
    return [];
  }
  const person = game.people.find((p) => p.role === role);
  // Already gone: a second click can land before the screen catches up.
  if (!person) return [];
  if (game.ship.hands <= 1) return refuse("no-hands");
  pay(game, person);
  leave(game, person);
  return [];
}

/** They go, and there is one hand fewer. */
function leave(game: Game, person: Person): void {
  game.people = game.people.filter((p) => p !== person);
  game.ship.hands--;
}

/** Hand over what somebody is owed, in whole coins, as far as there are any. */
function pay(game: Game, person: Person): void {
  const coin = Math.min(Math.floor(person.owed), game.coin);
  person.owed -= coin;
  game.coin -= coin;
}

/** Pay everybody what has come due, whoever has waited longest first. */
function payday(game: Game): void {
  const due = game.people.filter((p) => p.owed >= 1);
  for (const person of due.sort((a, b) => daysOwed(b) - daysOwed(a))) pay(game, person);
}

/**
 * Whoever has gone unpaid too long leaves as the ship sails from a port. Not before, or somebody
 * with a hold full of cargo would never get to sell it and pay them.
 */
export function walkOut(game: Game): GameEvent[] {
  if (game.ship.anchored && inPort(game)) slowDeparture(game);
  if (game.people.length === 0 || !inPort(game)) return [];
  payday(game);
  const events: GameEvent[] = [];
  for (const person of game.people) {
    if (daysOwed(person) < PEOPLE.patience || game.ship.hands <= 1) continue;
    leave(game, person);
    events.push({ type: "person-lost", person, how: "unpaid" });
  }
  return events;
}

/** Wages, and people at ports looking for a berth, over a stretch of time. */
export function passPeople(game: Game, days: number): GameEvent[] {
  passBerths(game);
  const { people } = game;
  if (people.length === 0) return [];
  const areLate = () => people.some((p) => daysOwed(p) >= PEOPLE.late);
  const were = areLate();
  for (const person of people)
    person.owed = Math.min(
      wageOf(person) * PEOPLE.owed,
      person.owed + wageOf(person) * days * wageRate(game),
    );
  payday(game);
  return !were && areLate() ? [{ type: "unpaid" }] : [];
}

/** Somebody new, or nobody, at each port nearby where the last one has given up waiting. */
function passBerths(game: Game): void {
  const { world, ship, rng, tick } = game;
  for (const port of world.ports) {
    if (port.berth && tick < port.berth.until) continue;
    if (dist(islandById(world, port.island), ship) > PEOPLE.near) continue;
    const stays = PEOPLE.stays * range(rng, 1 - PEOPLE.give, 1 + PEOPLE.give);
    const person = next(rng) < PEOPLE.share ? newcomer(game) : null;
    port.berth = { person, until: tick + ticksIn(stays) };
  }
}

/** What somebody could still sign on as: there is one of each at most. */
export const rolesOpen = ({ people }: Pick<Game, "people">): RoleId[] =>
  ROLE_IDS.filter((role) => !people.some((p) => p.role === role));

/** Somebody for a role nobody aboard has, if there is one. */
function newcomer(game: Game): Person | null {
  const { rng } = game;
  const roles = rolesOpen(game);
  if (roles.length === 0) return null;
  const name = freshName(game);
  return { name, role: pick(rng, roles), trait: pick(rng, TRAIT_IDS), owed: 0 };
}

/** A name that nobody the player knows of is using, hand or captain. */
export function freshName(game: Game): string {
  const { rng, people, captains, world } = game;
  const looking = world.ports.flatMap(({ berth, bridge }) => [
    ...(berth?.person ? [berth.person] : []),
    ...(bridge?.captain ? [bridge.captain] : []),
  ]);
  const names = new Set([...people, ...captains, ...looking].map((p) => p.name));
  const draw = () => `${pick(rng, PEOPLE_NAMES.first)} ${pick(rng, PEOPLE_NAMES.last)}`;
  let name = draw();
  while (names.has(name) || returned(game, name)) name = draw();
  return name;
}

/**
 * Decide whether anybody with a name was among the hands just lost. `was` is how many there were.
 * Each hand lost is as likely to be any one of them as any other.
 */
export function mourn(game: Game, was: number): GameEvent[] {
  const { people, rng, ship } = game;
  const events: GameEvent[] = [];
  for (let left = was; left > ship.hands && people.length > 0; left--) {
    // Count those with names first.
    const [person] = people.splice(int(rng, 0, left - 1), 1);
    if (person) events.push({ type: "person-lost", person, how: "fight" });
  }
  return getUp(game, ship, was, events);
}
