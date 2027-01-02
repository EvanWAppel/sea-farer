import type { Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import {
  breath,
  HILT,
  jiro,
  labels as l,
  locals,
  moments,
  noOffence,
  notices,
  offence,
  rules as r,
  shop,
  words as w,
} from "../../content/seas/up-to-the-hilt-words";
import { dist } from "../geometry";
import { next } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { Island, World } from "../world";

export function chart(world: World) {
  for (const c of locals) {
    const land = world.islands.find(
      (i) => i.name === c.former && world.regions[i.region]?.name === HILT,
    );
    if (land) land.name = c.island;
  }
}
const nameOf = (g: Game, id: number) => g.world.islands.find((i) => i.id === id)?.name;
const log = (text: string): GameEvent => ({ type: "claim-log", text });
const facts = (g: Game) => g.seas[HILT]?.facts;
function memory(g: Game) {
  const m = g.seas[HILT];
  if (!m) throw Error("missing stopover");
  return m;
}
function heard(g: Game, id: number) {
  const m = g.seas[HILT];
  return m?.answers[id] !== undefined || m?.facts[`heard${id}`] === true;
}
function ready(g: Game, pending?: number) {
  return locals.slice(1).every((c) => {
    const land = g.world.islands.find((i) => i.name === c.island);
    return (
      land &&
      (land.id === pending || (heard(g, land.id) && g.holdings.some((h) => h.island === land.id)))
    );
  });
}
/** Bought or taken, the other three still have to be asked about the sword before the shop will talk. */
export function quest(g: Game, island: string) {
  const land = g.world.islands.find((i) => i.name === island);
  if (!land) return;
  if (island === shop.island)
    return g.claims.conflicts.some((c) => c.island === land.id && c.result === null) && !ready(g)
      ? null
      : undefined;
  const claimed = g.claims.problems.some((p) => p.island === land.id && p.claimed);
  return claimed && !heard(g, land.id) ? "open" : undefined;
}
export function noteAfter(g: Game, id: number) {
  return !facts(g)?.note && ready(g, id) ? { after: w.note, unseen: true } : {};
}
export function invitation(g: Game) {
  if (memory(g).facts.note || !ready(g)) return;
  memory(g).facts.note = true;
  return w.note;
}
export function canOffer(g: Game, id: number) {
  return nameOf(g, id) !== shop.island || (!facts(g)?.asked && !ready(g));
}
export function asked(g: Game) {
  memory(g).facts.asked = true;
  return [];
}
export function activities(
  g: Game,
  _tools: SeaTools,
  here: Island | undefined,
): { island: number | string; card: Step }[] {
  const m = g.seas[HILT];
  if (!m) return [];
  if (g.world.regions[g.region]?.name === HILT && m.facts.blocked && !g.ship.anchored)
    return [
      {
        island: shop.island,
        card: { text: l.guards, choices: [{ says: l.bow, after: l.blink, act: clear }] },
      },
    ];
  if (
    !here ||
    g.world.regions[here.region]?.name !== HILT ||
    here.name === shop.island ||
    heard(g, here.id) ||
    !g.claims.problems.some((p) => p.island === here.id && p.claimed)
  )
    return [];
  const person =
    here.name === breath.island ? jiro : here.name === offence.island ? offence : noOffence;
  const text = person === jiro ? w.tome.sword : person === offence ? w.isobe.sword : w.hatano.sword;
  const card: Step =
    m.facts.asking === here.id
      ? {
          speaker: person,
          text,
          choices: [{ says: l.quiet, ...noteAfter(g, here.id), act: confide }],
        }
      : {
          speaker: person,
          text:
            person === jiro
              ? w.tome.guard
              : person === offence
                ? offence.greeting
                : noOffence.greeting,
          choices: [
            {
              says: l.ask,
              act: (game, id) => {
                memory(game).facts.asking = id;
                return [];
              },
            },
          ],
        };
  return [{ island: here.id, card }];
}
function confide(g: Game, id: number) {
  const f = memory(g).facts;
  delete f.asking;
  f[`heard${id}`] = true;
  const text = invitation(g);
  return text ? [log(text)] : [];
}
export function prepare(g: Game, initial: Conflict, contest: readonly Step[]) {
  if (!ready(g)) return;
  const m = memory(g);
  if (typeof m.facts.moment === "number") return contest[m.facts.moment];
  if (m.pressed) return { ...initial, turns: [w.shut, w.listen, w.beach] };
  return initial;
}
export function retry() {
  return [];
}
export function advance(g: Game) {
  const f = memory(g).facts;
  f.moment = Number(f.moment) + 1;
  return [];
}
export function onAnswer(g: Game, { step }: ClaimResponse, { passQueues }: SeaTools) {
  if (step !== "conflict") return [];
  const m = memory(g);
  if (m.settled === null) {
    m.facts.moment = 0;
    return [];
  }
  if (m.facts.moment === undefined) {
    m.facts.end = "doors";
    return [];
  }
  delete m.facts.moment;
  m.facts.end = "battle";
  const events: GameEvent[] = [];
  const until = g.tick + ticksIn(r.day);
  while (g.tick < until) {
    g.tick++;
    events.push(...passQueues(g));
  }
  return events;
}
function arrival(g: Game, id: number) {
  const m = g.seas[HILT];
  const name = nameOf(g, id);
  if (name === breath.island && m?.pressed && !m.facts.listened)
    return { key: "listened", lines: [w.tome.draw] };
  if (name === offence.island && m?.facts.check && !m.facts.light)
    return { key: "light", lines: [l.light] };
  if (name === shop.island && m?.facts.end && !m.facts.home)
    return {
      key: "home",
      lines:
        m.facts.end === "doors" ? w.afterwards.doors : [...w.afterwards.battle, w.oribe.battle],
    };
  const contact = notices.find((c) => c.island === name);
  const key = `met${id}`;
  if (contact && !m?.facts[key] && !g.claims.problems.some((p) => p.island === id && p.claimed))
    return { key, lines: [contact.notice, contact.first] };
}
export function landing(g: Game, id: number) {
  const a = arrival(g, id);
  if (a) return { lines: a.lines };
}
export function visit(g: Game, id: number) {
  if (nameOf(g, id) === noOffence.island && facts(g)?.light && !facts(g)?.melon)
    return { label: l.report, speaker: noOffence.name, lines: [l.light, l.melon] };
}
export function onAnchor(g: Game, id: number): undefined {
  const f = memory(g).facts;
  if (f.blocked) clear(g);
  delete f.guest;
  if (f.end && (id === g.home || nameOf(g, id) === l.prompt)) f.guest = id;
}
function guest(g: Game) {
  if (!g.ship.anchored) return;
  const m = memory(g);
  if (!m.facts.end) return;
  const id = m.facts.guest;
  if (typeof id !== "number") return;
  if (!m.facts.ferry && nameOf(g, id) === l.prompt)
    return { key: "ferry", speaker: l.nib, lines: [l.ferry, w.ferry] };
  if (id === g.home && m.replied && !m.facts.visited)
    return {
      key: "visited",
      speaker: l.arcadia,
      lines: [l.visitors[m.facts.end === "doors" ? "doors" : "battle"]],
    };
}
export function aboard(g: Game): Speech | undefined {
  return guest(g);
}
export function onTalk(g: Game, kind: TalkKind, id: number | undefined): undefined {
  const m = memory(g);
  if (kind === "visit" && id === undefined) {
    const a = guest(g);
    if (a) m.facts[a.key] = true;
  }
  if (id === undefined) return;
  if (kind === "landing") {
    const a = arrival(g, id);
    if (a) m.facts[a.key] = true;
  }
  if (nameOf(g, id) === noOffence.island) {
    if (kind === "second" && m.facts.end === "battle") m.facts.check = true;
    if (kind === "visit") m.facts.melon = true;
  }
}
function stock(g: Game) {
  const end = facts(g)?.end;
  return end === "doors" ? r.plenty : end === "battle" ? r.few : 0;
}
export const inStock = (g: Game) => Number(facts(g)?.swords ?? 0) < stock(g);
export function buySword(g: Game) {
  const f = memory(g).facts;
  f.swords = Number(f.swords ?? 0) + 1;
  return [log(w.oribe.sale)];
}
function clear(g: Game) {
  const f = memory(g).facts;
  delete f.blocked;
  delete f.x;
  delete f.y;
  delete f.wait;
  f.passed = true;
  return [log(l.blink)];
}
export function onSail(g: Game) {
  const f = memory(g).facts;
  const centre = g.world.regions[g.region];
  if (!centre) return [];
  const distance = dist(g.ship, centre);
  if (distance > r.clear) {
    if (f.blocked) clear(g);
    delete f.passed;
  }
  if (g.ship.anchored && !f.blocked) return [];
  if (distance < r.channel && !f.passed && g.ship.sail && !f.blocked) {
    Object.assign(f, { blocked: true, x: g.ship.x, y: g.ship.y });
    delete g.course;
    g.ship.speed = 0;
    return [log(l.guards)];
  }
  if (f.blocked) {
    Object.assign(g.ship, { x: f.x, y: f.y, speed: 0 });
    f.wait = g.ship.sail === 0 ? Number(f.wait ?? 0) + 1 : 0;
    if (f.wait >= r.wait) return clear(g);
  } else if (g.tick % r.squall === 0) {
    g.ship.speed *= r.slow;
    return [log(l.rain)];
  }
  return [];
}
export function valid(g: Game) {
  const f = memory(g).facts;
  const end = g.claims.conflicts.find((c) => nameOf(g, c.island) === shop.island)?.result;
  return (
    f.end === (end ?? undefined) &&
    (!f.blocked || (Number.isFinite(f.x) && Number.isFinite(f.y))) &&
    (f.moment === undefined || (!end && typeof f.moment === "number" && !!moments[f.moment])) &&
    (f.swords === undefined ||
      (typeof f.swords === "number" &&
        Number.isInteger(f.swords) &&
        f.swords > 0 &&
        f.swords <= stock(g)))
  );
}
export const honest = (g: Game) => facts(g)?.end === "doors";
export const parley = (g: Game) => honest(g) && next(g.rng) < r.talk;
export const boarding = (g: Game) => 1 + Number(facts(g)?.swords ?? 0) * r.boarding;
export function beforeFight(g: Game, boat: number, ratio: number) {
  const f = facts(g);
  if (f?.end !== "battle" || Math.abs(ratio - 1) > r.match) return;
  if (next(g.rng) < r.bluff) return { withdraw: true, line: l.gone };
  f.late = boat;
  return { withdraw: false, line: l.late };
}
export function lateShot(g: Game) {
  const late = facts(g)?.late;
  return late !== undefined && g.battle?.fighters.some((b) => b.boat === late) === true;
}
export function onBattle(g: Game) {
  delete memory(g).facts.late;
  return [];
}
