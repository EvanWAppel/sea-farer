import { EDGE_CARD } from "../content/edge-words";
import { GOODS } from "../content/goods";
import { BEASTS, FOLLOWER, RELICS, RIM_SEA } from "../content/rim";
import { calmAt, isFond } from "../sim/beasts";
import type { Command } from "../sim/game";
import { dist } from "../sim/geometry";
import { barToFeed, type Relic, relicInReach } from "../sim/relics";
import type { Beast, Game } from "../sim/state";
import { whyNot } from "./trial";
import { bearing, daysUntil } from "./words";

/** What is close by of the old machinery, or of what lives out there, and what can be done about it. */
export interface EdgeReport {
  kind: "relic" | "beast";
  name: string;
  about: string;
  /** How things stand with it now. */
  now: string;
  /** What it can be given, and why not, if it can't. */
  give: { says: string; order: Command; bar: string | null } | null;
  /** Whether what it needs first is for the ship to stop. */
  anchor: boolean;
}

/** A stretch of days in words, down to the hour: there is no telling the minutes out there. */
export function stretch(days: number): string {
  const hours = Math.max(1, Math.round(days * 24));
  if (hours < 24) return hours === 1 ? "an hour" : `${hours} hours`;
  const whole = Math.round(days * 2) / 2;
  return whole === 1 ? "a day" : `${whole} days`;
}

const COMPASS = [
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
];
/** A way in words, to the nearest of eight. */
export const wayWords = (angle: number): string =>
  COMPASS[Math.round(bearing(angle) / 45) % 8] as string;

/** The nearest thing that can be fed has the card, then whichever beast can be seen. */
export function edgeHere(game: Game): EdgeReport | null {
  const relic = relicInReach(game);
  if (relic) return relicReport(game, relic);
  const near = game.beasts
    .filter((b) => b.known && dist(b, game.ship) <= RIM_SEA.seen[b.kind])
    .sort((a, b) => dist(a, game.ship) - dist(b, game.ship))[0];
  return near ? beastReport(game, near) : null;
}

function relicReport(game: Game, relic: Relic): EdgeReport {
  const { id, kind, until } = relic;
  const { name, about, eats, amount, days } = RELICS[kind];
  const what = `${amount} ${GOODS[eats].name.toLowerCase()}`;
  const order: Command = { type: "feed", relic: id };
  const why = barToFeed(game, relic);
  return {
    kind: "relic",
    name,
    about: `${about} ${EDGE_CARD.eats(what, stretch(days))}`,
    now: until === null ? EDGE_CARD.idle : EDGE_CARD.going(stretch(daysUntil(game, until))),
    give: { says: EDGE_CARD.feed(what), order, bar: why && whyNot("feed", why) },
    anchor: why === "not-stopped",
  };
}

function beastReport(game: Game, beast: Beast): EdgeReport {
  const { kind } = beast;
  const report = { kind: "beast", ...BEASTS[kind], give: null, anchor: false } as const;
  if (kind === "hush") {
    const inside = calmAt(game, game.ship) < 0.5;
    const now = inside ? EDGE_CARD.inside : EDGE_CARD.outside(wayWords(beast.heading));
    return { ...report, now };
  }
  if (kind === "visitor") {
    return { ...report, now: EDGE_CARD.dusk(stretch(daysUntil(game, beast.until))) };
  }
  if (game.tick >= beast.until) return { ...report, now: EDGE_CARD.bored };
  if (isFond(beast)) return { ...report, now: EDGE_CARD.fond };
  const { provisions } = game.ship.hold;
  const amount = Math.min(FOLLOWER.fill - beast.had, Math.max(1, provisions));
  const order: Command = { type: "jettison", good: "provisions", amount };
  const bar = provisions === 0 ? EDGE_CARD.noFood : null;
  const about = `${BEASTS.follower.about} ${EDGE_CARD.manners}`;
  const now = EDGE_CARD.hungry(FOLLOWER.fill - beast.had);
  return { ...report, about, now, give: { says: EDGE_CARD.throw(amount), order, bar } };
}
