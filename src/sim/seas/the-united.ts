import type { Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { STABILITY } from "../../content/holdings";
import { links } from "../../content/seas/sea-links";
import {
  applause,
  fleet as f,
  locals,
  nadia,
  rules as r,
  scenes as s,
  serafina,
  UNITED,
  words as w,
} from "../../content/seas/the-united-words";
import { TICKS_PER_SECOND } from "../../content/tuning";
import { dist, type Vec } from "../geometry";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { Region, World } from "../world";
import { diver, validDive } from "./dive";
import { invitedHost } from "./invitation";
import { promoted } from "./much-obliged-water";

function islandById(world: World, id: number) {
  const land = world.islands.find((i) => i.id === id);
  if (!land) throw Error("missing island");
  return land;
}

const memory = (g: Game) => g.seas[UNITED];
const facts = (g: Game) => memory(g)?.facts;
function record(g: Game) {
  const state = facts(g);
  if (!state) throw Error("missing sea");
  return state;
}
const has = (g: Game, key: string) => g.claims.conflicts.some((c) => c.result === key);
export const occupied = (g: Game) => !!facts(g)?.office;
export const better = (g: Game) => facts(g)?.end === "better";
export const plain = (g: Game) => facts(g)?.end === "plain";
export const log = (text: string): GameEvent => ({ type: "claim-log", text });
export const gone = (g: Game, island: string) => !!facts(g)?.[island];
const lodgers = (g: Game) => locals.slice(1, -1).filter((c) => gone(g, c.island));
const full = (g: Game) => lodgers(g).length === locals.length - 2;
export function first(g: Game): Speech {
  const grand =
    !g.domains.length &&
    g.world.islands.every(
      (i) =>
        i.id === g.home ||
        g.world.regions[i.region]?.ring === "hub" ||
        g.holdings.some((h) => h.island === i.id),
    );
  return {
    speaker: w.poster,
    scene: applause[0],
    lines: [[applause[1], grand && w.tall].filter(Boolean).join(" ")],
    answers: [
      { label: w.more, reply: [...(has(g, "forged") ? [w.nerves] : []), ...applause.slice(2)] },
      { label: w.skip, reply: [] },
    ],
  };
}
export function contact(g: Game, c: Contact): Contact {
  if (c.island === "Datum" && occupied(g)) return serafina;
  if (c.island === "Bonifaz" && gone(g, c.island)) return { ...c, name: w.names };
  return c;
}
export function welcome(g: Game, c: Contact, perks: readonly string[], id: number) {
  const local = c.name === serafina.name ? serafina : locals.find((l) => l.island === c.island);
  if (!local) return {};
  const after = c.island === "Vacancies" ? facts(g)?.vote : gone(g, c.island);
  const line = plain(g)
    ? local.plain
    : better(g)
      ? local.better
      : (after && local.after) || local.greeting;
  const opening = [
    c.opening,
    perks.includes("Open House") && links.quay,
    c.island === "Ovation" && !after && perks.includes("Skeptic") && w.crowd,
    memory(g)?.bought.includes(id) &&
      "ask" in local &&
      c.island !== "Vacancies" &&
      [w.fittings, local.ruler].join(" · "),
    plain(g) && w.worry,
  ]
    .filter(Boolean)
    .join(" ");
  return { line, opening };
}
export function visit(g: Game, id: number) {
  const land = islandById(g.world, id);
  const c = locals.find((l) => l.island === land.name);
  if (!c) return;
  const state = facts(g);
  const lines: string[] = [];
  if (land.name === "Vacancies") {
    lines.push(...lodgers(g).map((l) => l.ruler));
    if (memory(g)?.pressed) lines.push(s.round);
    if (state?.vote)
      lines.push(
        w.slot,
        s.leader,
        s.sink,
        w.wall,
        s.ballot,
        w.ballot,
        memory(g)?.pressed ? w.chairs : w.circle,
      );
  } else if (land.name === "Datum" && occupied(g)) {
    lines.push(w.desk);
    if (state?.end) lines.push(plain(g) ? locals[0].plain : locals[0].better);
    else lines.push(w.stair);
    if (has(g, "mandate")) lines.push(w.ogdo);
  }
  const tv = gone(g, land.name) ? w.harbour : c.ruler;
  lines.push([w.tv, tv].join(" · "));
  if (state?.end) lines.push(plain(g) ? w.ladder : w.night);
  if (state?.lost) lines.push(nadia.lost);
  lines.push(nadia.hatch);

  return {
    speaker: w.seller,
    label: w.hatch,
    lines,
    answers: [
      { label: w.who, reply: [nadia.us] },
      { label: w.shot, reply: [nadia.torpedo] },
      { label: w.sound, reply: [w.depths] },
      { label: w.leave, reply: [] },
    ],
  };
}
export function onTalk(
  g: Game,
  kind: TalkKind,
  _id: number | undefined,
  choice: number | null,
): undefined {
  if (kind !== "visit") return;
  const state = record(g);
  delete state.lost;
  if (choice === 2) for (const b of r.banks) state[`seen${b.x}`] = true;
}
export function canOffer(g: Game, id: number) {
  return islandById(g.world, id).name !== "Vacancies" || full(g);
}
export function onClaim(g: Game, id: number) {
  const state = record(g);
  state[islandById(g.world, id).name] = true;
  if (full(g) && state.Vacancies) state.vote = true;
}
export function business(g: Game, island: string, card?: Step): Step | undefined {
  if (!card) return;
  const options = card.choices;
  if (island === "Engaged" && !g.seas.Kopekiya?.facts.blank)
    return { ...card, choices: [options[0]] };
  if (island === "Row C" && !g.seas["The Bleeding Edge"]?.facts.silence)
    return { ...card, choices: [options[0], ...options.slice(1, -1)] };
  if (island === "Ovation" && facts(g)?.record && options[0].next === 1)
    return { ...card, choices: [{ says: w.laugh, next: 1 }] };
  return card;
}
export function onAnswer(g: Game, { island, step, choice }: ClaimResponse): GameEvent[] {
  const land = islandById(g.world, island);
  const state = record(g);
  if (step === "conflict") {
    delete state.waiting;
    state.end = choice ? "better" : "plain";
    if (choice)
      for (const h of g.holdings) {
        h.stage = "calm";
        h.stability = Math.max(h.stability, STABILITY.start.outpost);
      }
  }
  if (land.name === "Engaged" && choice) delete g.seas.Kopekiya?.facts.blank;
  if (land.name === "Row C" && memory(g)?.answers[island] === 1)
    delete g.seas["The Bleeding Edge"]?.facts.silence;
  if (land.name === "Ovation") delete state.record;
  return [];
}
export function banks(sea: Region) {
  return r.banks.map((b) => ({
    x: sea.x + b.x,
    y: sea.y + b.y,
    feet: b.feet,
    seen: `seen${b.x}`,
    stuck: `stuck${b.x}`,
  }));
}
export function fleetSize(g: Game) {
  const held = g.holdings.filter(
    (h) => g.world.regions[islandById(g.world, h.island).region]?.name === UNITED,
  );
  return Math.max(0, r.ships - held.length - Number(facts(g)?.grounded ?? 0));
}
function office(g: Game, id: number, tools: SeaTools) {
  record(g).office = true;
  return [...tools.takeIsland(g, id, "agreement"), ...tools.defeat(g, "bureau", "reset")];
}
function chase(g: Game) {
  const state = record(g);
  state.chase = g.tick;
  state.fired = g.tick;
  return [log(w.banks)];
}
export function prepare(
  g: Game,
  c: Conflict,
  _perks: readonly string[],
  shore: string | undefined,
): Step | undefined {
  const state = facts(g);
  if (!state || state.chase !== undefined || g.world.regions[g.region]?.name !== UNITED) return;
  if (occupied(g))
    return shore === c.island
      ? {
          ...c,
          turns: state.waiting ? [f.girl] : [f.wall, f.crack, f.staff, f.pen, f.girl],
          onLeave(g) {
            record(g).waiting = true;
          },
        }
      : undefined;
  if (state.won)
    return shore === c.island
      ? { text: f.gauge, choices: [{ says: w.office, act: office }] }
      : undefined;
  if (!invitedHost(g, c.island)) return;
  return {
    text: f.letter,
    turns: [f.letter, w.fleet(fleetSize(g)), w.banks],
    choices: [
      {
        says: w.flag,
        after: f.crew,
        unseen: true,
        act: chase,
        bar: (g) => (g.ship.kind === "frigate" || g.ship.kind === "leviathan" ? null : "not-now"),
      },
      { says: w.wait, after: f.refused, act: () => [] },
    ],
  };
}
export function parade(g: Game, sea: Region): Vec[] {
  const state = facts(g);
  if (state?.office) return [];

  const t = (g.tick % ticksIn(1)) / ticksIn(1);
  const x = sea.x + (2 * t - 1) * r.march,
    y = sea.y + r.paradeY;

  return Array.from({ length: r.column }, (_, i) => ({
    x: Number(state?.px ?? x) - i * r.spacing,
    y: Number(state?.py ?? y),
  }));
}
function lose(g: Game) {
  delete record(g).chase;
  return [log(f.fish)];
}
function sail(g: Game, sea: Region): GameEvent[] {
  const state = record(g),
    events: GameEvent[] = [];
  const ship = g.ship;
  const chasing = state.chase !== undefined;
  const pos = diver(g) ?? ship;
  if (chasing) {
    if (fleetSize(g) + Number(state.grounded ?? 0) > r.ships - (locals.length - 1)) return lose(g);
    const delay = r.volley * TICKS_PER_SECOND;
    const shots = Math.floor((g.tick - Number(state.fired)) / delay);
    const damage = shots * (ship.kind === "leviathan" ? r.heavy : r.light);
    if (damage >= ship.hull) return lose(g);
    ship.hull -= damage;
    state.fired = Number(state.fired) + shots * delay;
  }
  for (const b of banks(sea)) {
    const d = dist(pos, b);
    if (d <= r.sight && !state[b.seen]) {
      state[b.seen] = true;
      events.push(log([w.shoal, w.feet(b.feet)].join(" ")));
    }
    if (d > r.sand || ship.anchored) continue;
    if (
      b.feet < (ship.kind === "leviathan" ? r.leviathan : ship.kind === "frigate" ? r.frigate : 0)
    ) {
      const angle = Math.atan2(ship.y - b.y, ship.x - b.x);
      ship.x = b.x + (r.sand + 1) * Math.cos(angle);
      ship.y = b.y + (r.sand + 1) * Math.sin(angle);
      ship.speed = 0;
      ship.sail = 0;
      ship.hull = Math.max(1, ship.hull - r.wear);
      delete g.course;
      events.push(log(w.grounded));
      if (chasing) events.push(...lose(g));
      return events;
    }
    if (chasing && !state[b.stuck] && b.feet < r.official) {
      state[b.stuck] = true;
      state.grounded = Number(state.grounded ?? 0) + 1;
      if (state.grounded === 1 && promoted(g)) events.push(log(links.sand));
      events.push(log(state.grounded === 1 ? [f.noise, f.lean].join(" ") : f.tall));
      if (!fleetSize(g)) {
        state.won = true;
        delete state.chase;
        events.push(log(w.walk));
      }
    }
  }
  if (
    !ship.anchored &&
    !state.turn &&
    !state.office &&
    parade(g, sea).some((p) => dist(p, ship) < r.gap)
  ) {
    if (has(g, "kept") || has(g, "organized")) {
      if (!state.pass) events.push(log(w.pass));
      state.pass = true;
    } else {
      const lead = parade(g, sea)[0];
      if (!lead) throw Error("empty parade");
      state.px = lead.x;
      state.py = lead.y;
      state.turn = g.tick + ticksIn(r.turnDays);
      events.push(log(has(g, "burned") ? w.short : w.chase));
    }
  } else if (state.turn && g.tick >= Number(state.turn) && !state.office) {
    state.pursuit = true;
    const lead = parade(g, sea)[0];
    if (!lead) throw Error("empty parade");
    const angle = Math.atan2(ship.y - lead.y, ship.x - lead.x);
    state.px = lead.x + (Math.cos(angle) * r.pursuit) / TICKS_PER_SECOND;
    state.py = lead.y + (Math.sin(angle) * r.pursuit) / TICKS_PER_SECOND;
    if (dist(lead, ship) < r.gap) {
      ship.hull = Math.max(1, ship.hull - r.wear);
      stopMarch(g);
      events.push(log(w.hit));
    }
  } else delete state.pass;
  return events;
}
function stopMarch(g: Game) {
  const state = record(g);
  for (const k of ["turn", "px", "py", "pursuit"]) delete state[k];
}
export function onTick(g: Game) {
  const events: GameEvent[] = [];
  const sea = g.world.regions[g.region];
  if (sea?.name === UNITED) events.push(...sail(g, sea));
  else {
    if (facts(g)?.turn) stopMarch(g);
    if (facts(g)?.chase !== undefined) events.push(...lose(g));
  }
  return events;
}
export function valid(g: Game) {
  const state = record(g);
  const end = g.claims.conflicts.find(
    (c) => islandById(g.world, c.island).name === "Datum",
  )?.result;
  if (state.waiting && (!state.office || state.end)) return false;
  const stuck = r.banks.filter((b) => state[`stuck${b.x}`] === true).length;
  if (stuck !== (state.grounded ?? 0) || !!state.won !== (stuck === r.ships - (locals.length - 1)))
    return false;
  if (state.turn && ![state.turn, state.px, state.py].every(Number.isFinite)) return false;
  if (
    state.chase !== undefined &&
    (state.won || ![state.chase, state.fired].every(Number.isFinite))
  )
    return false;
  return (
    (state.end ?? null) === (end ?? null) &&
    (!state.end || occupied(g)) &&
    (!state.office || state.won === true) &&
    (!state.vote || (state.Vacancies === true && full(g))) &&
    validDive(g)
  );
}
