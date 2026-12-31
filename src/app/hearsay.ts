import { start } from "../content/empire-words";
import { GOODS } from "../content/goods";
import { type DeedId, ENVOY, HEARD, NOTIFIED, RUMOURS, VOICES } from "../content/power-words";
import { NEWS, type PowerId, type TermsKind } from "../content/powers";
import { dist } from "../sim/geometry";
import { powerOf } from "../sim/powers";
import { landOf, regionOf } from "../sim/regions";
import type { Command, Game, GameEvent, PortNews, Power, Side } from "../sim/state";
import { chartedName, crewName } from "./places";
import { type Deed, leftOf, shortOf } from "./powers";
import { hullWanted } from "./words";

/** What the player gets to hear of the powers, and what the powers have heard of the player. */

/** What the powers do among themselves. */
export type Rumour = Extract<GameEvent, { type: "taken" | "fell" | "powers-war" | "powers-peace" }>;

/** Things between them and the player. */
export type Dealt = Extract<
  GameEvent,
  { type: "terms" | "tribute" | "tribute-over" | "envoy" | "answered" }
>;

/** Something heard, and when. */
export interface Heard {
  tick: number;
  text: string;
  /** Whoever it is about. */
  of: readonly PowerId[];
}

/** How a power stood toward the player before something happened. */
interface Stood extends Pick<Power, "id" | "view" | "wants"> {
  kind: TermsKind;
  /** Who was paying whom tribute, if anybody was. */
  pays: Side | null;
}

export const standings = (game: Game): Stood[] =>
  game.powers.map(({ id, view, wants, terms }) => {
    return { id, view, wants, kind: terms.kind, pays: terms.tribute?.by ?? null };
  });

const mine = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

/** Whether an island is near enough to the player, or to anything of theirs, for word of it to get about. */
function isNear(game: Game, island: number): boolean {
  const land = landOf(game, island);
  const from = [game.ship, ...mine(game).map((id) => landOf(game, id))];
  return from.some((at) => dist(at, land) <= HEARD.news);
}

/** Whether the player would hear of something happening on an island: they have been there, or live close by. */
const isKnown = (game: Game, island: number): boolean =>
  landOf(game, island).seen || isNear(game, island);

/** Whether the player has anything in the region an island is in. */
const isAmongYours = (game: Game, island: number): boolean =>
  mine(game).some((id) => regionOf(game, id) === regionOf(game, island));

/** Whether word of this gets to the player at all. Who has taken what does, sooner or later. */
export function isHeard(game: Game, event: Rumour): boolean {
  if (event.type === "fell" || event.type === "taken") return true;
  const { between } = event;
  return game.domains.some((d) => between.includes(d.by) && isKnown(game, d.island));
}

/** Whether it is worth saying at sea. What happens to islands that mean nothing to the player can be read. */
export const isTold = (game: Game, event: Rumour): boolean =>
  event.type !== "taken" || isKnown(game, event.island) || isAmongYours(game, event.island);

export function doingLine(game: Game, event: Rumour): Omit<Heard, "tick"> {
  switch (event.type) {
    case "taken": {
      const { by, from, island } = event;
      const text = RUMOURS.taken(shortOf(by), crewName(game, island), from && shortOf(from));
      return { text, of: from ? [by, from] : [by] };
    }
    case "fell":
      return { text: RUMOURS.fell(shortOf(event.power)), of: [event.power] };
    case "powers-war":
    case "powers-peace": {
      const [a, b] = event.between;
      const words = event.type === "powers-war" ? RUMOURS.war : RUMOURS.peace;
      return { text: words(shortOf(a), shortOf(b)), of: event.between };
    }
  }
}

/** News of a port, which only gets here from close by. Its prices will have moved on before it gets further. */
export function portLine(game: Game, { island, what, good, times }: PortNews): string | null {
  if (!isNear(game, island)) return null;
  const { about } = NEWS[what];
  const [name, called] = [chartedName(game, island), GOODS[good].name.toLowerCase()];
  const text = RUMOURS.port(name, about, called, times > 1);
  const hull = hullWanted(game, island);
  return hull ? `${text} ${RUMOURS.portFar(hull)}` : text;
}

/** Several things that have happened, in one notice: the latest of them, and how many more there are. */
export function rumourNotice(lines: readonly string[]): string {
  const more = lines.length - HEARD.notice;
  const latest = lines.slice(-HEARD.notice);
  return [...latest, ...(more > 0 ? [RUMOURS.more(more)] : [])].join(" ");
}

/** Whose truces with the player have just run out, all at once. One alone is told like any other news. */
export function trucesOver(game: Game, all: readonly Dealt[], before: readonly Stood[]): PowerId[] {
  const over = all.flatMap(({ type, power }) =>
    type === "terms" &&
    before.some((p) => p.id === power && p.kind === "truce") &&
    powerOf(game, power).terms.kind === "peace" &&
    game.domains.some((d) => d.by === power)
      ? [power]
      : [],
  );
  return over.length > 1 ? over : [];
}

/** What the player is told when something between them and a power changes by itself. */
export function dealtLine(game: Game, event: Dealt, before: readonly Stood[]): string | null {
  const them = shortOf(event.power);
  const was = before.find((p) => p.id === event.power);
  // Whatever there was with somebody who has gone is over. That they have gone is news enough.
  if (!game.domains.some((d) => d.by === event.power)) return null;
  switch (event.type) {
    case "terms": {
      if (event.kind === "war")
        return event.by === "you"
          ? NOTIFIED.warYours(them)
          : `${NOTIFIED.war(them)} “${VOICES[event.power].declares}”`;
      if (was?.kind === "pact") return NOTIFIED.pactOver(them);
      return was?.kind === "truce" ? NOTIFIED.truceOver(them) : null;
    }
    case "tribute-over":
      // A war stops it as well, and is told by itself.
      return tributeLine(
        them,
        was?.pays ?? "you",
        event.paid,
        powerOf(game, event.power).terms.kind,
      );
    case "envoy":
      return NOTIFIED.envoy(them);
    // Only ever said in answer to the player.
    case "tribute":
    case "answered":
      return null;
  }
}

function tributeLine(them: string, pays: Side, paid: boolean, kind: TermsKind): string | null {
  if (kind === "war") return null;
  // A truce or a pact still keeps their fleets at home.
  return paid
    ? NOTIFIED.tributeDone[pays](them, kind === "peace" || kind === "neutral")
    : NOTIFIED.tributeBroken[pays](them);
}

/** What a power says to whatever the player has just put to it, or told it. */
export function replyTo(events: readonly GameEvent[], command: Command): string | null {
  if (events.some((e) => e.type === "refused")) return null;
  if (command.type === "answer")
    return command.yes
      ? quoted(command.to, VOICES[command.to].agrees)
      : ENVOY.refused(shortOf(command.to));
  if (command.type === "declare") return NOTIFIED.warYours(shortOf(command.on));
  const answered = events.find((e) => e.type === "answered");
  if (!answered) return null;
  const { power, to, yes } = answered;
  const voice = VOICES[power];
  return quoted(power, to === "gift" ? voice.thanks : yes ? voice.agrees : voice.refuses);
}

const quoted = (id: PowerId, words: string): string => `${start(shortOf(id))}: “${words}”`;

/** Envoys who have just gone home without an answer, and whether that is held against the player. */
export const ignoredBy = (
  game: Game,
  before: readonly Stood[],
): { id: PowerId; minds: boolean }[] =>
  before
    .filter(({ id, wants }) => wants && !powerOf(game, id).wants && game.tick >= wants.until)
    .map(({ id, wants }) => ({ id, minds: wants?.what === "tribute" }));

/** What each order that moves somebody's opinion was, to them. */
const DEED_OF: Partial<Record<Command["type"], DeedId>> = {
  gift: "gift",
  propose: "squeezed",
  answer: "refused",
  declare: "declared",
  buy: "trade",
  sell: "trade",
  demand: "boats",
  attack: "boats",
  choose: "chosen",
};

/** What the player did, for somebody whose opinion has just moved. Orders in a fight can be about either. */
function deedOf(
  command: Command | null,
  events: readonly GameEvent[],
  aboutIsland: boolean,
): DeedId {
  if (!command) return events.some((e) => e.type === "tribute-over") ? "unpaid" : "ignored";
  if (command.type === "assault") return aboutIsland ? "islands" : "meddled";
  return DEED_OF[command.type] ?? (aboutIsland ? "islands" : "boats");
}

/** Smaller moves than this, without an order, are only opinions wearing off. */
const DRIFT = 1;

/**
 * What has just changed anybody's mind, and by how much. Whoever it moved most is who it was done to;
 * their enemies feel some of it the other way, and a broken treaty is everybody's business.
 */
export function deedsSince(
  game: Game,
  before: readonly Stood[],
  events: readonly GameEvent[],
  command: Command | null,
  aboutIsland = false,
): Deed[] {
  const least = command ? 0.001 : DRIFT;
  const moved = before
    .map(({ id, view }) => ({ id, by: powerOf(game, id).view - view }))
    .filter((m) => Math.abs(m.by) >= least)
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const [lead] = moved;
  if (!lead) return [];
  const broke = before.some(
    ({ id, kind, pays }) =>
      (kind === "truce" || kind === "pact" || pays === "you") &&
      events.some(
        (e) => e.type === "terms" && e.power === id && e.kind === "war" && e.by === "you",
      ),
  );
  const main = deedOf(command, events, aboutIsland);
  const at = game.tick;
  return moved.map(({ id, by }) => {
    if (Math.sign(by) !== Math.sign(lead.by))
      return { power: id, by, at, what: by > 0 ? "foes" : "friends" };
    return { power: id, by, at, what: id === lead.id || !broke ? main : "breach" };
  });
}

/** Add what has just been done to what is left of what was done before, the same things together. */
export function remember(deeds: readonly Deed[], more: readonly Deed[]): Deed[] {
  const all = deeds.map((d) => ({ ...d }));
  for (const deed of more) {
    const same = all.find((d) => d.power === deed.power && d.what === deed.what);
    if (same) Object.assign(same, { by: leftOf(same, deed.at) + deed.by, at: deed.at });
    else all.push({ ...deed });
  }
  return all;
}
