import type { Answer, SeaClaims, Speech, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { TITLES } from "../../content/levels";
import { A, asylum, room } from "../../content/seas/asylum";
import {
  admit,
  ask,
  HOST,
  house,
  SEA,
  teen,
  voices,
  W,
  wards,
} from "../../content/seas/asylum-words";
import { things } from "../../content/seas/things";
import { dist } from "../geometry";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import { canHang, cells, prison, settle } from "./asylum-water";
import { graffiti } from "./free-frunkle";

export const facts = (g: Game) => g.seas[SEA]?.facts;
export const note = (text: string): GameEvent => ({ type: "claim-log", text });
const asName = (id: number, g: Game) => g.world.islands.find((i) => i.id === id)?.name;
export function first(g: Game, { playerTitle }: SeaTools): Speech {
  const replies = [
    ...(g.claims.conflicts.some((c) => c.result === "kept") ? [W.good] : []),
    admit.gown,
    admit.clipboard,
    admit.doctor,
    admit.crew,
    ...(g.seas["The Afterglow"]?.facts.off ? [W.machine] : []),
  ];
  return {
    speaker: W.attendant,
    lines: [
      admit.quay,
      admit.who,
      ...(playerTitle(g) === TITLES.conquest.man ? [admit.emperor] : []),
    ],
    answers: [
      { label: W.deny, reply: [admit.deny, ...replies] },
      { label: W.agree, reply: [admit.agree, ...replies] },
      { label: W.silentAnswer, reply: [admit.silent, ...replies] },
    ],
  };
}
export function finish(
  g: Game,
  kind: TalkKind,
  island: number | undefined,
  _choice: number | null,
  { remember, passQueues }: SeaTools,
) {
  const f = remember(g, asylum).facts;
  if (kind === "first") {
    const events: GameEvent[] = [];
    const until = g.tick + ticksIn(A.afternoon);
    while (g.tick < until) {
      g.tick++;
      events.push(...passQueues(g));
    }
    return events;
  }
  if (kind === "landing") f[`quiet${island}`] = true;
  if (kind === "visit" && island === undefined) {
    if (f.outside) delete f.outside;
    else f.letter = true;
  }
}
export function landing(g: Game, island: number): Speech | undefined {
  const m = g.seas[SEA];
  if (!m?.pressed || m.facts[`quiet${island}`]) return;
  const person = wards.find((w) => w.island === asName(island, g));
  if (person) return { lines: [voices[person.name].dead] };
}
export function welcome(g: Game, person: Contact, _perks: readonly string[], island: number) {
  const staff = person.island === HOST || person.island === W.welcome;
  const sign = g.neon.islands.some(
    (id) => g.world.regions[g.world.islands.find((i) => i.id === id)?.region ?? -1]?.name === SEA,
  );
  const f = facts(g);
  const opening = [
    person.opening,
    person.island === W.welcome && g.seas[SEA]?.arrived && W.doctor,
    person.island === "Nothing Wrong" && graffiti(g, W.prescription).join(" "),
    sign && (staff ? W.denial : W.sign),
    person.island === W.welcome && f?.keys && (cells(g).length ? W.hiss : W.silent),
    person.island === HOST && f?.pirrig && W.pirrig,
  ]
    .filter(Boolean)
    .join(" ");
  const ward = wards.find((w) => w.island === person.island);
  return {
    opening,
    ...(ward && g.seas[SEA]?.pressed && !f?.[`quiet${island}`] && { line: voices[ward.name].dead }),
  };
}
export function visit(g: Game, id: number) {
  if (
    asName(id, g) !== W.welcome ||
    !g.claims.problems.some((p) => p.island === id && p.step === null)
  )
    return;
  const m = g.seas[SEA];
  const turns = m?.pressed
    ? [voices.shit.dead, ...(m.facts.keys ? [W.turned(g.player)] : [])]
    : [...room, ...(m?.facts.keys ? [voices.shit.keys] : m?.facts.open ? [voices.shit.open] : [])];
  return {
    label: W.inside,
    kind: "inspect" as const,
    speaker: m?.pressed ? W.welcome : "shit",
    lines: turns,
  };
}
export function aboard(g: Game): Speech | undefined {
  const f = facts(g);
  if (!f) return;
  if (f.outside) return { speaker: W.welcome, lines: [house.afterwards, house.crew] };
  if (typeof f.died === "number" && !f.letter && g.tick - f.died >= ticksIn(A.letter))
    return { speaker: W.teen, lines: [...(!f.metTeen ? [W.unknown] : []), teen.letter] };
}
export function gus(this: Step, g: Game, _id: number, tools: SeaTools) {
  if (tools.perksOf(g).some((p) => p.name === "Skeptic"))
    return { ...this, turns: [W.skeptic, W.hurt, ask.gus] };
}
export function wreck(g: Game) {
  const i = g.world.islands.find((i) => i.name === "Phantom");
  if (!i || !g.claims.problems.some((p) => p.island === i.id && p.step === 1 && !p.claimed)) return;
  const centre = g.world.regions[i.region];
  if (!centre) return;
  const angle = Math.atan2(centre.y - i.y, centre.x - i.x);
  return {
    x: i.x + (i.reach + A.wreckGap) * Math.cos(angle),
    y: i.y + (i.reach + A.wreckGap) * Math.sin(angle),
  };
}
export function canOffer(g: Game, id: number, step: number) {
  if (asName(id, g) !== "Phantom" || !step) return true;
  const at = wreck(g);
  return !!at && dist(at, g.ship) <= A.reach;
}
export function activities(...[g, , here]: Parameters<NonNullable<SeaClaims["activities"]>>) {
  const f = facts(g);
  if (!f) return [];
  const cards: ReturnType<NonNullable<SeaClaims["activities"]>> = prison(g);
  if (canHang(g))
    cards.push({
      island: here?.id ?? HOST,
      card: {
        text: W.round,
        choices: [
          {
            says: things.hang,
            act: () => {
              f.engaged = true;
              return [];
            },
          },
        ],
      },
    });
  if (here?.name === "The Pile" && f.house) {
    const choices: Answer[] = [];
    for (const key of Object.keys(W.ask) as (keyof typeof W.ask)[]) {
      if (
        f[`teen:${key}`] ||
        (key === "stays"
          ? !f.signed
          : (key === "thanks" || key === "happy") && !g.seas[SEA]?.pressed)
      )
        continue;
      choices.push({
        says: W.ask[key],
        after: key === "house" ? [teen[key], W.doesntFit].join(" ") : teen[key],
        act: () => {
          f[`teen:${key}`] = true;
          f.metTeen = true;
          return [];
        },
      });
    }
    if (choices.length)
      cards.push({
        island: here.id,
        card: {
          text: W.teen,
          speaker: { name: W.teen, portrait: "", description: W.teen },
          choices: choices as [Answer, ...Answer[]],
        },
      });
  }
  return cards;
}
// Older charts may already hold Observation before any of the other wards.
export function onClaim(g: Game, island: number) {
  const f = facts(g);
  if (f && asName(island, g) === HOST) f.claimedHost = island;
}
export function answer(g: Game, { island, step, choice }: ClaimResponse, tools: SeaTools) {
  const m = tools.remember(g, asylum),
    f = m.facts;
  if (step === "conflict") return settle(g, tools);
  switch (asName(island, g)) {
    case W.welcome:
      if (step === 0) f.house = true;
      else if (m.pressed) {
        f.died = g.tick;
        f.outside = true;
      } else f.signed = true;
      break;
    case "Arm's Length":
      if (step === 1) {
        g.ship.hold.provisions += tools.roomFor(g, "provisions");
        g.ship.hungry = false;
        g.ship.meal = 0;
      }
      break;
    case "Up":
      f.linnet = true;
      break;
    case "Plus One":
      if (step === 1 || choice === 1) f.gus = true;
      break;
    case "Good Behaviour":
      if (choice === 1) f.stamped = true;
      else delete f.stamped;
      break;
  }
  return [];
}
export function valid(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const f = m.facts;
  const end = g.claims.conflicts.find((c) => asName(c.island, g) === HOST)?.result;
  return (
    !!f.open === (end === "openHouse") &&
    !!f.keys === (end === "visitingHours") &&
    m.pressed === (typeof f.died === "number") &&
    !(f.signed && m.pressed) &&
    (!f.letter || m.pressed) &&
    (!f.collect || (Number.isInteger(f.ships) && Number(f.ships) <= A.ships + A.favour)) &&
    (!f.running || (!!f.collect && !f.clear && typeof f.sailed === "number")) &&
    (!f.read || !!f.clear) &&
    (!end || !!f.read) &&
    (!!f.keys || !Object.keys(f).some((k) => k.startsWith("captive:") || k.startsWith("offer:"))) &&
    Object.entries(f).every(([k, v]) =>
      typeof v === "number"
        ? v >= 0
        : typeof v === "string"
          ? /^(quilt:|captive:|offer:|hand|side:|away)/.test(k)
          : v === true,
    )
  );
}
