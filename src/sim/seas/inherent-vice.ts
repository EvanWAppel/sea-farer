import type { Answer, Speaker, Step } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { spoken } from "../../content/dialogue";
import { OPPOSITE } from "../../content/names";
import {
  ALIBI,
  clippings,
  confessions,
  legs,
  MOTIVE,
  places as p,
  people,
  portraits,
  SEA,
  verdicts,
  words as w,
} from "../../content/seas/inherent-vice-words";
import { deepPilot } from "../blessings";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { World } from "../world";
import { graffiti } from "./free-frunkle";
import { invitedHost } from "./invitation";

export function chart(world: World) {
  const region = world.regions.find((r) => r.name === SEA);
  if (!region) throw Error("missing deep sea");
  for (const i of world.islands)
    if (i.region === region.id)
      i.name = world.ports.some((port) => port.island === i.id) ? ALIBI : MOTIVE;
}
function facts(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error("missing case");
  return m.facts;
}
function go(says: string, page: string, after?: string): Answer {
  return {
    says,
    ...(after && { after }),
    act(g) {
      facts(g).page = page;
      return [];
    },
  };
}
function outcome(g: Game, name: string) {
  const sea = g.world.regions.find((r) => r.name === name);
  return (
    sea &&
    g.claims.conflicts.find((c) =>
      g.world.islands.some((i) => i.id === c.island && i.region === sea.id),
    )?.result
  );
}
export function wall(g: Game) {
  const lines: string[] = [clippings.frunkle];
  const add = (key: keyof typeof clippings) => lines.push(clippings[key]);
  const temples = outcome(g, "Ur-Gamesh");
  if (temples === "burned" || temples === "kept") add(temples);
  const order = outcome(g, "Kopekiya");
  if (order === "organized" || order === "forged") add("shoes");
  if (g.seas["Mai Tai Town"]?.facts.mixed) add("drink");
  const agent = outcome(g, "Greenwood");
  if (agent === "mulch" || agent === "skelly") add("bed");
  const rail = outcome(g, "The Bleeding Edge");
  if (rail === "rail" || rail === "ride") add("edge");
  const pile = g.world.islands.find((i) => i.name === "The Pile");
  const glow = g.seas["The Afterglow"];
  if (
    (pile && glow?.answers[pile.id] !== undefined) ||
    glow?.facts.off ||
    outcome(g, "The Afterglow") === "off"
  )
    add("coat");
  const breath = outcome(g, OPPOSITE);
  if (breath === "cork" || breath === "word") add(breath);
  if (outcome(g, "Much Obliged")) add("chin");
  return lines;
}

const { Lucky, Dot, Magnus } = people;
function line(g: Game, person: typeof Lucky | typeof Dot | typeof Magnus) {
  const end = g.seas[SEA]?.facts.end;
  return end === "open" || end === "closed" ? person[end] : person.greeting;
}
export function welcome(g: Game, c: Contact) {
  return { line: line(g, c.island === MOTIVE ? Magnus : Lucky) };
}
function motiveTakenByForce(g: Game) {
  const id = g.world.islands.find((i) => i.name === MOTIVE)?.id;
  return id !== undefined && g.claims.forced.includes(id);
}
function room(g: Game): Step {
  const forced = motiveTakenByForce(g);
  const choices: Answer[] = confessions.map((who) => ({
    ...go(who.says, "room", [spoken(who.name, who.line), spoken(p.lucky, w.wrong)].join("\n")),
    who: forced && who.name === Magnus.name ? { ...who, ...portraits.magnusHurt } : who,
  }));
  choices.splice(3, 0, {
    says: p.name,
    after: [p.drop, w.cup, p.cloth, spoken(p.lucky, w.kitchen)].join("\n"),
    unseen: true,
    act(g) {
      Object.assign(facts(g), { named: true, page: "landing" });
      return [];
    },
  });
  const [first, ...others] = choices;
  if (!first) throw Error("empty room");
  return {
    text: w.crowd,
    scene: p.chairs,
    speaker: { ...Lucky, ...(forced ? portraits.roomHurt : portraits.room) },
    choices: [first, ...others, go(p.leave, "office")],
  };
}

function office(g: Game, main?: Step): Step {
  const f = g.seas[SEA]?.facts;
  const page = f?.page;
  const back = go(p.back, "office");
  const read = (speaker: Speaker, text: string, ...rest: string[]): Step => ({
    speaker,
    text,
    turns: [text, ...rest],
    choices: [back],
    hideButton: true,
  });
  if (main) {
    if (page === "room") return room(g);
    if (page === "dawn")
      return { text: w.dawn, scene: p.jail, speaker: Lucky, choices: [go(p.return, "arrest")] };
    if (page === "arrest")
      return { speaker: Lucky, text: Lucky.arrest, choices: [go(p.next, "thanks")] };
    if (page === "thanks") return { speaker: Dot, text: Dot.arrest, choices: [go(p.next, "room")] };
    if (page === "landing")
      return {
        speaker: Dot,
        text: w.landing,
        hideButton: true,
        choices: [
          { ...go(p.ask, "landing", w.wants), who: Dot },
          ...verdicts,
          go(p.later, "office", p.wait),
        ],
      };
  }
  if (typeof page === "string" && page.startsWith("legs")) {
    const index = Number(page.slice(4));
    const speech = legs[index];
    const ask = legs[index + 1];
    if (speech && ask && index < 10)
      return {
        speaker: Lucky,
        text: speech,
        choices: [go(ask, `legs${index + 2}`), back],
        hideButton: true,
      };
    return read({ ...Lucky, ...portraits.office }, legs[10], spoken(Dot.name, legs[11]), legs[12]);
  }
  const clues = p.clues;
  switch (page) {
    case "case":
      return read(Lucky, w.case);
    case "letter":
      return read(Lucky, clues.letter, w.letter);
    case "description":
      return read(Lucky, clues.description, w.description);
    case "fee":
      return read(Lucky, clues.fee, w.button);
    case "file":
      return read(Lucky, clues.file, w.ellipsis);
    case "policy":
      return read(Lucky, w.policy, w.knees);
    case "wall": {
      const [first, ...rest] = wall(g);
      return read(Lucky, `${clues.wall} ${first}`, ...rest);
    }
    case "desk":
      return {
        speaker: Dot,
        text: line(g, Dot),
        choices: [go(p.milk, "office", w.milk), back],
        hideButton: true,
      };
    case "bar":
      return read(confessions[0], w.coral, w.song);
    case "houses":
      return read(confessions[1], w.buck);
    case "pier": {
      const pilot = deepPilot(g);
      return read(confessions[6], w.pier, ...(pilot ? [w.pilot(pilot.name)] : []));
    }
    case "street":
      return read({ name: p.streetTalk, ...portraits.street }, w.men);
  }
  const scene =
    f?.end === "closed" ? p.partners : f?.end === "open" ? p.office : `${p.town}. ${p.coffee}`;
  const text = line(g, Lucky);
  const turns: string[] = [text];
  if (outcome(g, "Greenwood") === "skelly") turns.push(w.skeptic);
  return {
    speaker: f?.end === "open" ? Lucky : { ...Lucky, ...portraits.office },
    scene,
    text,
    turns,
    hideButton: true,
    choices: [
      go(p.case, "case"),
      ...(main && (f?.named || invitedHost(g, ALIBI))
        ? [f?.named ? go(p.again, "landing") : go(p.meeting, "room")]
        : []),
      go(f?.end === "open" ? p.aboard : p.desk, "desk"),
      go(p.legs, "legs0"),
      go(p.file, "file"),
      go(p.description, "description"),
      go(p.letter, "letter"),
      go(p.fee, "fee"),
      go(p.policy, "policy"),
      go(p.wall, "wall"),
      go(p.streetTalk, "street"),
      go(p.bar, "bar"),
      go(p.houses, "houses"),
      go(p.pier, "pier"),
    ],
  };
}
export function business(g: Game, island: string, main?: Step): Step | undefined {
  if (island === ALIBI) return office(g, main);
  if (island !== MOTIVE) return;
  const m = g.seas[SEA];
  const forced = motiveTakenByForce(g);
  const speaker = forced ? { ...Magnus, ...portraits.magnusHurt } : Magnus;
  if (m?.pressed && !m.facts.jail)
    return {
      speaker,
      text: Magnus.arrest,
      choices: [
        {
          says: p.next,
          act(g) {
            facts(g).jail = true;
            return [];
          },
        },
      ],
    };
  const id = g.world.islands.find((i) => i.name === island)?.id;
  const scene = forced ? p.forced : id !== undefined && m?.bought.includes(id) ? p.bought : p.shot;
  const side: [Answer, Answer] = [
    {
      says: p.wardrobe,
      who: confessions[3],
      after: `${w.fern} ${p.clues.wardrobe}`,
      act: () => [],
    },
    { says: p.backLot, unseen: true, after: [p.sign, ...graffiti(g)].join(" · "), act: () => [] },
  ];
  if (main) return { ...main, choices: [...main.choices, ...side] };
  return { text: scene, speaker, turns: [scene, line(g, Magnus)], choices: side };
}
export function finish(g: Game, answer: ClaimResponse, { passQueues }: SeaTools) {
  const events: GameEvent[] = [];
  if (answer.step !== "conflict") return events;
  const f = facts(g);
  const end = outcome(g, SEA);
  if (end) {
    Object.assign(f, { end, page: "office" });
    if (end === "open") events.push({ type: "claim-log", text: w.closing });
  } else {
    const dawn = g.tick - (g.tick % ticksIn(1)) + ticksIn(1);
    while (g.tick < dawn) {
      g.tick++;
      events.push(...passQueues(g));
    }
    f.page = "dawn";
  }
  return events;
}

const pages = new Set([
  "office",
  "case",
  "letter",
  "description",
  "fee",
  "file",
  "policy",
  "wall",
  "desk",
  "bar",
  "houses",
  "pier",
  "street",
  "room",
  "dawn",
  "arrest",
  "thanks",
  "landing",
  "legs0",
  "legs2",
  "legs4",
  "legs6",
  "legs8",
  "legs10",
]);
export function valid(g: Game) {
  const m = g.seas[SEA];
  if (!m) return false;
  const f = m.facts,
    end = outcome(g, SEA);
  if ((end ?? undefined) !== f.end || (end && !f.named)) return false;
  if (f.page !== undefined && (typeof f.page !== "string" || !pages.has(f.page))) return false;
  if ((f.page === "landing" && !f.named) || (f.jail && !m.pressed)) return false;
  return Object.entries(f).every(([key, v]) => {
    if (key === "end" || key === "page") return true;
    if (["lost", "fishing", "inside", "named", "jail"].includes(key)) return typeof v === "boolean";
    if (["heading", "hole", "angle", "cleared"].includes(key) || key.startsWith("front:"))
      return typeof v === "number";
    if (key === "priorHost") return g.world.islands.some((i) => i.id === v && i.name === ALIBI);
    if (key === "earned" || key === "owed")
      return !!end && typeof v === "number" && Number.isInteger(v) && v >= 0;
    if (key.startsWith("bill:"))
      return (
        end === "closed" && (v === true || (typeof v === "number" && Number.isInteger(v) && v >= 0))
      );
    return end === "open" && v === true && (key === "spoken" || /^(met|visit):\d+$/.test(key));
  });
}
