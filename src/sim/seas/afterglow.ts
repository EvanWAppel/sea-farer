import type { Answer, Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { VIEW } from "../../content/powers";
import {
  A,
  afterglow,
  afterNorman,
  HOST,
  lines,
  locals,
  PILE,
  SEA,
  withoutBrows,
} from "../../content/seas/afterglow";
import { TICKS_PER_SECOND as HZ } from "../../content/tuning";
import { dist, polar, TAU, type Vec } from "../geometry";
import type { SeaMemory } from "../sea-memory";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, isNight, ticksIn } from "../state";
import { gone } from "./guests";
import { warlordWariness } from "./warlords";

const note = (text: string): GameEvent => ({ type: "claim-log", text });
const facts = (g: Game) => g.seas[SEA]?.facts;
const here = (g: Game) => g.world.regions[g.region]?.name === SEA;
export function canOffer(g: Game, id: number, _step: number, tools: SeaTools) {
  const name = g.world.islands.find((i) => i.id === id)?.name;
  if ((name === "Scuttle" && gone(g, "plongar")) || (name === "Late" && gone(g, "quill")))
    return tools.tradePaused(g, id);
  return true;
}
export function landing(g: Game, island: number): Speech | undefined {
  const f = facts(g);
  if (gone(g, "quill") || !f?.following || f.last === island) return;
  if (g.world.islands.find((i) => i.id === island)?.name === HOST)
    return { speaker: lines.greeting, lines: [lines.caught, lines.casserole] };
  return {
    lines: [lines.missed],
    answers: [
      { label: lines.wait, reply: [lines.caught, lines.casserole] },
      { label: lines.run, reply: [] },
    ],
  };
}
export function onLanding(
  g: Game,
  kind: TalkKind,
  island: number | undefined,
  choice: number | null,
  { remember, roomFor, passQueues }: SeaTools,
) {
  if ((kind !== "first" && kind !== "landing") || island === undefined) return;
  const f = remember(g, afterglow).facts;
  if (choice === 1) {
    f.following = true;
    f.last = island;
    return;
  }
  const events: GameEvent[] = [];
  delete f.last;
  delete f.following;
  if (choice === 0) {
    const until = g.tick + ticksIn(A.afternoon);
    while (g.tick < until) {
      g.tick++;
      events.push(...passQueues(g));
    }
  }
  g.ship.hold.provisions += Math.min(A.casserole, roomFor(g, "provisions"));
  return events;
}
export function welcome(g: Game, { island, opening: intro }: Contact) {
  const m = g.seas[SEA],
    person = locals.find((p) => p.island === island);
  if (!person) return {};
  const reg = island === "Scuttle" && m?.answers[findId(g, island)];
  const opening = [
    intro,
    island === "Dud" && m?.pressed ? lines.larger : person.scene,
    island === "Dud" && lines.frunkle,
    m?.pressed && person.bang,
    island === PILE && m?.facts.off && lines.closed,
    typeof reg === "number" && lines.ruling[reg],
  ]
    .filter(Boolean)
    .join("\n");
  return {
    opening,
    ...(m?.pressed && island !== "Scuttle" && island !== "Dud" && withoutBrows(person)),
  };
}
function findId(g: Game, name: string) {
  const land = g.world.islands.find((i) => i.name === name);
  if (!land) throw Error("missing Afterglow island");
  return land.id;
}
export function atSwitch(
  g: Game,
  initial: Conflict,
  perks: readonly string[],
  _shore?: string,
  tools?: SeaTools,
): Step | undefined {
  const m = g.seas[SEA];
  if (!m || m.facts.x !== undefined) return;
  const choices: [Answer, ...Answer[]] = [...initial.choices];
  if (m.pressed) {
    choices[0] = { ...choices[0], picture: afterNorman.off };
    if (choices[1]?.who)
      choices[1] = { ...choices[1], who: withoutBrows(choices[1].who), picture: afterNorman.on };
  }
  if (m.facts.off) {
    // Preview the same route without starting the chase until Go on.
    const after = tools && startChase(g, {}, tools);
    const picture = choices[0].picture;
    return {
      text: lines.escaped,
      choices: [
        { says: lines.again, defer: true, ...(after && { after }), ...(picture && { picture }) },
      ],
    };
  }
  const coat = m.answers[findId(g, PILE)] === undefined ? [lines.coat] : [];
  const turns = [...coat, lines.switch, lines.warn, lines.plea];
  const sign = !perks.includes("Iconoclast") && warlordWariness(g, perks, true) > 0;
  const promise = m.facts.signed
    ? { ...choices[1], says: lines.twice }
    : { says: lines.sign, defer: true };
  return {
    text: initial.text,
    speaker: m.pressed ? withoutBrows(lines.together) : lines.together,
    turns: turns.map((s, i) => (i === turns.length - 1 ? lines.plongar(s) : lines.wibble(s))),
    choices: sign ? [choices[0], promise] : choices,
  };
}
export function answerHere(g: Game, { step, choice }: ClaimResponse, tools: SeaTools): GameEvent[] {
  if (step !== "conflict") return [];
  const m = tools.remember(g, afterglow);
  if (choice === 2) {
    m.facts.bang = g.tick;
    return [];
  }
  if (choice === 1) {
    if (m.settled === null) m.facts.signed = true;
    else m.facts.blessing = true;
    return [];
  }
  const f = m.facts;
  f.off = true;
  delete f.signed;
  return [note(startChase(g, f, tools))];
}

// Find open water from this landing, favouring a run along the rim.
function startChase(
  g: Game,
  f: SeaMemory["facts"],
  { watersOf, isWithin, perksOf, clearWater }: SeaTools,
) {
  const c = A.chase,
    sea = g.world.regions.find((r) => r.name === SEA);
  if (!sea) throw Error("missing Afterglow");
  const shelf = watersOf(g.world).shelves[sea.id];
  if (!shelf || !isWithin(shelf, g.ship.x, g.ship.y)) return lines.escaped;

  const along = Math.atan2(sea.y, sea.x) + Math.PI / 2;
  const perks = perksOf(g).map((p) => p.name);
  const rider = perks.includes("Edge Rider");
  const lead = warlordWariness(g, perks, true) ? c.wary : c.lead;
  let best = -Infinity;
  for (let i = 0; i < c.directions; i++) {
    const angle = along + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * TAU) / c.directions;
    const v = polar(angle, 1);
    let distance = 0;
    const open = clearWater(g.world, g.ship, angle, c.distance);
    for (let d = c.gap; d <= open; d += c.gap) {
      const x = g.ship.x + v.x * d,
        y = g.ship.y + v.y * d;
      if (!isWithin(shelf, x, y)) break;
      distance = d;
    }
    if (distance <= lead) continue;
    // Against an Edge Rider prefer the clear run that takes him farthest hubward.
    const score = rider
      ? -Math.hypot(g.ship.x + v.x * distance, g.ship.y + v.y * distance)
      : distance;
    if (score > best) {
      best = score;
      Object.assign(f, {
        x: g.ship.x + v.x * lead,
        y: g.ship.y + v.y * lead,
        angle,
        left: distance - lead,
      });
    }
  }
  return f.x === undefined ? lines.escaped : lines.flee;
}
export function pursuit(g: Game) {
  const f = facts(g);
  if (
    !f ||
    typeof f.x !== "number" ||
    typeof f.y !== "number" ||
    typeof f.angle !== "number" ||
    typeof f.left !== "number"
  )
    return;
  return { x: f.x, y: f.y, angle: f.angle, left: f.left };
}
export function obstacles(g: Game) {
  const f = facts(g),
    items: Vec[] = [];
  if (!f) return items;
  for (const name of ["chairs", "anchor"]) {
    const x = f[name],
      y = f[`${name}Y`];
    if (typeof x === "number" && typeof y === "number") items.push({ x, y });
  }
  return items;
}
function chase(g: Game, m: SeaMemory, { takeIsland }: SeaTools) {
  const p = pursuit(g);
  if (!p) return [];
  const f = m.facts,
    c = A.chase;
  if (dist(g.ship, p) <= c.reach || p.left <= 0) {
    for (const key of [
      "x",
      "y",
      "angle",
      "left",
      "chairs",
      "chairsY",
      "anchor",
      "anchorY",
      "slow",
      "throwing",
    ])
      delete f[key];
    if (p.left <= 0) return [note(lines.escaped)];
    const island = findId(g, HOST);
    const open = g.claims.conflicts.find((t) => t.island === island);
    if (!open || open.result !== null) throw Error("missing chase");
    open.result = "off";
    m.settled = g.tick;
    f.blessing = true;
    const region = g.world.islands.find((i) => i.id === island)?.region;
    for (const s of g.world.sites) if (s.region === region && s.kind === "glow") s.kind = "garden";
    const order = g.powers.find((p) => p.id === "attendants");
    if (order) order.view = Math.max(-VIEW.most, order.view - A.distrust);
    const perk = afterglow.perks?.off;
    if (!perk) throw Error("missing blessing");
    return [
      note(lines.puffed),
      ...takeIsland(g, island, "agreement"),
      note(`${perk.name}. ${perk.does}`),
    ];
  }
  if (obstacles(g).some((o) => dist(o, g.ship) < c.debris)) f.slow = g.tick + c.delay * HZ;
  if (typeof f.throwing === "number" && f.throwing > g.tick) return [];
  const move = polar(p.angle, c.speed / HZ);
  f.x = p.x + move.x;
  f.y = p.y + move.y;
  f.left = p.left - c.speed / HZ;
  if (f.chairs === undefined) {
    f.chairs = p.x;
    f.chairsY = p.y;
    f.throwing = g.tick + c.throwing * HZ;
    return [note(lines.throw), note(lines.debris)];
  }
  if (f.anchor === undefined && dist(p, { x: Number(f.chairs), y: Number(f.chairsY) }) >= p.left) {
    f.anchor = p.x;
    f.anchorY = p.y;
    f.throwing = g.tick + c.throwing * HZ;
  }
  return [];
}
export function hasLead(g: Game, called = g.called) {
  return facts(g)?.[`lead:${called}`] === true;
}
export function fitLead(g: Game, { remember }: SeaTools) {
  const f = remember(g, afterglow).facts;
  f[`lead:${g.called}`] = true;
  delete f.sick;
  delete f.exposure;
  return [note(lines.lined)];
}
export function shines(g: Game) {
  return isNight(g) && (g.ship.drive === "nuclear" || facts(g)?.sick === g.called);
}
export function pace(g: Game) {
  const f = facts(g);
  const drag = typeof f?.slow === "number" && g.tick < f.slow ? A.chase.drag : 1;
  return drag * (hasLead(g) ? A.lining : f?.sick === g.called ? A.sickness : 1);
}
export function litWater(g: Game) {
  return facts(g)?.off
    ? []
    : g.world.sites.filter((s) => s.kind === "glow" && g.world.regions[s.region]?.name === SEA);
}
export function warmRain(g: Game, { weatherAt }: SeaTools) {
  return here(g) && !facts(g)?.off && weatherAt(g, g.ship).force > 0;
}
function sickness(g: Game, tools: SeaTools) {
  const { remember, inPort } = tools;
  let f = facts(g);
  if (!here(g) && g.ship.drive !== "nuclear" && !f?.sick && !f?.exposure) return [];
  if (hasLead(g)) return [];
  if (g.ship.anchored && inPort(g)) {
    if (!f) return [];
    delete f.exposure;
    if (f.sick === g.called) {
      delete f.sick;
      return [note(lines.rested)];
    }
    return [];
  }
  if (g.seas["Over My Dead Body"]?.facts.end === "wrap") {
    if (f) delete f.exposure;
    return [];
  }
  if (f?.sick === g.called) return [];
  const source =
    g.ship.drive === "nuclear"
      ? lines.core
      : warmRain(g, tools)
        ? lines.rain
        : here(g) && litWater(g).some((s) => dist(g.ship, s) < A.water)
          ? lines.water
          : null;
  if (!source) {
    if (f) delete f.exposure;
    return [];
  }
  f ??= remember(g, afterglow).facts;
  f.exposure = Number(f.exposure ?? 0) + 1;
  if (f.exposure === 1) return [note(lines.risk(source))];
  if (f.exposure < A.exposure * HZ) return [];
  delete f.exposure;
  f.sick = g.called;
  return [note(lines.ill)];
}
export function passHere(g: Game, tools: SeaTools): GameEvent[] {
  const m = g.seas[SEA];
  if (m && !g.ship.anchored && m.facts.last !== undefined) delete m.facts.last;
  const events = sickness(g, tools);
  if (m?.facts.x !== undefined) events.push(...chase(g, m, tools));
  return events;
}
export function validHere(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const f = m.facts;
  const host = g.world.islands.find((i) => i.name === HOST);
  const issue = g.claims.conflicts.find((c) => c.island === host?.id);
  const active = pursuit(g);
  for (const [key, value] of Object.entries(f)) {
    if (
      ["following", "blessing", "off", "signed"].includes(key) ||
      key.startsWith("lead:") ||
      key.startsWith("returned:")
    ) {
      if (value !== true) return false;
    } else if (key !== "sick" && typeof value !== "number") return false;
  }
  const chasing = [
    "x",
    "y",
    "angle",
    "left",
    "chairs",
    "chairsY",
    "anchor",
    "anchorY",
    "slow",
    "throwing",
  ].some((k) => f[k] !== undefined);
  return (
    (f.bang === undefined || (typeof f.bang === "number" && f.bang >= 0 && f.bang <= g.tick)) &&
    (f.chairs === undefined) === (f.chairsY === undefined) &&
    (f.anchor === undefined) === (f.anchorY === undefined) &&
    (m.settled !== null) === (f.blessing === true) &&
    m.pressed === (typeof f.bang === "number") &&
    (!f.off || !!issue) &&
    (!issue?.result || issue.result === (f.off ? "off" : "on")) &&
    (!f.following || m.arrived) &&
    (f.exposure === undefined ||
      (typeof f.exposure === "number" &&
        Number.isInteger(f.exposure) &&
        f.exposure > 0 &&
        f.exposure < A.exposure * HZ)) &&
    (f.sick === undefined || typeof f.sick === "string") &&
    (!chasing || (!!active && !!f.off && m.settled === null && active.left <= A.chase.distance))
  );
}

// The muster removes ordinary hands from the end. Specialists have already
// been drawn by mourn, so keep those draws and put back only first losses.
export function getUp(
  g: Game,
  ship: Game["ship"],
  was: number,
  lost: GameEvent[] = [],
): GameEvent[] {
  const f = facts(g);
  if (!f?.blessing || f.off || was <= ship.hands) return lost;
  const crew = ship.logbook?.crew;
  if (!crew) return lost;
  const named = lost.filter((e) => e.type === "person-lost");
  const regular = crew
    .filter((h) => !h.specialist)
    .slice(0, was - (ship === g.ship ? g.people.length + named.length : 0));
  const fallen = regular.slice(regular.length - (was - ship.hands - named.length));
  const events: GameEvent[] = [];
  for (const name of [...fallen.map((h) => h.name), ...named.map((e) => e.person.name)]) {
    const key = `returned:${name}`;
    const event = named.find((e) => e.person.name === name);
    if (f[key]) {
      if (event) events.push(event);
      const index = crew.findIndex((h) => h.name === name);
      if (index >= 0) crew.splice(index, 1);
      continue;
    }
    f[key] = true;
    if (event) g.people.push(event.person);
    ship.hands++;
    events.push(note(lines.green(name)));
  }
  return events;
}
export function returned(g: Game, name: string) {
  return facts(g)?.[`returned:${name}`] === true;
}
export function crewName(g: Game, name: string) {
  return returned(g, name) ? lines.glowing(name) : name;
}
export function wariness(g: Game, region: number) {
  return g.world.regions[region]?.name !== SEA &&
    facts(g)?.blessing &&
    g.ship.logbook?.crew.some((hand) => returned(g, hand.name))
    ? A.wary
    : 0;
}
export function visibility(g: Game) {
  return shines(g) ? A.seen : 1;
}
export function glowTerms(g: Game, island: number) {
  const land = g.world.islands.find((i) => i.id === island);
  if (!land || g.world.regions[land.region]?.name !== SEA) return;
  return facts(g)?.off ? "closed" : "cheap";
}
