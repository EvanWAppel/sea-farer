import { speechTurns } from "../content/claiming";
import { DAYLIGHT } from "../content/tuning";
import { UR_CONTACTS, UR_GAMESH } from "../content/ur-gamesh";
import {
  BELET,
  BOUGHT,
  COMB,
  DUCK,
  FORCE,
  GRUDGE,
  GUEST,
  HADDA,
  IMMER,
  INTRO,
  LETTER,
  MEMORIES,
  MUSTARD,
  NEVER_LEFT,
  ON_STEP,
  OWED,
  PEOPLE_TIME,
  PICNIC,
  REPLIES,
  ROPE,
  SECOND,
  SKIFF,
  STORES,
  TEA,
  TEMMET,
  TRUTH,
  PEOPLE_WORDS as W,
  WHY,
} from "../content/ur-people";
import { SHOPPING } from "../content/ur-story";
import { weightOf } from "./cargo";
import { claimCards } from "./claiming";
import { isWithin, watersOf } from "./depths";
import { mostHands } from "./fittings";
import { offerFor } from "./fleet";
import { spareHands } from "./people";
import { inPort } from "./port";
import { passQueues } from "./queue";
import { savePart } from "./refits";
import { landOf } from "./regions";
import { type Game, type GameEvent, isNight, type Refusal, refuse, ticksIn } from "./state";
import { ending, hasTemple } from "./temples";
import { atCoast, type Island } from "./world";

type Option = "rope" | "stores" | "skiff" | "truth";
export type Scene =
  | Option
  | "intro"
  | "why"
  | "letter"
  | "reply"
  | "guest"
  | "comb"
  | "force"
  | "bought"
  | "second"
  | "picnic";
export type ConversationCommand = {
  type: "conversation";
  scene: Scene | "next" | "read" | "close";
  choice?: number;
  island?: number;
};
interface Cursor {
  scene: Scene;
  turn: number;
  choice: number | null;
}
export interface Memory {
  quick: boolean;
  evening: boolean;
  askedAtDusk: boolean;
  left: boolean;
  introduced: boolean;
  reason: number | null;
  letter: number | null;
  sent: number | null;
  replied: boolean;
  guest: number | null;
  berthPending: boolean;
  truth: boolean;
  comb: boolean;
  picnic: boolean;
  bought: number[];
  heard: number[];
  won: number[];
  second: number[];
  answers: Record<number, number>;
  active: Cursor | null;
  read: { island: number; turn: number } | null;
}
export function freshMemory(): Memory {
  return {
    quick: false,
    evening: false,
    askedAtDusk: false,
    left: false,
    introduced: false,
    reason: null,
    letter: null,
    sent: null,
    replied: false,
    guest: null,
    berthPending: false,
    truth: false,
    comb: false,
    picnic: false,
    bought: [],
    heard: [],
    won: [],
    second: [],
    answers: {},
    active: null,
    read: null,
  };
}

const local = (name: string) => UR_CONTACTS.find((c) => c.island === name);
const here = (g: Game) =>
  g.ship.anchored ? g.world.islands.find((i) => atCoast(i, g.ship)) : undefined;
const problem = (g: Game, id: number) => g.claims.problems.find((p) => p.island === id);
const forced = (g: Game, id: number) => g.claims.forced.includes(id);
const quarrel = (g: Game, id: number) => forced(g, id) && !g.memory.won.includes(id);
const away = (g: Game) => ending(g) === "kept" && g.memory.replied && g.memory.guest === null;

/** Remember the branch that actually finished the problem, even after a change of mind. */
export function rememberAnswer(g: Game, id: number, step: number, choice: number) {
  const name = landOf(g, id).name;
  const person = local(name);
  if (!person || !MEMORIES[person.name]) return;
  g.memory.answers[id] =
    name === "Zamug"
      ? step === 0
        ? 0
        : 1
      : name === "Shikkar"
        ? step - 1
        : name === "Erubat"
          ? step
          : choice;
}
export function shoppingAfterForce(g: Game, island: Island) {
  return (
    island.name === "Tell Ushmu" && quarrel(g, island.id) && g.memory.heard.includes(island.id)
  );
}

function outside(g: Game) {
  const region = g.world.regions.find((r) => r.name === UR_GAMESH);
  const shelf = region && watersOf(g.world).shelves[region.id];
  return !!shelf && !isWithin(shelf, g.ship.x, g.ship.y);
}
function eveningOut(g: Game) {
  return isNight(g) && (g.testing || !atCoast(landOf(g, g.home), g.ship));
}
/** A meeting can be in the way when dusk or the edge of the shelf is crossed. */
export function rememberPassage(g: Game) {
  const m = g.memory;
  if (!m.introduced && !m.evening && eveningOut(g)) m.evening = true;
  if (!g.claims.conflicts.length || m.letter !== null || !ending(g)) return;
  if (isNight(g)) m.askedAtDusk = true;
  if (!m.left && outside(g)) m.left = true;
}

export const isAboard = (scene: Scene) => ["intro", "why", "letter", "reply"].includes(scene);
export function atSea(g: Game): Scene | null {
  const m = g.memory;
  if (m.replied) return null;
  const end = ending(g);
  const left = end && (m.left || outside(g));
  if (!m.introduced)
    return m.evening || eveningOut(g) || (left && (m.quick || isNight(g) || m.askedAtDusk))
      ? "intro"
      : null;
  if (!end) return null;
  if (m.reason === null) return m.askedAtDusk || isNight(g) || (m.quick && left) ? "why" : null;
  if (m.letter === null) return left ? "letter" : null;
  const home = landOf(g, g.home);
  const shelf = watersOf(g.world).shelves[home.region];
  return m.quick ||
    g.tick - (m.sent ?? g.tick) >= ticksIn(PEOPLE_TIME.replyDays) ||
    (shelf && isWithin(shelf, g.ship.x, g.ship.y))
    ? "reply"
    : null;
}

export function atLanding(g: Game): Scene | null {
  const island = here(g);
  if (!island) return null;
  const { id, name } = island,
    m = g.memory;
  if (id === g.home && m.replied && m.guest === null) return "guest";
  if (!hasTemple(g.world, id)) return m.comb && inPort(g) ? "comb" : null;
  if (name === "Qarit" && away(g)) return null;
  if (!m.heard.includes(id)) {
    const person = local(name);
    if (person && forced(g, id) && FORCE[person.name]?.[0]) return "force";
    if (person && m.bought.includes(id) && BOUGHT[person.name]) return "bought";
  }
  if (m.guest === null || quarrel(g, id)) return null;
  if (!m.second.includes(id) && !(name === "Qarit" && ending(g) === "kept")) return "second";
  if (name === "Tell Ushmu" && ending(g) === "kept" && m.letter === 2 && !m.picnic) return "picnic";
  return null;
}

/** Only a laid-up hull can be left behind. Like a sale, this mustn't take hands or cargo. */
export function mooredSkiff(g: Game) {
  const island = here(g);
  if (
    island?.name !== "Qarit" ||
    !quarrel(g, island.id) ||
    !g.memory.heard.includes(island.id) ||
    away(g)
  )
    return null;
  const moored = g.laidUp.filter(
    (l) =>
      l.island === island.id &&
      l.how === "kept" &&
      l.ship.kind === "skiff" &&
      offerFor(l) >= PEOPLE_TIME.skiffWorth,
  );
  const empty = moored.find((l) => !l.ship.hands && !weightOf(l.ship.hold));
  const selected = empty ?? moored[0];
  return selected
    ? { called: selected.called, which: g.laidUp.indexOf(selected), can: !!empty }
    : null;
}

export function optionsHere(g: Game): Option[] {
  const island = here(g);
  if (!island || !hasTemple(g.world, island.id)) return [];
  const { id, name } = island,
    m = g.memory;
  const options: Option[] = [];
  if (name === "Qarit" && away(g)) return [];
  if (name === "Qarit" && ending(g) === "kept" && m.guest === 1 && !m.truth) options.push("truth");
  if (m.heard.includes(id) && quarrel(g, id)) {
    if (name === "Tell Ushmu" && (g.testing || SHOPPING.every((t) => g.claims.things.includes(t))))
      options.push("rope");
    if (name === "Abna") options.push("stores");
    if (name === "Qarit" && mooredSkiff(g)?.can) options.push("skiff");
  }
  return options;
}
export function rememberedGreeting(g: Game, id: number) {
  const m = g.memory;
  const person = local(landOf(g, id).name);
  if (!person) return;
  if (person.island === "Qarit" && ending(g) === "kept" && m.guest !== null)
    return TEA[m.truth ? 0 : m.guest];
  if (m.won.includes(id)) return person.greeting;
  if (forced(g, id) && m.heard.includes(id)) return GRUDGE[person.name] ?? FORCE[person.name]?.[0];
  if (m.second.includes(id)) return person.greeting;
}
export const heronHere = (g: Game, id: number) => landOf(g, id).name === "Qarit" && away(g);

type Line = { speaker: string; text: string; scene?: string };
type Answer = { label: string; reply: string[] };
type Speech = { lines: string[]; answers?: Answer[]; scene?: string };
function dialogue(g: Game, { scene, choice }: Cursor) {
  const m = g.memory,
    end = ending(g);
  const island = here(g);
  const person = island && local(island.name);
  const lines: Line[] = [];
  let answers: Answer[] = [];
  let question = -1;
  function add(speaker: string, s: Speech) {
    // Once answered, count the original lines before the reply so older saves still line up.
    const turns = choice === null || question >= 0 ? speechTurns(s.lines) : s.lines;
    for (const [i, text] of turns.entries())
      lines.push({ speaker, text, ...(!i && s.scene ? { scene: s.scene } : {}) });
    if (s.answers) {
      question = lines.length - 1;
      answers = s.answers;
      for (const text of choice === null ? [] : speechTurns(answers[choice]?.reply ?? []))
        lines.push({ speaker, text });
    }
  }
  function recall(id: number) {
    const contact = local(landOf(g, id).name);
    const answer = m.answers[id];
    if (!contact || answer === undefined || forced(g, id)) return;
    const line = MEMORIES[contact.name]?.[answer];
    if (line) add(contact.name, { lines: [line] });
  }
  switch (scene) {
    case "intro":
      add(W.cook, INTRO);
      break;
    case "why":
      if (end) add(W.cook, WHY[end]);
      break;
    case "letter":
      if (end)
        add(W.clara, {
          scene: LETTER.scene,
          lines: LETTER.lines.map((l) =>
            l.replace("[character name]", () => g.player ?? W.captain),
          ),
          answers: LETTER[end].map((label) => ({ label, reply: [] })),
        });
      break;
    case "reply":
      if (end && m.letter !== null) add(W.clara, { lines: REPLIES[end][m.letter] ?? [] });
      break;
    case "guest": {
      if (!end) break;
      const qarit = g.world.islands.find((i) => i.name === "Qarit");
      if (end === "burned") add(W.ilku, GUEST.burned);
      else if (qarit) {
        const name = UR_CONTACTS[2].name;
        const s = GUEST.kept;
        add(name, { ...s, lines: forced(g, qarit.id) ? [OWED, ...s.lines] : s.lines });
        if (choice !== null) {
          add(W.step, { lines: [ON_STEP[choice] as string] });
          recall(qarit.id);
        }
      }
      break;
    }
    case "comb":
      add(W.woman, COMB);
      break;
    default: {
      if (!person || !island) break;
      const name = person.name;
      switch (scene) {
        case "force":
          add(name, { lines: FORCE[name] ?? [] });
          break;
        case "bought": {
          const line = BOUGHT[name];
          if (line) add(name, { lines: [line] });
          break;
        }
        case "rope":
          add(name, ROPE);
          break;
        case "stores":
          add(name, STORES);
          if (choice === 0) add(W.rowing, { lines: [MUSTARD] });
          break;
        case "skiff":
          add(name, { lines: SKIFF });
          break;
        case "truth":
          add(name, { lines: TRUTH });
          break;
        case "picnic":
          add(name, { lines: PICNIC });
          break;
        case "second": {
          if (!end) break;
          add(name, { lines: [person[end]] });
          const settled = problem(g, island.id)?.step === null;
          if (name === "Hadda") add(name, HADDA[end]);
          else if (name === "Temmet") add(name, TEMMET);
          else if (name === "Sister Belet") {
            const s = BELET[end];
            if (settled) add(name, s);
            else if (end === "burned")
              add(name, { ...s, lines: [NEVER_LEFT.burned, ...s.lines.slice(1)] });
            else
              add(name, {
                lines: [...s.lines.slice(0, 2), ...NEVER_LEFT.kept],
                answers: s.answers.map((a, i) => (i === 1 ? NEVER_LEFT.answer : a)),
              });
          } else {
            const text = SECOND[name]?.[end] as string;
            add(name, {
              lines: [name === "Dakku" && settled && end === "kept" ? W.sat : text],
            });
            if (name === "Ilshu" && m.reason !== null) {
              const answer = WHY[end].answers[m.reason];
              if (answer) add(name, { lines: [W.reason(answer.label)] });
            }
          }
          recall(island.id);
          break;
        }
      }
    }
  }
  return { lines, answers, question };
}

function bar(g: Game, scene: Scene, choice: number): Refusal | null {
  if (choice !== 0) return null;
  if (scene === "rope" && spareHands(g) < 1) return "no-hands";
  if (scene === "stores" && !g.ship.hold.provisions) return "short";
  if (scene === "second" && here(g)?.name === "Qarit" && g.ship.hands >= mostHands(g.ship))
    return "crew-full";
  return null;
}
export function conversation(g: Game) {
  const c = g.memory.active;
  if (!c) return null;
  const { lines, answers, question } = dialogue(g, c);
  const line = lines[c.turn];
  if (!line) return null;
  const choices = c.turn === question && c.choice === null ? answers : [];
  return { ...line, answers: choices.map(({ label }, i) => ({ label, bar: bar(g, c.scene, i) })) };
}

function finish(g: Game, { scene, choice }: Cursor): GameEvent[] {
  const m = g.memory,
    events: GameEvent[] = [];
  const island = here(g);
  m.active = null;
  switch (scene) {
    case "intro":
      m.introduced = true;
      break;
    case "why":
      m.reason = choice;
      break;
    case "letter":
      m.letter = choice;
      m.sent = g.tick;
      break;
    case "reply":
      m.replied = true;
      break;
    case "guest":
      m.guest = choice;
      if (ending(g) === "kept" && choice === 1) events.push({ type: "claim-log", text: DUCK });
      break;
    case "comb":
      m.comb = false;
      break;
    case "picnic":
      m.picnic = true;
      break;
    case "truth":
      m.truth = true;
      break;
    default: {
      if (!island) throw Error("missing island");
      const { id, name } = island;
      switch (scene) {
        case "force":
        case "bought": {
          m.heard.push(id);
          const p = problem(g, id);
          if (p && shoppingAfterForce(g, island)) p.step = 1;
          break;
        }
        case "rope":
          if (choice === 0) {
            g.ship.hands--;
            g.claims.things = g.claims.things.filter((t) => !SHOPPING.includes(t));
            m.won.push(id);
          }
          break;
        case "stores":
          if (choice === 0) {
            g.ship.hold.provisions = 0;
            m.won.push(id);
          }
          break;
        case "skiff": {
          const skiff = mooredSkiff(g);
          if (!skiff?.can) throw Error("missing moored skiff");
          const [gift] = g.laidUp.splice(skiff.which, 1);
          if (!gift) throw Error("missing moored skiff");
          events.push(...savePart(g, gift.ship.drive));
          m.won.push(id);
          break;
        }
        case "second": {
          m.second.push(id);
          if (name === "Tell Ushmu" && ending(g) === "kept" && choice === 0) m.comb = true;
          if (name === "Qarit") m.berthPending = false;
          if (name === "Qarit" && choice === 0) {
            g.ship.hands++;
            g.ship.logbook?.crew.unshift({ name: W.immer, origin: id, xp: 0 });
            events.push({ type: "claim-log", text: IMMER });
          }
          if (
            (name === "Tell Ushmu" && ending(g) === "burned" && choice === 0) ||
            (name === "Qarit" && choice === 1)
          ) {
            const dusk = g.tick - (g.tick % ticksIn(1)) + ticksIn(DAYLIGHT);
            while (g.tick < dusk) {
              g.tick++;
              events.push(...passQueues(g));
            }
          }
          break;
        }
      }
    }
  }
  return events;
}

/** A cursor is valid only where the conversation could actually have opened.
 * A recorded answer belongs after its question and before the last acknowledgement. */
export function validCursor(g: Game) {
  const c = g.memory.active;
  if (!c) return false;
  if (
    !c.scene ||
    !(c.scene === atSea(g) || c.scene === atLanding(g) || optionsHere(g).some((o) => o === c.scene))
  )
    return false;
  const { lines, answers, question } = dialogue(g, c);
  if (!lines[c.turn]) return false;
  if (c.choice === null) return question < 0 || c.turn <= question;
  return c.turn > question && !!answers[c.choice] && !bar(g, c.scene, c.choice);
}

export function talk(g: Game, { scene, choice, island }: ConversationCommand): GameEvent[] {
  const m = g.memory,
    c = m.active;
  if (scene === "close" && c && conversation(g)?.answers.some((a) => a.bar === "crew-full")) {
    m.berthPending = true;
    m.active = null;
    return [];
  }
  if (m.read && scene !== "read" && scene !== "close") return refuse("engaged");
  if (c && scene !== "next") return refuse("engaged");
  if (scene === "read") {
    const id = island ?? m.read?.island;
    const card = claimCards(g).find((c) => id === undefined || c.island === id);
    const turns = card?.card.turns;
    if (!card || !turns || (m.read && card.island !== m.read.island)) return refuse("not-now");
    const turn = choice ?? 0;
    if (
      !Number.isInteger(turn) ||
      turn < 0 ||
      turn >= turns.length ||
      (turn !== (m.read?.turn ?? -1) + 1 && !(turn === 1 && !m.read))
    )
      return refuse("not-now");
    m.read = { island: card.island, turn };
    return [];
  }
  if (scene === "close") {
    m.read = null;
    return [];
  }
  if (scene !== "next") {
    if (
      c ||
      !(scene === atSea(g) || scene === atLanding(g) || optionsHere(g).some((o) => o === scene))
    )
      return refuse("not-now");
    const cursor = { scene, turn: 0, choice: null };
    const { lines, question } = dialogue(g, cursor);
    if (scene === "second" && m.berthPending && here(g)?.name === "Qarit") cursor.turn = question;
    if (!lines[cursor.turn]?.text) return refuse("not-now");
    m.active = cursor;
    return [];
  }
  if (!c) return refuse("not-now");
  const page = conversation(g);
  if (!page) return refuse("not-now");
  if (page.answers.length) {
    if (choice === undefined || !Number.isInteger(choice)) return refuse("not-now");
    const answer = page.answers[choice];
    if (!answer || answer.bar) return refuse(answer?.bar ?? "not-now");
    c.choice = choice;
    c.turn = dialogue(g, c).question;
  } else if (choice !== undefined) return refuse("not-now");
  c.turn++;
  return conversation(g) ? [] : finish(g, c);
}
