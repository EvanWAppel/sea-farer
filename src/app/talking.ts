import { MEETING_WORDS } from "../content/boats";
import { AT_SEA } from "../content/captain-words";
import { SENT_WORDS } from "../content/empire-words";
import { GOODS } from "../content/goods";
import { AT_WORKS } from "../content/hub-words";
import { ATTACK } from "../content/power-words";
import { NEWS } from "../content/powers";
import { notices } from "../content/seas/kopekiya";
import { GATHERERS } from "../content/ur-dangers";
import { boatInReach } from "../sim/boats";
import { captainById, moodOf } from "../sim/captains";
import { dist } from "../sim/geometry";
import { inPort } from "../sim/port";
import { bandOrHubHere, easyAtHub, landOf } from "../sim/regions";
import { seaRemark } from "../sim/seas/greenwood-water";
import { bureaucrat, inspection } from "../sim/seas/kopekiya-water";
import { type Boat, boatById, type Game, type PortNews } from "../sim/state";
import { chartedName } from "./places";
import { shortOf } from "./powers";
import type { Joined } from "./replay";
import { outOfReach } from "./words";

/**
 * One of several lines that would all do. It hangs on the moment and the boat, and no time passes in
 * a meeting, so the same line stays up for as long as the dialog does.
 */
function oneOf<T>(lines: readonly T[], { tick }: Pick<Game, "tick">, boat: number): T {
  const mixed = Math.imul(tick + boat * 7919 + 1, 0x9e3779b1) >>> 16;
  return lines[mixed % lines.length] as T;
}

/** Whose words a boat uses. Those sent to fight over an island are never hailed, so they have none. */
const mannerOf = ({ kind }: Boat) =>
  kind === "gatherer" ? "pirate" : kind === "pirate" || kind === "patrol" ? kind : "trader";

/** Who a shout would reach, or failing that the nearest boat, so that it can be the one to say no. Nobody, in port. */
export function boatToHail(game: Game): Boat | null {
  if (inPort(game)) return null;
  const far = (boat: Boat) => dist(boat.ship, game.ship);
  return boatInReach(game) ?? game.boats.toSorted((a, b) => far(a) - far(b))[0] ?? null;
}

const metBy = (game: Game): Boat => {
  if (!game.meeting) throw new Error("there is nobody to talk to");
  return boatById(game, game.meeting.boat);
};

/** The first thing said, by them if they did the hailing. */
export function openingLine(game: Game): string {
  const boat = metBy(game);
  if (boat.captain !== undefined) return oneOf(AT_SEA.greeting, game, boat.id);
  if (boat.kind === "gatherer") return GATHERERS.hail;
  const { greeting, toll } = MEETING_WORDS;
  const line =
    inspection(game, boat) ??
    (boat.kind === "trader" && bureaucrat(game)
      ? notices.short
      : oneOf(game.meeting?.by === "them" ? toll.lines : greeting[mannerOf(boat)], game, boat.id));
  return [line, seaRemark(game, boat)].filter(Boolean).join(" ");
}

/** An island they know of. If the ship can't get there, they say so, and what could. */
export function rumourLine(game: Game, island: number): string {
  const [name, hull] = [chartedName(game, island), outOfReach(game, landOf(game, island))];
  if (hull) return MEETING_WORDS.distantIsland(name, hull);
  return oneOf(MEETING_WORDS.rumour, game, metBy(game).id)(name);
}

/** What they say when there is nothing left to tell. Stranger in harder waters. */
export function gossipLine(game: Game): string {
  const { captain, id } = metBy(game);
  // Somebody who works for the player has nothing to tell but how it is going.
  if (captain !== undefined)
    return oneOf(AT_SEA.talk[moodOf(captainById(game, captain))], game, id);
  // Hardly anyone sails the hub, and those who do have come from just outside it.
  return oneOf(MEETING_WORDS.gossip[easyAtHub(bandOrHubHere(game))], game, id);
}

/** What they say about a port that has news. */
export function newsLine(game: Game, { island, what, good, times }: PortNews): string {
  // A trader is talking, and sending the player somewhere they will have to find.
  const news = MEETING_WORDS.news(
    chartedName(game, island),
    NEWS[what].about,
    GOODS[good].name.toLowerCase(),
    times > 1,
  );
  const hull = outOfReach(game, landOf(game, island));
  return hull ? `${news} ${hull}` : news;
}

// The rest are said as a meeting ends, so the boat has to be named.

export const gaveInLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.gaveIn, game, boat);

export const stoodUpLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.stoodUp, game, boat);

export function partedLine(game: Game, id: number): string {
  const boat = boatById(game, id);
  const { parted } = MEETING_WORDS;
  return oneOf(boat.captain === undefined ? parted[mannerOf(boat)] : AT_SEA.parted, game, id);
}

export const refusedLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.refusedToll, game, boat);

/** Who the other ship is, if it was sent to fight over an island, or is a patrol that starts a fight. */
export function sentLine(game: Game, { boat, ships, first }: Joined): string | null {
  const kind = ships.find((s) => s.boat)?.boat?.kind;
  // If they have won already, the boat has gone home, and whose it was is told with what came of it.
  const flag = game.boats.find((b) => b.id === boat)?.flag;
  if (kind === "warden") return AT_WORKS.met;
  if (flag && game.hub.fight === "rivals") return AT_WORKS.rivals(shortOf(flag));
  if (kind === "patrol") return flag && first === "them" ? ATTACK.patrol(shortOf(flag)) : null;
  if (kind !== "raider" && kind !== "militia") return null;
  if (!flag) return SENT_WORDS[kind];
  return (kind === "raider" ? ATTACK.meets : ATTACK.guards)(shortOf(flag));
}
