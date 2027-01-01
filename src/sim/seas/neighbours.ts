import type { BattleOutcome, Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import {
  door,
  guests,
  labels as l,
  peoples,
  rules as r,
  SEA,
  sharePerk,
} from "../../content/seas/neighbours";
import { letters, locals, pictures, words as w } from "../../content/seas/neighbours-words";
import type { Effects } from "../../content/trades";
import { levelOf } from "../experience";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { raiseRock } from "../story";
import type { World } from "../world";
import { gone } from "./guests";
import { warlordWariness } from "./warlords";

export function chart(world: World, add: typeof raiseRock) {
  const sea = world.regions.filter((s) => s.ring === "rim").at(-r.distance);
  if (!sea) throw Error("missing rim");
  sea.name = SEA;
  const islands = world.islands.filter((i) => i.region === sea.id).sort((a, b) => a.y - b.y);
  // Two pairs across the top of the map, two across the bottom.
  for (const row of [0, 4]) {
    const group = islands.slice(row, row + 4).sort((a, b) => a.x - b.x);
    for (const [index, island] of group.entries()) {
      const contact = locals[row + index + 1];
      if (!contact) throw Error("missing contact");
      island.name = contact.island;
    }
  }
  const between = add(world, { x: sea.x + r.between.x, y: sea.y + r.between.y });
  Object.assign(between, { name: locals[0].island, nick: l.nick });
}
function local(g: Game, id: number) {
  const island = g.world.islands.find((i) => i.id === id);
  if (!island || g.world.regions[island.region]?.name !== SEA) return;
  return locals.find((c) => c.island === island.name);
}
function speaker(g: Game, id: number) {
  const c = local(g, id);
  return c === locals[3] && gone(g, "elf") ? locals[2] : c;
}
const peopleOf = (g: Game, id: number) => {
  const c = speaker(g, id);
  return c && peoples[Math.floor((locals.indexOf(c) - 1) / 2)];
};
const facts = (g: Game) => g.seas[SEA]?.facts;
function memory(g: Game) {
  const f = facts(g);
  if (!f) throw Error("missing sea");
  return f;
}
export function canOffer(g: Game, id: number, step: number) {
  if (local(g, id) === locals[3] && step === 1) return peoples.every((p) => facts(g)?.[p]);
  return true;
}
export function doorHere(g: Game, id: number) {
  const step = g.claims.problems.find((p) => p.island === id)?.step;
  if (step) return door(step > 3 ? step - 2 : step - 1, Number(facts(g)?.doors ?? 0));
}
export function visit(g: Game, id: number) {
  const c = speaker(g, id);
  if (!c) return;
  const p = peopleOf(g, id);
  const f = facts(g);
  if (!p)
    return {
      speaker: c.name,
      label: l.what,
      lines: [w.mostly, ...(f?.blessing ? [w.lamp] : [])],
      ...(f?.blessing && !f.ladder
        ? {
            answers: [
              { label: l.loan, reply: [l.ladderItem] },
              { label: l.leave, reply: [] },
            ],
          }
        : {}),
    };
  const lace = c === locals[6] && !f?.lace;
  const ready = levelOf(g) >= r.level && g.coin >= r.lace;
  return {
    speaker: c.name,
    label: lace ? l.shop : l.visit,
    lines: [
      l.blame,
      ...(lace ? [l.net, ...(!ready ? [l.buy, ...(g.coin < r.lace ? [l.noCoin] : [])] : [])] : []),
    ],
    answers: [
      { label: l.ladder, reply: [w[p]] },
      ...(lace && ready ? [{ label: l.buy, reply: [l.fitted] }] : []),
      { label: l.leave, reply: [] },
    ],
  };
}
export function onTalk(
  g: Game,
  kind: TalkKind,
  id: number | undefined,
  choice: number | null,
): undefined {
  if (id === undefined) return;
  const f = memory(g);
  if (kind === "landing") f[`brawl${id}`] = true;
  if (kind !== "visit") return;
  const p = peopleOf(g, id);
  if (choice === 0) {
    if (p) f[p] = true;
    else if (f.blessing) f.ladder = true;
  } else if (
    choice === 1 &&
    local(g, id) === locals[6] &&
    !f.lace &&
    levelOf(g) >= r.level &&
    g.coin >= r.lace
  ) {
    if (!g.testing) g.coin -= r.lace;
    f.lace = true;
  }
}
export function landing(g: Game, id: number) {
  const m = g.seas[SEA],
    c = speaker(g, id);
  if (c && m?.pressed && !m.facts[`brawl${id}`]) return { speaker: c.name, lines: [c.brawl] };
}
export function onAnchor(g: Game, id: number): undefined {
  const c = local(g, id);
  if (c) {
    const f = memory(g);

    f[`land${id}`] = true;
    if (Object.keys(f).filter((k) => k.startsWith("land")).length === 3 && !f.crew) f.crew = "due";
  } else if (loyal(g)) {
    const f = memory(g);
    const key = `met${id}`;
    const met = Number(f[key] ?? 0);
    if (met < r.familiar) {
      f[key] = met + 1;
      f.rumour = true;
    }
  }
}
export const loyal = (g: Game) => facts(g)?.end === "job";
export function markup(g: Game, id: number) {
  return loyal(g) && !local(g, id) && Number(facts(g)?.[`met${id}`] ?? 0) < r.familiar
    ? r.markup
    : 0;
}
export function wary(g: Game, id: number) {
  return !!markup(g, id) || facts(g)?.sulk === id;
}
export function recruit(g: Game, _origin: number, n: number) {
  if (facts(g)?.end !== "share") return;
  const guest = guests[n % guests.length];
  return g.world.islands.find((i) => i.name === guest?.island)?.id;
}
export function effects(g: Game, mod: Effects) {
  const f = facts(g);
  if (f?.lace) mod.rail *= r.rail;
  if (
    f?.end === "share" &&
    new Set(g.ship.logbook?.crew.map((h) => peopleOf(g, h.origin))).size > 1
  )
    mod.gather *= r.gather;
}
export function offerJob(g: Game, conflict: Conflict, perks: readonly string[]): Step {
  if (!warlordWariness(g, perks)) return conflict;
  const [job, ...others] = conflict.choices;
  if (memory(g).paper)
    return {
      ...conflict,
      text: w.offer,
      turns: [w.offer],
      hideButton: true,
      choices: [{ ...job, says: l.sign }, ...others],
    };
  return {
    ...conflict,
    choices: [
      {
        says: job.says,
        act: (game) => {
          memory(game).paper = true;
          return [];
        },
      },
      ...others,
    ],
  };
}

function quarrel(g: Game) {
  const f = memory(g);
  f.argument = true;
  g.memory.active = { scene: "message", turn: 0, choice: null };
}
export function onAnswer(
  g: Game,
  { island, step, choice }: ClaimResponse,
  { challenge, perksOf }: SeaTools,
): GameEvent[] {
  const f = memory(g);
  if (local(g, island) === locals[5] && typeof step === "number") {
    const used = Number(f.doors ?? 0);
    if (step !== 3) f.doors = step === 0 || used & (1 << choice) ? 0 : used | (1 << choice);
  }
  if (step !== "conflict") return [];
  if (choice === 2) {
    f.holiday = g.tick;
    return [];
  }
  delete f.paper;
  if (choice === 1) {
    const hard = warlordWariness(
      g,
      perksOf(g).map((p) => p.name),
    );
    const fight = challenge(
      g,
      l.fight,
      "brig",
      hard ? ["guns", "muskets", "strakes"] : ["guns", "muskets"],
      r.range,
    );
    f.foe = fight.id;
    quarrel(g);
    return fight.events;
  }
  // Keep the friends we had before the rumours. Later arrivals get three meetings.
  for (const id of [g.home, ...g.visitedMarkets, ...g.holdings.map((h) => h.island)]) {
    if (!local(g, id)) f[`met${id}`] = r.familiar;
  }
  f.end = "job";
  f.blessing = true;
  f.crowd = true;
  return [];
}
export function onBattle(g: Game, how: BattleOutcome, { takeIsland }: SeaTools): GameEvent[] {
  const m = g.seas[SEA];
  if (!m?.facts.foe) return [];
  const f = m.facts;
  if (how === "spoils") return [];
  if (how === "round") {
    if (g.battle?.stage === "fight" && (g.battle.round - 1) % r.argumentRounds === 0) quarrel(g);
    return [];
  }
  const foe = f.foe;
  delete f.foe;
  if (!g.battle) g.boats = g.boats.filter((b) => b.id !== foe);
  if (how !== "won" && how !== "they-sank") {
    f.loss = true;
    return [];
  }
  const host = g.world.islands.find((i) => i.name === locals[0].island);
  const open = g.claims.conflicts.find((c) => c.island === host?.id);
  if (!open) throw Error("missing challenge");
  open.result = "share";
  m.settled = g.tick;
  f.blessing = true;
  f.end = "share";
  f.victory = true;
  f.post = g.tick + ticksIn(r.letterDays);
  return [
    ...takeIsland(g, open.island, "agreement"),
    { type: "claim-log", text: `${sharePerk.name}. ${sharePerk.does}` },
  ];
}
function letterIndex(g: Game) {
  const index = Number(facts(g)?.index ?? 0);
  return letters[index]?.speaker === locals[3].name && gone(g, "elf")
    ? (index + 1) % letters.length
    : index;
}
function notice(g: Game): (Speech & { kind: string }) | undefined {
  const f = facts(g);
  if (!f) return;
  if (g.battle) {
    if (!f.argument) return;
    const lines = guests.flatMap((c) => {
      const i = g.world.islands.find((i) => i.name === c.island);
      if (!i) return [];
      const how = g.claims.forced.includes(i.id)
        ? l.forced
        : g.seas[SEA]?.bought.includes(i.id)
          ? l.bought
          : "";
      return how ? [l.guest(c.name, how)] : [];
    });
    return {
      kind: "argument",
      speaker: l.watch,
      scene: guests.map((c) => c.name).join(", "),
      lines: [...lines, w.argue],
      answers: [{ label: l.settle, reply: [] }],
    };
  }
  if (f.loss) return { kind: "loss", speaker: l.fight, lines: [w.lose] };
  if (f.victory)
    return {
      kind: "victory",
      speaker: l.fight,
      face: { portrait: pictures.kitchen.path, description: pictures.kitchen.description },
      lines: [w.beaten],
    };
  if (f.crowd) return { kind: "crowd", speaker: l.crowd, scene: l.firstMorning, lines: [w.crowd] };
  if (f.crew === "due") return { kind: "crew", speaker: l.crew, lines: [w.crew] };
  if (f.rumour) return { kind: "rumour", speaker: l.crew, lines: [l.rumour] };
  if (!f.end && typeof f.patrol === "number" && typeof f.other === "string") {
    const who = peoples[f.patrol];
    if (who)
      return {
        kind: "patrol",
        speaker: l.patrols[f.patrol] as string,
        lines: [l.patrol(who, f.other)],
        answers: [l.insist, l.agree(who), l.attack].map((label) => ({ label, reply: [] })),
      };
  }
  if (typeof f.post === "number" && g.tick >= f.post) {
    const letter = letters[letterIndex(g)];
    if (letter)
      return {
        kind: "letter",
        ...letter,
        scene: l.letter,
        answers: [...l.answers, l.later].map((label) => ({ label, reply: [] })),
      };
  }
}
export const message = (g: Game) => notice(g);
export function replyToMessage(
  g: Game,
  choice: number | null,
  { challenge }: SeaTools,
): GameEvent[] {
  const f = memory(g);
  const n = notice(g);
  if (!n) throw Error("missing message");
  if (n.kind === "patrol") {
    delete f.patrol;
    delete f.other;
    f.nextPatrol = g.tick + ticksIn(r.patrolDays);
    return choice === 2
      ? challenge(g, l.patrolName, "sloop", ["guns", "muskets"], r.range).events
      : [];
  }
  if (n.kind === "letter") {
    const index = letterIndex(g);
    if (choice === l.answers.length) {
      f.sulk =
        g.world.islands.find(
          (i) => i.name === (locals.find((c) => c.name === n.speaker) ?? locals[0]).island,
        )?.id ?? g.home;
      f.post = g.tick + ticksIn(r.reminderDays);
    } else {
      delete f.sulk;
      f.post = g.tick + ticksIn(r.letterDays);
      f.index = (index + 1) % letters.length;
    }
  } else if (n.kind === "crew") f.crew = true;
  else delete f[n.kind];
  return [];
}
export function onSail(g: Game): GameEvent[] {
  if (g.ship.anchored) return [];
  const f = memory(g);
  const sea = g.world.regions[g.region];
  if (!sea) return [];
  if (!f.end && f.patrol === undefined && g.tick >= Number(f.nextPatrol ?? 0)) {
    const crew = g.ship.logbook?.crew;
    const index = Math.floor(g.tick / ticksIn(r.patrolDays)) % peoples.length;
    const other = crew?.map((h) => peopleOf(g, h.origin)).find((p) => p && p !== peoples[index]);
    if (other) {
      f.patrol = index;
      f.other = other;
    }
  }
  if (
    g.tick >= Number(f.clear ?? 0) &&
    r.rocks.some(([x, y]) => Math.hypot(g.ship.x - sea.x - x, g.ship.y - sea.y - y) <= r.rockRadius)
  ) {
    g.ship.hull = Math.max(0, g.ship.hull - r.rockDamage);
    f.clear = g.tick + ticksIn(r.rockDelay);
    return [{ type: "claim-log", text: l.rock }];
  }
  return [];
}
export function onTick(g: Game): GameEvent[] {
  const f = facts(g);
  if (!f || g.world.regions[g.region]?.name !== SEA) return [];
  if (
    typeof f.holiday === "number" &&
    g.tick > f.holiday &&
    (g.tick - f.holiday) % ticksIn(r.year) === 0
  )
    return [{ type: "claim-log", text: l.holiday }];
  return [];
}
export function valid(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const f = m.facts;
  const host = g.world.islands.find((i) => i.name === locals[0].island);
  const end = g.claims.conflicts.find((c) => c.island === host?.id)?.result ?? undefined;
  const count = (x: unknown, max = Number.MAX_SAFE_INTEGER) =>
    typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= max;
  for (const [key, value] of Object.entries(f)) {
    if (key === "end") continue;
    if (key === "crew" && value === "due") continue;
    if (key === "doors" && count(value, (1 << peoples.length) - 1)) continue;
    if (key === "holiday" && count(value, g.tick)) continue;
    if (key === "foe" && count(value) && value !== 0 && !end) continue;
    if (key === "index" && end === "share" && count(value, letters.length - 1)) continue;
    if (key === "post" && end === "share" && count(value, g.tick + ticksIn(r.letterDays))) continue;
    if (key === "sulk" && end === "share" && typeof value === "number" && local(g, value)) continue;
    if (key === "patrol" && count(value, peoples.length - 1)) continue;
    if (key === "other" && peoples.some((p) => p === value)) continue;
    if ((key === "nextPatrol" || key === "clear") && count(value)) continue;
    if (
      /^met\d+$/.test(key) &&
      end === "job" &&
      count(value, r.familiar) &&
      g.world.islands.some((i) => i.id === Number(key.slice(3)))
    )
      continue;
    if (value !== true) return false;
    if (/^land\d+$/.test(key) && local(g, Number(key.slice(4)))) continue;
    if (/^brawl\d+$/.test(key) && m.pressed && local(g, Number(key.slice(5)))) continue;
    if (key === "ladder" && end) continue;
    if (key === "paper" && !end && !f.foe) continue;
    if (
      [
        "argument",
        "blessing",
        "crew",
        "lace",
        "loss",
        "victory",
        "crowd",
        "rumour",
        ...peoples,
      ].includes(key)
    )
      continue;
    return false;
  }
  return (
    f.end === end &&
    !!f.blessing === !!end &&
    m.pressed === (typeof f.holiday === "number") &&
    (!f.foe || g.battle?.fighters.some((b) => b.boat === f.foe) === true) &&
    (!f.argument || !!f.foe) &&
    (end === "share") === (f.post !== undefined) &&
    (f.other === undefined) === (f.patrol === undefined)
  );
}
