import type { Answer, Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import {
  answers,
  attempts,
  dwight,
  harlan,
  ledger,
  OURS,
  odalee,
  porchFace,
  purl,
  rules,
  SEA,
  second,
  standingPurl,
  THEIRS,
  tiny,
  W,
} from "../../content/seas/fixing-to-words";
import type { SeaTools } from "../sea-tools";
import type { ClaimResponse, Game, GameEvent } from "../state";
import type { World } from "../world";
import { graffiti } from "./free-frunkle";

function islandById(world: World, id: number) {
  const island = world.islands.find((i) => i.id === id);
  if (!island) throw Error(SEA);
  return island;
}

export const log = (text: string): GameEvent => ({ type: "claim-log", text });
export function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error(SEA);
  return m;
}
function speaker(g: Game, name: string) {
  return name === purl && g.claims.forced.some((id) => islandById(g.world, id).name === THEIRS)
    ? standingPurl
    : porchFace(name);
}
function row(g: Game, what: string, result: string) {
  const f = memory(g).facts;
  const n = Number(f.rows ?? 0);
  f[`row${n}`] = [g.player ?? W.captain, what, result].join(" · ");
  f.rows = n + 1;
}
function sink(g: Game, what: string, result: string) {
  const f = memory(g).facts;
  f.steps = Math.max(1, Number(f.steps ?? rules.steps) - 1);
  f.patches = Number(f.patches ?? 0) + 1;
  row(g, what, result);
}
export function book(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (!f?.ledger) return;
  const lines = [W.heading, ...ledger.map((r) => r.join(" · "))];
  for (let n = 0; n < Number(f.rows ?? 0); n++) lines.push(String(f[`row${n}`]));
  return { label: W.book, kind: "inspect" as const, speaker: purl, lines };
}
export function welcome(g: Game, c: Contact, perks: readonly string[], id: number) {
  const m = g.seas[SEA];
  const legacy = m?.won.includes(id);
  return {
    ...(perks.includes(W.skeptic) && { opening: c.name === harlan ? W.loud : W.right }),
    line: legacy ? c.greeting : (c.line ?? c.greeting),
  };
}
export function landing(g: Game, id: number) {
  const m = g.seas[SEA];
  const name = islandById(g.world, id).name;
  if (
    !m?.facts[name] &&
    !m?.bought.includes(id) &&
    !g.claims.forced.includes(id) &&
    !(name === THEIRS ? m?.facts.ledger : m?.facts.read)
  )
    return { lines: name === OURS ? [W.description, W.firstH, W.sign] : [W.description, W.firstP] };
  if (name === OURS && m?.facts.end && !m.facts.seenEnd) {
    const mine = m.facts.end === "doubt";
    return { lines: [mine ? W.mine : W.nobody, mine ? W.toldMine : W.toldNobody] };
  }
  if (name === OURS && m?.second.includes(id) && !m.facts.secondO)
    return { speaker: odalee, lines: [second[2][m.facts.end === "doubt" ? 0 : 1]] };
}
export function onTalk(g: Game, kind: TalkKind, id: number | undefined, choice: number | null) {
  const m = memory(g),
    f = m.facts;
  if (kind === "landing" && id !== undefined) {
    if (f.end && !f.seenEnd) f.seenEnd = true;
    else if (m.second.includes(id)) f.secondO = true;
    else f[islandById(g.world, id).name] = true;
  }
  if (kind === "amends") f.board = g.called;
  if (kind === "visit") {
    if (f.quay !== undefined) {
      delete f.quay;
      if (choice === 0) f.taken = true;
    } else f.asked = true;
  }
  return [];
}
export function onAnchor(g: Game, id: number, tools: SeaTools) {
  const m = memory(g),
    f = m.facts,
    land = islandById(g.world, id);
  const sea = g.world.regions[land.region];
  if (!sea) return;
  if (id !== f.quay) delete f.quay;
  if (id === f.last) f.returned = true;
  if (sea.name !== SEA) {
    if (!tools.countsAsSea(sea)) return;
    if (m.pressed && !f.taken && !f[`drink${sea.id}`]) {
      f[`drink${sea.id}`] = true;
      f.visits = Number(f.visits ?? 0) + 1;
      f.quay = id;
    }
    if (f.end && !f[`news${sea.id}`]) {
      f[`news${sea.id}`] = true;
      return [log(f.end === "doubt" ? W.rumour : W.stranger)];
    }
    return;
  }
  if (land.name === THEIRS) {
    if (f.oiled) {
      delete f.oiled;
      f.salted = true;
    }
    return;
  }
  f.band = g.tick;
  return f.end === "corrected" ? [log(W.one)] : [log(W.band), log(W.passing)];
}
export function aboard(g: Game, { atCoast }: SeaTools): Speech | undefined {
  const m = memory(g),
    f = m.facts;
  if (typeof f.quay === "number" && g.ship.anchored && atCoast(islandById(g.world, f.quay), g.ship))
    return {
      speaker: dwight,
      lines: [f.visits === 1 ? W.first : f.visits === 2 ? W.second : W.later],
      answers: [
        { label: W.accept, reply: [W.return] },
        { label: W.keep, reply: [] },
      ],
    };
  if (
    m.reason === null ||
    f.asked ||
    !g.ship.anchored ||
    !g.world.islands.some((i) => i.name === THEIRS && atCoast(i, g.ship))
  )
    return;
  if (typeof f.last !== "number")
    return {
      speaker: purl,
      lines: [W.never],
      answers: [W.yes, W.no].map((label) => ({ label, reply: [W.mm] })),
    };
  const land = islandById(g.world, f.last);
  return {
    speaker: purl,
    lines: [W.back.replace("[Contact]", String(f.person)).replace("[island]", land.name)],
    answers: answers.map(([label, yes, no]) => ({ label, reply: [f.returned ? yes : no] })),
  };
}

export function solved(g: Game, id: number, tools: SeaTools, answer?: Answer) {
  const land = g.world.islands.find((i) => i.id === id);
  const region = g.world.regions.find((r) => r.name === SEA);
  const def = region && tools.written(g.world, region.id);
  if (!land || !def) return;
  const f = tools.remember(g, def).facts;
  delete f[`due${id}`];
  // A changing list (for instance, the crew) can share one saved answer number.
  if (answer?.remember !== undefined) f[`said${id}`] = answer.says;
  if (f.ledger || land.name === THEIRS) return;
  const sea = tools.written(g.world, land.region);
  const person = sea?.contacts?.find((c) => c.island === land.name);
  if (!person) return;
  f.last = id;
  f.person = (sea?.contact?.(g, person) ?? person).name;
  f.returned = false;
}

export function onClaim(g: Game, id: number, tools: SeaTools) {
  const f = memory(g).facts;
  if (islandById(g.world, id).name === OURS && !f.safe) f.priorHost = id;
  if (islandById(g.world, id).name !== THEIRS || f.ledger) return;
  // Older charts recorded when each problem ended, before Purl kept track of return visits.
  if (f.last === undefined) {
    const past = g.claims.problems
      .filter((p) => p.step === null && p.island !== id)
      .sort((a, b) => b.since - a.since);
    for (const p of past) {
      solved(g, p.island, tools);
      if (f.last !== undefined) break;
    }
  }
  f.ledger = true;
  if (g.claims.forced.includes(id)) row(g, THEIRS, W.took);
}
export function chair(): Step {
  const fix = (says: string): Answer => ({
    says,
    after: W.thanks,
    act: (g) => {
      const f = memory(g).facts;
      f.oiled = true;
      delete f.salted;
      row(g, says, W.fixed);
      return [];
    },
  });
  return {
    text: W.clues,
    choices: [fix(W.oil), ...W.fixes.map(fix), { says: W.sit, quiet: true }],
  };
}
function next(says: string, key: string, value: boolean | string = true): Answer {
  return {
    says,
    act: (g) => {
      memory(g).facts[key] = value;
      return [];
    },
  };
}
function hear(who: string, says: string): Answer {
  return next(says, who === purl ? "askingPurl" : "hearing", who);
}
function testimony(g: Game, who: string): Step {
  const lines =
    who === harlan
      ? [W.daddy, W.hole]
      : who === odalee
        ? [W.weigh, W.sail]
        : who === tiny
          ? [
              W.tongue,
              W.kelp,
              g.seas[W.edge]?.facts.won === "fight" ? W.lastJar : W.kitchens,
              W.wool,
            ]
          : [
              ...(memory(g).facts.sitting ? [W.emmett, W.still, W.lend] : []),
              W.honey,
              W.plates,
              W.piano,
            ];
  return {
    speaker: speaker(g, who),
    text: lines.join(" "),
    turns: lines,
    hideButton: true,
    choices: [
      {
        says: W.next,
        act: (g) => {
          const f = memory(g).facts;
          f[who] = true;
          if (who === purl) {
            delete f.askingPurl;
            delete f.sitting;
          } else delete f.hearing;
          return [];
        },
      },
    ],
  };
}
export function business(g: Game, island: string, main?: Step): Step | undefined {
  const f = g.seas[SEA]?.facts;
  if (island === OURS) {
    if (main) return main;
    if (f?.end)
      return {
        speaker: speaker(g, odalee),
        text: f.end === "doubt" ? W.rhyme : W.six,
        choices: [
          { says: W.roomLabel, after: f.end === "doubt" ? W.anthem : W.one, act: () => [] },
        ],
      };
    if (typeof f?.angle === "number") return;
    return presidents(g, false);
  }
  if (main) return f?.salted ? { ...main, text: [W.again, W.salt].join(" ") } : main;
  if (f?.sitting && !f.quiet)
    return {
      speaker: speaker(g, purl),
      text: W.emmett,
      turns: [W.emmett, W.still, W.lend],
      choices: [
        {
          says: W.next,
          act: (g) => {
            delete memory(g).facts.sitting;
            return [];
          },
        },
      ],
    };
  if (f?.quiet && !f[purl]) {
    if (f.askingPurl === purl) return testimony(g, purl);
    return { speaker: speaker(g, purl), text: W.porch, choices: [hear(purl, W.askP)] };
  }
}
function presidents(g: Game, ready: boolean): Step {
  const f = g.seas[SEA]?.facts;
  const who = String(f?.room ?? harlan);
  const n = Number(f?.steps ?? rules.steps);
  const choice = (says: string, after: string): Answer => ({
    says,
    after,
    act: (g) => {
      sink(g, says, W.failed);
      return [];
    },
  });
  const room =
    who === odalee
      ? W.room
      : who === tiny
        ? W.pit
        : who === dwight
          ? n === rules.steps
            ? W.steps
            : dwight
          : W.seat;
  const line =
    who === odalee
      ? W.anthem
      : who === tiny
        ? W.mustard
        : who === dwight
          ? W.porchFlag
          : W.solution;
  const offer = (says: string, after: string): Answer => ({ says, after, act: () => [] });
  const extra =
    who === tiny
      ? [offer(W.vinegar, W.wrong), offer(W.mustardAnswer, W.wrong)]
      : who === odalee
        ? [offer(W.heavy, W.pride)]
        : [];
  const places = [
    [harlan, W.seatLabel],
    [odalee, W.roomLabel],
    [tiny, W.pitLabel],
    [dwight, W.stepsLabel],
  ] as const;
  const text = [W.stepCount(n), n === 1 ? W.wet : "", ready ? W.meeting : "", line]
    .filter(Boolean)
    .join(" · ");
  return {
    text,
    scene: room,
    speaker: speaker(g, who),
    hideButton: true,
    choices: [
      choice(W.agree, W.delighted),
      choice(W.disagree, who === harlan ? W.louder : W.flag),
      offer(W.last, W.fine),
      ...extra,
      offer(W.askEnemy, W.enemy),
      ...(who !== harlan
        ? [
            offer(
              W.situation,
              who === odalee ? ledger[2][1] : who === tiny ? ledger[4][1] : ledger[6][1],
            ),
          ]
        : []),
      ...places.filter(([name]) => name !== who).map(([name, label]) => next(label, "room", name)),
      ...(ready ? [next(W.read, "read")] : []),
    ],
  };
}
export function meeting(g: Game, conflict: Conflict): Step | undefined {
  const f = memory(g).facts;
  if (f.safe)
    return {
      ...conflict,
      speaker: speaker(g, odalee),
      hideButton: true,
      turns: [
        graffiti(g, W.lift).join(" "),
        [purl, W.under].join(" · "),
        W.nineSteps,
        W.looks,
        W.whose,
      ],
      choices: [
        { ...conflict.choices[0], after: W.rhyme },
        { says: W.nobodyLabel, as: "corrected", after: W.six },
      ],
    };
  if (typeof f.angle === "number") return;
  if (!f.read) return presidents(g, true);
  if (!f.question)
    return {
      speaker: speaker(g, harlan),
      text: W.page,
      turns: [
        W.laugh,
        ...ledger.filter(([name]) => name === harlan).map((r) => r.join(" · ")),
        W.page,
      ],
      hideButton: true,
      choices: [next(W.question, "question")],
    };
  if (!f.quiet) {
    const tryIt = ([says, result]: (typeof attempts)[number]): Answer => ({
      says,
      after: [result, W.cheer].join(" "),
      act: (g) => {
        sink(g, says, result);
        return [];
      },
    });
    return {
      text: W.ask,
      scene: [W.mouth, W.chairs].join(" "),
      choices: [
        tryIt(attempts[0]),
        tryIt(attempts[1]),
        tryIt(attempts[2]),
        {
          says: W.unknown,
          after: [W.water, W.neither].join(" "),
          act: (g) => {
            const f = memory(g).facts;
            f.quiet = true;
            row(g, W.unknown, W.quiet);
            return [log(W.onions), log(W.bernard)];
          },
        },
      ],
    };
  }
  if (typeof f.hearing === "string" && f.hearing !== purl) return testimony(g, f.hearing);
  const choices = [hear(harlan, W.askH), hear(odalee, W.askO), hear(tiny, W.askT)] as const;
  if (f[harlan] && f[odalee] && f[tiny] && f[purl]) {
    return {
      text: W.ropeHint,
      hideButton: true,
      choices: [
        {
          says: W.rope,
          after: W.watch,
          act: (g) => {
            const i = g.world.islands.find((i) => i.name === OURS);
            if (!i) throw Error(OURS);
            f.angle = Math.atan2(g.ship.y - i.y, g.ship.x - i.x);
            f.arc = 0;
            return [log(W.ropeHint)];
          },
        },
      ],
    };
  }
  return { text: W.neither, more: W.seek, hideButton: true, choices };
}
export function onAnswer(g: Game, { step }: ClaimResponse, _tools: SeaTools) {
  const m = memory(g),
    f = m.facts;
  if (typeof step === "number") {
    f.sitting = true;
    row(g, W.sit, W.lent);
  } else if (m.settled === null) sink(g, W.drink, W.holeTwo);
  else
    f.end =
      g.claims.conflicts.find((c) => islandById(g.world, c.island).name === OURS)?.result ?? false;
  return [];
}
export function valid(g: Game) {
  const m = memory(g),
    f = m.facts;
  const end = g.claims.conflicts.find((c) => islandById(g.world, c.island).name === OURS)?.result;
  return (
    (f.rows === undefined ||
      (Number.isSafeInteger(f.rows) &&
        Number(f.rows) >= 0 &&
        Number(f.rows) <= Object.keys(f).length)) &&
    (end ?? undefined) === f.end &&
    (!end || !!f.safe) &&
    (!f.safe || !!(f[harlan] && f[purl] && f[tiny] && f[odalee])) &&
    (f.steps === undefined ||
      (Number.isInteger(f.steps) && Number(f.steps) >= 1 && Number(f.steps) <= rules.restored))
  );
}
