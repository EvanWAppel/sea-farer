import { MEETING_WORDS } from "../content/boats";
import { type Boat, boatById, type Game } from "../sim/state";

/**
 * One of several lines that would all do. It hangs on the moment and the boat, and no time passes in
 * a meeting, so the same line stays up for as long as the dialog does.
 */
function oneOf<T>(lines: readonly T[], { tick }: Pick<Game, "tick">, boat: number): T {
  const mixed = Math.imul(tick + boat * 7919 + 1, 0x9e3779b1) >>> 16;
  return lines[mixed % lines.length] as T;
}

/** Whose words a boat uses. Those sent to fight over an island are never hailed, so only two have any. */
const mannerOf = ({ kind }: Boat) => (kind === "pirate" ? "pirate" : "trader");

const metBy = (game: Game): Boat => {
  if (!game.meeting) throw new Error("there is nobody to talk to");
  return boatById(game, game.meeting.boat);
};

/** The first thing said, by them if they did the hailing. */
export function openingLine(game: Game): string {
  const boat = metBy(game);
  const { greeting, toll } = MEETING_WORDS;
  return oneOf(game.meeting?.by === "them" ? toll.lines : greeting[mannerOf(boat)], game, boat.id);
}

export function rumourLine(game: Game, island: string): string {
  return oneOf(MEETING_WORDS.rumour, game, metBy(game).id)(island);
}

/** What they say when there is nothing left to tell. Stranger toward the rim. */
export function gossipLine(game: Game): string {
  const ring = game.world.regions[game.region]?.ring;
  if (!ring) throw new Error(`no region ${game.region}`);
  // Hardly anyone sails the hub, and those who do have come from just outside it.
  return oneOf(MEETING_WORDS.gossip[ring === "hub" ? "inner" : ring], game, metBy(game).id);
}

// The rest are said as a meeting ends, so the boat has to be named.

export const gaveInLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.gaveIn, game, boat);

export const stoodUpLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.stoodUp, game, boat);

export const partedLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.parted[mannerOf(boatById(game, boat))], game, boat);

export const refusedLine = (game: Game, boat: number): string =>
  oneOf(MEETING_WORDS.refusedToll, game, boat);
