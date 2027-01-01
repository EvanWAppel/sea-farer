import type {
  Answer,
  BattleOutcome,
  Conflict,
  OutcomePicture,
  Speech,
  Step,
  TalkKind,
} from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { DEEP } from "../../content/deep";
import {
  hobdayFace,
  labels as l,
  people,
  pictures,
  pleasureFace,
  rules as r,
  rooms,
  SEA,
  story as s,
  sources,
  TENDER,
} from "../../content/seas/pleasure-words";
import type { Effects } from "../../content/trades";
import { HULL } from "../../content/tuning";
import { UR_GAMESH } from "../../content/ur-gamesh";
import { PEOPLE_WORDS } from "../../content/ur-people";
import { deepPilot } from "../blessings";
import { dist } from "../geometry";
import { hexDistance } from "../hex";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, isNight, refuse, ticksIn } from "../state";
import type { Island, World } from "../world";
import { graffiti } from "./free-frunkle";
import { sentRealName } from "./over-my-dead-body";

const facts = (g: Game) => g.seas[SEA]?.facts;
function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error(SEA);
  return m;
}
const log = (text: string): GameEvent => ({ type: "claim-log", text });
function held(g: Game, name: keyof typeof sources) {
  return g.claims.conflicts.some(
    (c) =>
      c.result === name &&
      g.world.islands.some(
        (i) => i.id === c.island && g.world.regions[i.region]?.name === sources[name],
      ),
  );
}
const count = (g: Game) => g.claims.conflicts.filter((c) => c.result).length;
const later = (g: Game) => count(g) > Number(facts(g)?.settledCount);
const tender = (g: Game) => g.world.islands.find((i) => i.name === TENDER);
export function chart(world: World) {
  const region = world.regions.find((i) => i.name === SEA);
  const local = world.islands.filter((i) => i.region === region?.id);
  if (local.length !== 1) throw Error(SEA);
  for (const land of local) land.name = TENDER;
}
function arrival(g: Game) {
  const man = g.people.find((p) => p.role === "carpenter");
  return s.arrival.map((text, n) => (n === 3 && man ? l.said(man.name, text) : text));
}
export function jar(g: Game): Speech {
  return {
    speaker: l.order,
    scene: s.quay,
    lines: [s.jar, l.said(l.bernard, s.bernard)],
    answers: [l.open, l.leave].map((label, i) => ({
      label,
      reply: [...(i ? [l.carpenter] : []), ...arrival(g)],
    })),
  };
}
function praise(g: Game) {
  const p = s.praise;
  if (sentRealName(g)) return p.list;
  if (held(g, "kept")) return p.kept;
  if (
    g.claims.forced.some((id) => {
      const i = g.world.islands.find((i) => i.id === id);
      return i && i.name !== TENDER && g.world.regions[i.region]?.ring !== "inner";
    })
  )
    return p.force;
  for (const result of ["goat", "organized", "cork", "ride", "poured"] as const)
    if (held(g, result)) return p[result];
  return p.none;
}
export function landing(g: Game) {
  if (!facts(g)?.introduced)
    return { speaker: l.dame, lines: [s.first, praise(g)], answers: s.answers };
  if (hobday(g) && !facts(g)?.metHobday) return { speaker: l.hobday, lines: [s.hobday] };
}
export function onTalk(g: Game, kind: TalkKind, id: number | undefined, choice: number | null) {
  const f = memory(g).facts;
  if (kind === "first") {
    delete f.jar;
    f.carpenter = true;
  }
  if (kind === "landing" && id !== undefined) {
    if (f.introduced) f.metHobday = true;
    else {
      f.introduced = true;
      f.answer = Number(choice);
      if (!g.claims.conflicts.some((c) => c.island === id))
        g.claims.conflicts.push({ island: id, result: null });
    }
  }
  return undefined;
}
function hobday(g: Game) {
  const m = g.seas[SEA];
  return (
    m?.facts.end === "stopped" &&
    m.settled != null &&
    Math.floor(g.tick / ticksIn(1)) > Math.floor(m.settled / ticksIn(1))
  );
}
export function contact(g: Game, c: Contact) {
  const f = facts(g);
  if (hobday(g)) return { ...c, ...hobdayFace, greeting: s.dust, line: s.dust };
  const greeting =
    f?.end === "stopped" ? s.dark : f?.hurt ? s.hole : f?.end === "told" ? s.light : c.greeting;
  return { ...c, greeting, line: greeting };
}

type Room = keyof typeof rooms;
const keys = Object.keys(rooms) as Room[];
function page(
  g: Game,
  name: string,
  lines: readonly string[],
  ...choices: [Answer, ...Answer[]]
): Step {
  const f = facts(g);
  // The rooms and the letter go straight to the next speaker, without an "after" turn.
  const stopped = f?.justStopped && keys.find((key) => key === f.room);
  const picture = stopped
    ? pictures[stopped]
    : name === l.twinge && f?.reply === "written"
      ? pictures.letter
      : undefined;
  const speaker = picture
    ? { name, portrait: picture.path, description: picture.description }
    : name === TENDER
      ? { name, portrait: "", description: name }
      : pleasureFace(name, !!f?.hurt, !!f?.carpenter);
  if (!speaker) throw Error(`Missing portrait for ${name}`);
  return { speaker, text: lines[0] ?? name, turns: lines, choices, hideButton: true };
}
function action(says: string, run: (g: Game) => void, picture?: OutcomePicture): Answer {
  return {
    says,
    ...(picture && { picture }),
    act(g) {
      run(g);
      return [];
    },
  };
}
function go(says: string, room: string, reply?: string): Answer {
  return action(says, (g) => {
    const f = memory(g).facts;
    f.room = room;
    f.reply = reply ?? false;
    f.thanking = false;
  });
}
const hall = () => go(l.hall, "hall");
function stop(key: Room, says: string) {
  return action(
    says,
    (g) => {
      const f = memory(g).facts;
      f[key] = true;
      f.thanking = false;
      f.justStopped = true;
      if (key === "table") {
        f.soup = !!f.carpenter;
        f.carpenter = false;
      }
    },
    pictures[key],
  );
}
function torment(g: Game, key: Room, perks: readonly string[]) {
  const f = memory(g).facts;
  const room = rooms[key];
  const first =
    key === "table" && !f.carpenter
      ? room.first.filter((line) => line !== rooms.table.first[1])
      : room.first;
  const stopped = key === "table" && f.soup === false ? room.stopped.slice(0, -1) : room.stopped;
  if (f[key])
    return page(
      g,
      room.person,
      f.justStopped ? stopped : [key === "sock" ? l.fingerUp : l.stopped],
      action(l.hall, (g) => {
        const m = memory(g).facts;
        m.justStopped = false;
        delete m.reply;
        m.room = "hall";
      }),
    );
  const wrong = (says: string) => go(says, key, "wrong");
  if (f.thanking) {
    const noticed = room.notices.flatMap(([, , says, kind], i) =>
      f[key + i] ? [kind ? stop(key, says) : wrong(says)] : [],
    );
    return page(g, room.person, [l.what], wrong(room.torment), ...noticed, go(l.again, key));
  }
  const reply = replyText(g);
  const lines = reply ? [reply] : f[`${key}Seen`] ? [room.greeting] : first;
  const turns = f.reply === "wrong" ? [room.wrong, ...first] : lines;
  const card = page(
    g,
    room.person,
    turns,
    action(l.thanks, (g) => {
      memory(g).facts.thanking = true;
    }),
    ...room.notices.map(([says], i) =>
      action(says, (g) => {
        const m = memory(g).facts;
        m[key + i] = true;
        m.reply = key + i;
      }),
    ),
    ...(key === "bath" ? [go(l.plug, key, "plug")] : []),
    hall(),
  );
  if (key === "table") {
    card.tilt = r.tilt;
    if (f.carpenter && !f.reply) card.scene = l.table;
  }
  if (key === "sock" && perks.includes(l.skepticName)) card.more = l.skeptic;
  return card;
}
function enter(key: Room) {
  return action(rooms[key].name, (g) => {
    const f = memory(g).facts;
    f.room = key;
    f.reply = false;
    f.justStopped = false;
    if (!f[key]) {
      if (f[`${key}Visited`]) f[`${key}Seen`] = true;
      f[`${key}Visited`] = true;
      if (key === "sock") f.wet = true;
    }
  });
}
function arm(g: Game) {
  const m = memory(g);
  return m.facts.hurt && !m.won.length;
}
function write(g: Game, picture?: OutcomePicture) {
  return page(
    g,
    l.twinge,
    [s.write],
    action(
      l.sign,
      (g) => {
        const m = memory(g),
          id = tender(g)?.id;
        if (id === undefined) throw Error(TENDER);
        if (!m.heard.includes(id)) m.heard.push(id);
        m.won.push(id);
        m.facts.post = g.tick + ticksIn(r.postDays);
        m.facts.room = "stairs";
        m.facts.reply = "written";
      },
      picture,
    ),
    go(l.refuse, "stairs", "refused"),
  );
}
function stairs(g: Game) {
  const f = memory(g).facts;
  if (f.room === "arm") return write(g, pictures.letter);
  if (f.room === "letter") {
    return page(
      g,
      l.twinge,
      [s.letter],
      hall(),
      ...s.stairs.map(({ label }, i) => go(label, "stairs", `stairs${i}`)),
    );
  }
  const reply = replyText(g);
  return page(
    g,
    l.twinge,
    reply ? [reply] : [s.ow, s.towel, ...(arm(g) ? [s.sling] : [])],
    go(l.thanks, "stairs", "thanks"),
    go(l.likes, "stairs", "likes"),
    go(l.came, "stairs", "came"),
    go(l.name, "stairs", "name"),
    go(l.letter, "letter"),
    ...(arm(g) ? [go(l.arm, "arm")] : []),
    hall(),
  );
}
export function prepare(
  g: Game,
  conflict: Conflict,
  perks: readonly string[],
  shore: string | undefined,
) {
  const f = facts(g);
  if (shore !== TENDER || !f?.introduced) return;
  const key = keys.find((k) => k === f.room);
  if (key) return torment(g, key, perks);
  if (f.room === "meeting") return { ...page(g, l.order, s.meeting, hall()), locked: true };
  if (f.room === "stairs" || f.room === "letter" || f.room === "arm") return stairs(g);
  if (f.room === "dame") {
    return page(
      g,
      l.dame,
      [replyText(g) ?? (f.hurt ? s.hole : s.greeting)],
      go(l.wants, "dame", "wants"),
      go(l.shoe, "dame", "shoe"),
      go(l.treat, "dame", "treat"),
      go(l.who, "dame", "twinge"),
      go(l.buy, "dame", "buy"),
      go(l.book, "dame", "book"),
      hall(),
    );
  }
  const ready = keys.every((k) => f[k]);
  const text = ready ? s.quiet : f.hurt ? s.hole : f.sock ? s.finger : s.greeting;
  const options = keys.map(enter);
  const card = page(
    g,
    l.dame,
    [text],
    ...(ready ? conflict.choices : ([go(l.ask, "dame")] as const)),
    ...options,
    go(l.stairs, "stairs"),
    ...(ready ? [go(l.ask, "dame")] : []),
  );
  card.hideButton = !ready || memory(g).seen;
  if (f.wet) card.more = l.squelch;
  return card;
}

function spend(g: Game, days: number, tools: SeaTools) {
  const until = g.tick + ticksIn(days);
  const events: GameEvent[] = [];
  while (g.tick < until) {
    g.tick++;
    events.push(...tools.passQueues(g));
  }
  return events;
}
export function onAnswer(g: Game, { island }: ClaimResponse, tools: SeaTools) {
  const f = memory(g).facts;
  const result = g.claims.conflicts.find((c) => c.island === island)?.result;
  if (!result) {
    f.room = "meeting";
    g.memory.read = { island, turn: 0 };
    f.next = g.tick + ticksIn(r.week);
    return [...spend(g, r.meetingDays, tools), log(s.log)];
  }
  f.end = result;
  f.settledCount = count(g);
  if (g.seas["The Asylum"]?.settled != null) f.asylumDone = true;
  f.carpenter = false;
  f.room = "hall";
  delete f.reply;
  return [log(l.returned)];
}
export function onClaim(g: Game, id: number) {
  if (!g.claims.forced.includes(id)) return;
  const m = memory(g);
  if (!m.facts.hurt) {
    m.facts.hurt = true;
    m.facts.surrender = true;
  }
}
export function onAnchor(g: Game, id: number) {
  const f = memory(g).facts;
  if (g.world.islands.find((i) => i.id === id)?.name === TENDER) {
    if (f.trip === "out") {
      f.trip = "back";
      return [log(l.visit)];
    }
  } else if (id === g.home && f.trip === "back") {
    f.trip = "home";
    return [log(l.home)];
  }
}
function ending(g: Game): Speech | undefined {
  const m = memory(g),
    f = m.facts;
  if (m.reason !== null || !f.end) return;
  const stopped = f.end === "stopped";
  const why = people[stopped ? "stopped" : "told"].why;
  const lines = stopped
    ? [...s.stopped, ...(f.hurt ? [l.homeSling] : [])]
    : [s.told[0], ...(f.hurt ? [l.sling] : []), ...s.told.slice(1)];
  if (m.pressed) lines.push(stopped ? l.actions : l.sorry);
  const speakers = stopped
    ? [l.you, l.dame, TENDER, l.twinge, ...(f.hurt ? [l.josette] : [])]
    : [l.you, ...(f.hurt ? [l.dame] : []), l.dame, l.twinge, l.dame, l.man, l.chafe, l.order];
  if (m.pressed) speakers.push(stopped ? TENDER : l.dame);
  return { ...why, scene: s.sceneTitle, speakers, lines: [...lines, ...why.lines] };
}

function offshore(g: Game) {
  return (
    g.deep.entered !== undefined &&
    g.tick - g.deep.entered >= ticksIn(r.jarDays) &&
    !g.battle &&
    !g.ship.anchored &&
    g.world.regions[g.region]?.ring === "deep" &&
    !g.seas[SEA]?.arrived &&
    deepPilot(g)
  );
}

function toTender(g: Game, tools: SeaTools): GameEvent[] {
  const shore = tender(g);
  if (!shore) throw Error(TENDER);
  const m = memory(g);
  m.arrived = true;
  m.facts.carpenter = true;
  delete m.facts.jar;
  delete g.course;
  g.work = null;
  Object.assign(g.ship, tools.moor(shore, g.ship.heading, g.ship.kind), {
    anchored: true,
    turn: 0,
    rudder: 0,
    speed: 0,
    sail: 0,
    aground: null,
  });
  delete g.ship.departure;
  delete g.ship.rounding;
  g.region = shore.region;
  shore.seen = true;
  return [{ type: "entered-region", region: g.region }, ...tools.landAtAnchor(g, false)];
}

export function message(g: Game): Speech | undefined {
  const f = facts(g);
  if (g.battle) return;
  const pilot = offshore(g);
  if (pilot && !f?.jar && tender(g)?.seen === false) {
    const open = { label: l.open, reply: arrival(g) };
    return {
      speaker: PEOPLE_WORDS.cook,
      speakers: [l.order, PEOPLE_WORDS.cook, pilot.name],
      lines: [s.jar, s.bernard, DEEP.jar],
      answers: [open, { label: l.leave, reply: [] }],
    };
  }
  if (!f) return;
  if (f.surrender)
    return {
      speaker: l.order,
      speakers: [l.order, l.dame, l.twinge],
      lines: [s.fire, s.surrender, s.sling],
    };
  const why = ending(g);
  if (why) return why;
  if (Number(f.post) <= g.tick) return { speaker: l.clara, lines: [s.clara] };
  if (f.trip === "back" && !f.knee && !g.ship.anchored)
    return { speaker: l.josette, lines: [l.knee] };
}
export function replyToMessage(g: Game, choice: number | null, tools: SeaTools) {
  const m = memory(g),
    f = m.facts;
  if (offshore(g) && !f.jar && tender(g)?.seen === false) {
    if (choice === 0) return toTender(g, tools);
    f.jar = true;
    return [];
  }
  if (f.surrender) {
    delete f.surrender;
    const id = tender(g)?.id;
    if (id !== undefined && !m.heard.includes(id)) m.heard.push(id);
  } else if (ending(g)) m.reason = choice;
  else if (Number(f.post) <= g.tick) delete f.post;
  else f.knee = true;
  return [];
}
function visiting(g: Game) {
  const m = memory(g);
  return m.facts.end === "stopped" || g.tick - Number(m.settled) < ticksIn(r.homeDays);
}
function second(g: Game) {
  const h = g.world.islands.find((i) => i.name === l.well);
  if (h && g.claims.forced.includes(h.id) && !g.memory.won.includes(h.id)) return "well";
  return "roof";
}
export function business(g: Game, _name: string, problem?: Step) {
  const m = g.seas[SEA],
    f = m?.facts;
  if (!m || !f?.end || m.reason === null) return problem;
  const stopped = f.end === "stopped",
    room = f.room;
  if (room === "arm" || room === "stairs") return stairs(g);
  const reply = replyText(g);
  if (room === "lesson")
    return page(
      g,
      l.dame,
      [reply ?? s.light],
      hall(),
      ...s.lesson.map(({ label }, i) => go(label, "lesson", `lesson${i}`)),
    );
  if (room === "reply" && reply) {
    const asylum = g.seas["The Asylum"]?.settled;
    const patient =
      f.person === l.dame && !f.asylumDone && asylum != null && asylum >= Number(memory(g).settled);
    return page(g, String(f.person), patient ? [reply, s.patient, s.air] : [reply], hall());
  }
  const host = stopped ? (hobday(g) ? l.hobday : TENDER) : l.dame;
  const offers: Answer[] = [];
  const ask = (label: string, name: string, line: keyof typeof s) =>
    action(label, (g) => {
      const v = memory(g).facts;
      v.room = "reply";
      v.person = name;
      v.reply = line;
    });
  if (stopped && hobday(g)) offers.push(ask(l.hear, l.hobday, "hear"));
  if (!stopped) offers.push(go(l.lesson, "lesson"));
  if (!visiting(g) && arm(g)) offers.push(go(l.arm, "arm"));
  if (later(g)) {
    offers.push(ask(l.dame, l.dame, stopped ? "glove" : second(g)));
    if (!stopped || hobday(g))
      offers.push(ask(l.hobday, l.hobday, stopped ? "visitors" : "refund"));
    if (stopped || !visiting(g)) offers.push(ask(l.chafe, l.chafe, stopped ? "coat" : "dry"));
    if (!visiting(g) && !arm(g)) offers.push(ask(l.josette, l.josette, "bell"));
  }
  const [first, ...rest] = offers;
  if (!first) return;
  const lines = stopped ? [s.dark, ...(hobday(g) ? [s.dust] : [])] : [s.light];
  if (m.pressed) lines.push(stopped ? l.actions : l.againMonday);
  return { ...page(g, host, lines, first, ...rest), deferAfterClaim: true };
}
function atHome(g: Game): Step {
  const f = memory(g).facts;
  const close = action(l.next, (g) => {
    const f = memory(g).facts;
    f[later(g) ? "visitedLater" : "visited"] = true;
    f.room = "hall";
    delete f.reply;
  });
  if (f.room === "arm") return write(g);
  const reply = f.room === "stairs" && replyText(g);
  if (arm(g)) return page(g, l.josette, [reply || s.sling], go(l.arm, "arm"));
  if (reply) return page(g, l.josette, [reply], close);
  const stopped = f.end === "stopped";
  const lines = [stopped ? l.chair : l.rain];
  if (later(g)) lines.push(stopped ? s.mother : s.bell);
  if (stopped && later(g) && !f.trip)
    return page(
      g,
      l.josette,
      lines,
      action(l.take, (g) => {
        memory(g).facts.trip = "out";
      }),
      close,
    );
  return page(g, l.josette, lines, close);
}
export function activities(g: Game, tools: SeaTools, here: Island | undefined) {
  const f = facts(g);
  if (f?.jar && offshore(g)) {
    const card: Step = {
      text: s.jar,
      where: "anywhere",
      choices: [{ says: l.open, after: arrival(g).join("\n"), act: (g, _id, t) => toTender(g, t) }],
    };
    return [{ island: TENDER, card }];
  }
  if (!here || !f?.end) return [];
  if (
    here.id === g.home &&
    visiting(g) &&
    f.trip !== "out" &&
    f.trip !== "back" &&
    (!f[later(g) ? "visitedLater" : "visited"] || arm(g) || f.room === "stairs")
  ) {
    return [{ island: TENDER, card: atHome(g) }];
  }
  if (
    f.end !== "told" ||
    here.name === TENDER ||
    !g.claims.forced.includes(here.id) ||
    f[`sorry${here.id}`]
  )
    return [];
  const sea = g.world.regions[here.region]?.name;
  const m = sea === UR_GAMESH ? g.memory : sea ? g.seas[sea] : undefined;
  if (!m?.heard.includes(here.id) || m.won.includes(here.id)) return [];
  const id = here.id;
  const card: Step = {
    text: l.apology,
    deferAfterClaim: true,
    choices: [
      {
        says: l.apology,
        after: s.lesson[3].label,
        act(g) {
          f[`sorry${id}`] = true;
          m.won.push(id);
          return [...spend(g, r.costDays, tools), log(l.apologized)];
        },
      },
    ],
  };
  return [{ island: id, card }];
}

export function selling(g: Game) {
  const f = facts(g);
  return !!f?.introduced && (!f.table || f.end === "told" || hobday(g));
}
export const fitted = (g: Game) => !!facts(g)?.chair;
export function onLoss(g: Game) {
  const f = facts(g);
  if (f) delete f.chair;
}
export function fit(g: Game) {
  memory(g).facts.chair = true;
  return [log(hobday(g) ? l.saucer : l.fitted)];
}

export function onTick(g: Game) {
  if (g.deep.entered === undefined && g.world.regions[g.region]?.ring === "deep" && deepPilot(g))
    g.deep.entered = g.tick;
  if (!g.seas[SEA]) return [];
  const m = memory(g),
    f = m.facts;
  const events: GameEvent[] = [];
  if (!g.ship.anchored && f.room && f.room !== "hall") {
    f.room = "hall";
    delete f.reply;
    f.justStopped = false;
    f.thanking = false;
  }
  if ((f.carpenter || f.wet) && !g.ship.anchored) {
    if (f.carpenter) events.push(log(l.returned));
    f.carpenter = false;
    f.wet = false;
  }
  if (m.pressed && f.end !== "stopped" && g.tick >= Number(f.next)) {
    f.next = Number(f.next) + ticksIn(r.week);
    if (g.world.regions[g.region]?.name === SEA) events.push(log(l.againMonday));
  }
  if (f.end === "told" && m.left && !g.ship.anchored && !f[`boat${g.region}`]) {
    f[`boat${g.region}`] = true;
    g.ship.hull = Math.min(HULL.max, g.ship.hull + r.patch);
    f.sorted = g.tick + ticksIn(r.nuisanceDays);
    events.push(log(l.black));
  }
  return events;
}
export function effects(g: Game, e: Effects) {
  const f = facts(g);
  if (!f) return;
  if (f.chair) {
    e.sight *= r.chairSight;
    e.gather *= r.chairWork;
  }
  if (Number(f.sorted) > g.tick) e.gather *= r.tired;
  if (f.tired && g.world.regions[g.region]?.name === SEA) e.needs /= r.tired;
}
export function pins(centre: { x: number; y: number }) {
  return r.rows.flatMap((row) =>
    Array.from({ length: r.rowLength }, (_, i) => ({
      x: centre.x + row.x + i * r.pinGap,
      y: centre.y + row.y,
    })),
  );
}
export function onSail(g: Game) {
  const sea = g.world.regions[g.region];
  if (!sea) throw Error(SEA);
  const f = memory(g).facts;
  const events: GameEvent[] = [];
  if (!f.wind) {
    f.wind = true;
    events.push(log(l.headwind));
  }
  const near = dist(g.ship, { x: sea.x + r.buoy.x, y: sea.y + r.buoy.y }) <= r.earshot;
  if (!near) f.tired = false;
  else if (!f.tired && isNight(g)) {
    f.tired = true;
    events.push(log(l.buoy));
  }
  const pin = pins(sea).some((p) => dist(p, g.ship) <= r.pinReach);
  if (pin && !f.pin) {
    g.ship.hull = Math.max(0, g.ship.hull - r.pinDamage);
    events.push(log(l.pin));
  }
  f.pin = pin;
  return events;
}

export function nearest(g: Game) {
  const { battle, stake } = g,
    f = facts(g);
  if (battle?.stage !== "fight" || f?.end !== "stopped" || f[`thanks${g.region}`]) return;
  if (
    stake?.what === "assault" &&
    (g.powers.some((p) => p.seat === stake.island) ||
      g.claims.conflicts.some((c) => c.island === stake.island))
  )
    return;
  const from = battle.fighters[0]?.at;
  if (!from) return;
  const enemy = battle.fighters
    .filter((p) => p.side === "them" && p.out === null)
    .sort((a, b) => hexDistance(a.at, from) - hexDistance(b.at, from))[0];
  if (
    !enemy ||
    enemy.boat === null ||
    Object.values(g.seas).some((m) => m.facts.foe === enemy.boat || m.facts.fighting === enemy.boat)
  )
    return;
  return enemy.boat;
}
export function thank(g: Game) {
  const id = nearest(g);
  if (id === undefined || !g.battle) return refuse("not-now");
  const f = memory(g).facts;
  f[`thanks${g.region}`] = true;
  f.drifting = id;
  f.until = g.battle.round + r.rounds;
  return [log(l.thank)];
}
export function drifting(g: Game, id: number | null) {
  const f = facts(g);
  return f?.drifting === id && !!g.battle && g.battle.round < Number(f.until);
}
export function onBattle(g: Game, how: BattleOutcome) {
  const f = memory(g).facts;
  if (how !== "round" || Number(f.until) <= Number(g.battle?.round)) {
    delete f.drifting;
    delete f.until;
  }
  return [];
}
// Only store the choice. The words can change between visits, including the graffiti.
function replyText(g: Game) {
  const f = memory(g).facts,
    id = f.reply;
  if (typeof id !== "string") return;
  const key = keys.find((k) => k === f.room);
  if (key) {
    if (id === "wrong") return rooms[key].wrong;
    if (key === "bath" && id === "plug") return [l.dry, ...graffiti(g)].join(" ");
    return rooms[key].notices.find((_, i) => id === key + i)?.[1];
  }
  const stairs = s.stairs.find((_, i) => id === `stairs${i}`);
  if (stairs) {
    const nice = [g.memory, ...Object.values(g.seas)].some((m) => m.letter === 2);
    return [...stairs.reply, ...(nice ? [s.nice] : [])].join(" / ");
  }
  const lesson = s.lesson.find((_, i) => id === `lesson${i}`);
  if (lesson) return lesson.reply[0];
  const line = s[id as keyof typeof s];
  if (typeof line === "string") return line;
}
export function valid(g: Game) {
  const m = memory(g),
    f = m.facts;
  const id = tender(g)?.id;
  const end = g.claims.conflicts.find((c) => c.island === id)?.result;
  const ready = keys.every((k) => f[k] === true);
  if (f.room === "meeting" && (!m.pressed || !ready || g.memory.read?.island !== id)) return false;
  if (
    f.room !== undefined &&
    ![...keys, "hall", "dame", "stairs", "arm", "letter", "meeting", "lesson", "reply"].includes(
      String(f.room),
    )
  )
    return false;
  if (
    f.trip !== undefined &&
    (end !== "stopped" || !["out", "back", "home"].includes(String(f.trip)))
  )
    return false;
  for (const key of keys) {
    if (f[key] && !rooms[key].notices.some((item, i) => item[3] && f[key + i] === true))
      return false;
  }
  for (const [key, value] of Object.entries(f)) {
    if (["room", "trip", "end", "person"].includes(key)) continue;
    if (key === "priorHost") {
      if (value !== id) return false;
    } else if (key === "reply") {
      if (value !== false && replyText(g) === undefined) return false;
    } else if (
      ["post", "sorted", "next", "settledCount", "answer", "drifting", "until"].includes(key)
    ) {
      if (!Number.isSafeInteger(value) || Number(value) < 0) return false;
    } else if (typeof value !== "boolean") return false;
    if (
      key.startsWith("sorry") &&
      (end !== "told" || !g.claims.forced.includes(Number(key.slice(5))))
    )
      return false;
  }
  return (
    (end ?? undefined) === f.end &&
    (!end || ready) &&
    (!f.justStopped || keys.some((k) => k === f.room && f[k])) &&
    (!f.post || m.won.length === 1) &&
    (f.drifting === undefined ||
      !!g.battle?.fighters.some((p) => p.boat === f.drifting && p.side === "them"))
  );
}
