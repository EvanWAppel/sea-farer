import { SEA_CLAIMS, type Speech } from "../content/claiming";
import { DEEP, type Giver, PILOTS } from "../content/deep";
import { HULLS } from "../content/hulls";
import { labels as skathe } from "../content/seas/blue-murder-words";
import { PEOPLE_WORDS } from "../content/ur-people";
import { moor } from "./berth";
import { dist, type Vec } from "./geometry";
import { barred } from "./inner";
import { onRim } from "./regions";
import { localMemory, resultOf } from "./sea-memory";
import type { Game, GameEvent } from "./state";
import { atCoast, islandById, regionAt } from "./world";

const givers = Object.keys(PILOTS) as Giver[];

/** Sea records give the date. Remember the order as each arrives, even on a stopped clock. */
export function blessings(g: Pick<Game, "seas" | "deep">): readonly Giver[] {
  const { order } = g.deep;
  const more = givers.filter((k) => g.seas[k]?.facts.blessing === true && !order.includes(k));
  if (!more.length) return order;
  return [...order, ...more.sort((a, b) => (g.seas[a]?.settled ?? 0) - (g.seas[b]?.settled ?? 0))];
}
export function deepPilot(g: Game) {
  const fourth = blessings(g)[DEEP.count - 1];
  return fourth && PILOTS[fourth];
}
// Both porches have a welcome. The pilot speaks before the first of the two.
export function firstPorch(g: Game) {
  const f = g.seas["Fixing To"]?.facts;
  return !f?.Ours && !f?.Theirs && !f?.ledger && !f?.read;
}
export const withoutGuide = (g: Game) => !g.deep.legacy && !deepPilot(g);

/** Fixtures start with four gifts. No fictitious decisions, claims or perks. */
export function givePassage(g: Game) {
  g.deep.order = givers.slice(0, DEEP.count);
  g.deep.sent = true;
}
function giver(g: Game, sea: Giver) {
  const name = PILOTS[sea].giver;
  const source = SEA_CLAIMS.find((s) => s.sea === sea);
  if (!source) return name;
  const end = resultOf(g, source);
  if (sea === "Greenwood")
    return end === "mulch" ? DEEP.mulch : end === "skelly" ? DEEP.skelly : name;
  return name;
}
function guest(g: Game, sea: Giver) {
  const who = giver(g, sea);
  const source = SEA_CLAIMS.find((s) => s.sea === sea);
  if (sea === "The Small Hours" && g.seas[sea]?.facts.ending === "handed")
    return DEEP.note(DEEP.flue, who);
  if (sea === "Blue Murder" || sea === "The Afterglow") {
    const host = g.world.islands.find((i) => i.name === source?.conflict?.island);
    const local = host && localMemory(g, host.id);
    if (local && (local.replacement || (sea === "Blue Murder" && local.contact.name !== who)))
      return DEEP.note(local.contact.name, who);
  }
  return who;
}
export function noteBlessings(g: Game, events: GameEvent[]) {
  const order = blessings(g);
  if (order === g.deep.order) return;
  for (const sea of order.slice(g.deep.order.length)) {
    const previous = g.deep.order.at(-1);
    const who = giver(g, sea);
    const text = !previous
      ? `${who} · ${DEEP.first}`
      : previous === "The Bleeding Edge" && sea === "The Afterglow"
        ? `${who} · ${DEEP.sauce}`
        : DEEP.heard(who, giver(g, previous));
    events.push({ type: "claim-log", text });
    g.deep.order.push(sea);
    if (g.deep.order.length === DEEP.count) {
      const posted = sea === "Blue Murder" && g.seas[sea]?.facts.post;
      const port = g.world.islands.find((i) =>
        posted ? i.name === skathe.town : g.ship.anchored && atCoast(i, g.ship),
      );
      if (port) g.deep.quay = port.id;
    }
  }
}
export function passageSpeech(g: Game): Speech | undefined {
  if (g.deep.lost)
    return {
      speakers: [DEEP.crew, DEEP.crew, DEEP.harbourmaster],
      lines: [DEEP.wave, DEEP.land, DEEP.master],
    };
  if (
    g.deep.sent ||
    ![g, ...g.laidUp, ...g.captains].some(({ ship }) => HULLS[ship.kind].draft === "ocean")
  )
    return;
  const four = blessings(g).slice(0, DEEP.count);
  const last = four[DEEP.count - 1];
  if (!last) return;
  const pilot = PILOTS[last];
  const where =
    g.deep.quay === undefined
      ? (SEA_CLAIMS.find((s) => s.sea === last)?.conflict?.island ?? last)
      : islandById(g.world, g.deep.quay).name;
  return {
    scene: DEEP.harbour(
      where,
      four.map((s) => guest(g, s)),
    ),
    speakers: [PEOPLE_WORDS.cook, DEEP.quay, pilot.name, DEEP.quay, DEEP.quay, DEEP.quay],
    lines: [
      DEEP.bernard,
      DEEP.home(
        four.slice(0, -1).map((s) => PILOTS[s].name),
        pilot.name,
      ),
      pilot.line,
      ...DEEP.last,
    ],
  };
}
export const needsGuide = (g: Game, at: Vec) =>
  Math.hypot(at.x, at.y) < DEEP.line && withoutGuide(g);
export function deepWarning(g: Game, at?: Vec) {
  if ((at && onRim(regionAt(g.world, at))) || !withoutGuide(g)) return null;
  return DEEP.warning(blessings(g).length);
}

/** Only an inward crossing can be refused, however the ship got there. */
export function crossingBar(g: Game, ship: Game["ship"], from: Vec, to: Vec) {
  if (Math.hypot(from.x, from.y) >= DEEP.line && needsGuide(g, to)) return "pilot";
  return barred(g, ship, from, to) ? "blockade" : null;
}

export function lostAtSea(g: Game, from: Vec, bar = crossingBar(g, g.ship, from, g.ship)) {
  if (bar !== "pilot") return false;
  const { ship, world, deep } = g;
  const rim = world.islands.filter((i) => {
    const sea = world.regions[i.region];
    return sea && onRim(sea);
  });
  const shore =
    rim.find((i) => i.id === deep.shore) ??
    rim.reduce((a, b) => (dist(a, from) < dist(b, from) ? a : b));
  const heading = Math.atan2(ship.y - shore.y, ship.x - shore.x);
  Object.assign(ship, moor(shore, heading, ship.kind), {
    heading,
    speed: 0,
    turn: 0,
    rudder: 0,
    sail: 0,
    anchored: false,
    aground: null,
  });
  delete ship.rounding;
  delete ship.departure;
  delete g.course;
  g.work = null;
  deep.lost = true;
  return true;
}
