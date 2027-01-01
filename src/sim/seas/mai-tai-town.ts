import type { Answer, Speech, Step } from "../../content/claiming";
import {
  emptyBar,
  guests,
  ingredients,
  lines,
  outcomes,
  RESORT as R,
  TOWN,
  W,
} from "../../content/seas/mai-tai-words";
import { HULL } from "../../content/tuning";
import { PEOPLE_WORDS } from "../../content/ur-people";
import { next, seedRng } from "../rng";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import { available, receive } from "./things";

const memory = (g: Game) => {
  const m = g.seas[TOWN];
  if (!m) throw Error("missing resort");
  return m;
};
const log = (text: string): GameEvent[] => [{ type: "claim-log", text }];
const all = Object.values(ingredients);
const complete = (g: Game) => all.every((t) => g.claims.things.includes(t));
const held = (g: Game, name: string) =>
  g.claims.problems.some(
    (p) => p.claimed && g.world.islands.find((i) => i.id === p.island)?.name === name,
  );
function give(g: Game, item: string) {
  if (!g.claims.things.includes(item)) g.claims.things.push(item);
  return [];
}
function consume(g: Game) {
  g.claims.things = g.claims.things.filter((item) => !all.includes(item));
}
export function collect(g: Game, id: number) {
  const name = g.world.islands.find((i) => i.id === id)?.name;
  const item = name && ingredients[name];
  if (!item || memory(g).settled !== null) return;
  const used = name === "Lounger" ? W.fruit : name === "Little Umbrella" ? W.stool : undefined;
  if (used) g.claims.things = g.claims.things.filter((t) => t !== used);
  give(g, item);
}

export function tasters(g: Game): Step {
  const crew = g.ship.logbook?.crew ?? [];
  const option = (name: string) => ({ says: W.taste(name), give: ["rum"], remember: 0 });
  return { text: W.rum, choices: [option(PEOPLE_WORDS.cook), ...crew.map((h) => option(h.name))] };
}
export function ready(g: Game) {
  return g.seas[TOWN]?.facts.mixed === true;
}

export function business(g: Game, name: string, main?: Step): Step | undefined {
  const m = g.seas[TOWN],
    f = m?.facts;
  const extra: Answer[] = [];
  let text = "";
  switch (name) {
    case "Last Call": {
      if (f?.mixed && !f.ending && main) return m?.pressed ? { ...main, text: lines.shaker } : main;
      text = W.bar;
      if (!f?.ending && !held(g, "Little Umbrella") && !g.claims.things.includes(W.stool))
        extra.push({ says: W.stoolAsk, after: W.stoolGiven, act: (g) => give(g, W.stool) });
      if (
        complete(g) &&
        (f?.ending === "poured" ||
          g.claims.conflicts.some(
            (c) =>
              c.result === null && g.world.islands.find((i) => i.id === c.island)?.name === name,
          ))
      ) {
        extra.push({
          says: f?.ending ? W.remix : W.mix,
          ...(f?.ending && { after: W.next }),
          act: (g) => {
            const facts = memory(g).facts;
            if (!facts.ending) {
              facts.mixed = true;
              return [];
            }
            consume(g);
            facts.secondDrink = true;
            return log(W.next);
          },
        });
      }
      break;
    }
    case "Lost Flip-Flop": {
      if (f?.forest !== undefined) break;
      text = W.trees;
      // Looking at the card must not roll it again, even after a reload.
      const real = next(seedRng(`forest:${g.seed}`)) >= R.joke;
      extra.push({
        says: W.forest,
        after: [lines.dozen, real ? lines.real : lines.joke].join("\n"),
        act: (g) => {
          const facts = memory(g).facts;
          facts.forest = real;
          if (!real) return [];
          facts.calendarDays = R.years * R.daysPerYear;
          return log(W.beard);
        },
      });
      break;
    }
    case "Sour Point":
      if (!held(g, "Lounger") && !g.claims.things.includes(W.fruit)) {
        text = W.grove;
        extra.push({ says: W.fruitAsk, after: W.fruitGiven, act: (g) => give(g, W.fruit) });
      }
      break;
    case "Proof":
      if (!f?.free) {
        text = W.vat;
        extra.push({
          says: W.free,
          after: lines.free,
          picture: outcomes.free,
          act: (g) => {
            memory(g).facts.free = true;
            return [];
          },
        });
        if (!f?.leftVat)
          extra.push({
            says: W.leave,
            after: W.heard,
            unseen: true,
            act: (g) => {
              memory(g).facts.leftVat = true;
              return [];
            },
          });
      }
      if (held(g, name) && available(g, "bottle"))
        extra.push({
          says: W.thanks,
          after: lines.bottle,
          act: (g) => receive(g, "bottle"),
        });
      break;
    case "Lounger":
      if (f?.missing) {
        text = W.lounge;
        extra.push({
          says: W.pool,
          after: W.back,
          unseen: true,
          act: (g) => {
            delete memory(g).facts.missing;
            return [];
          },
        });
      }
      break;
  }
  const item = ingredients[name];
  if (
    item &&
    m?.left &&
    f?.ending === "poured" &&
    !f.done &&
    !f.secondDrink &&
    !g.claims.things.includes(item)
  )
    extra.push({ says: W.again(item), act: (g) => give(g, item) });
  if (main) return { ...main, ...(text && { more: text }), choices: [...main.choices, ...extra] };
  const [first, ...rest] = extra;
  if (first) return { text, choices: [first, ...rest] };
}

export function finish(g: Game, { island, step, choice }: ClaimResponse): GameEvent[] {
  const m = memory(g);
  if (step === "conflict") {
    m.facts.ending = choice === 0 ? "served" : "poured";
    consume(g);
  } else if (g.world.islands.find((i) => i.id === island)?.name === "Proof") {
    m.facts.taster = g.ship.logbook?.crew[choice - 1]?.name ?? PEOPLE_WORDS.cook;
  }
  return [];
}

export function passTown(g: Game): GameEvent[] {
  const m = memory(g),
    f = m.facts;
  const day = ticksIn(1);
  const hour = g.tick % day;
  if (f.ending && hour === 0 && g.tick !== m.settled)
    g.coin += f.ending === "served" ? R.quiet : R.party;
  if (g.world.regions[g.region]?.name !== TOWN) return [];
  const events: GameEvent[] = [];
  if (!f.invited && !f.mixed && complete(g)) {
    f.invited = true;
    events.push(...log(W.return));
  }
  if (hour === ticksIn(R.warning)) events.push(...log(W.warning));
  if (hour % ticksIn(1 / 24) !== 0) return events;
  if (g.ship.anchored) {
    if (!f.ending && !f.missing && g.ship.hands > 1 && next(g.rng) < R.wanderChance) {
      f.missing = true;
      events.push(...log(W.missing));
    }
  } else if (f.ending !== "served" && next(g.rng) < R.ramChance) {
    g.ship.hull -= Math.min(R.damage, Math.max(0, g.ship.hull - HULL.holed));
    f.dancing = g.tick + ticksIn(R.danceDays);
    events.push(...log(lines.ram), ...log(W.conga));
  }
  return events;
}

export function slowDeparture(g: Game) {
  const f = g.seas[TOWN]?.facts;
  if (f?.ending === "poured") f.slow = g.tick + ticksIn(R.slowDays);
}
export function pace(g: Game) {
  const f = g.seas[TOWN]?.facts;
  if (!f) return 1;
  if (Number(f.dancing) > g.tick) return 0;
  return (f.missing ? R.shortSpeed : 1) * (Number(f.slow) > g.tick ? R.slowSpeed : 1);
}
export function crewState(g: Game) {
  const f = g.seas[TOWN]?.facts;
  return [f?.forest && W.beard, f?.missing && W.missing, f?.ending === "poured" && W.happy]
    .filter(Boolean)
    .join(" · ");
}
export function friendly(g: Game, region: number) {
  const sea = g.world.regions[region];
  return g.seas[TOWN]?.facts.ending === "served" && sea?.ring === "rim" && sea.name !== TOWN;
}
export function local(g: Game, island: string) {
  const m = g.seas[TOWN],
    f = m?.facts;
  if (island === "Last Call") {
    if (m?.left && f?.ending === "poured") return { name: W.note, line: lines.note, ...emptyBar };
    if (!f?.ending) return { line: m?.pressed ? lines.shaker : `${guests[0].greeting} ${W.ask}` };
  }
  if (island === "Proof" && f?.free) return { line: lines.free };
}
export function encounter(g: Game): (Speech & { kind: "encounter" }) | undefined {
  const m = g.seas[TOWN],
    f = m?.facts;
  const sea = g.world.regions[g.region];
  if (
    !m?.left ||
    f?.ending !== "poured" ||
    f.done ||
    f.fight ||
    Number(f.retry) > g.tick ||
    sea?.ring !== "rim" ||
    sea.difficulty < R.warlords
  )
    return;
  const fight = { label: W.fight, reply: [], picture: outcomes.fight };
  const give = { label: W.give, reply: [lines.even], picture: outcomes.even };
  return {
    kind: "encounter",
    speaker: W.admiral,
    lines: [f.retry ? W.hail : lines.admiral],
    answers: f.secondDrink ? [fight, give] : [fight],
  };
}
export function finishEncounter(
  g: Game,
  kind: string,
  _island: number | undefined,
  choice: number | null,
): undefined {
  if (kind !== "encounter") return;
  const f = memory(g).facts;
  if (choice === 1) {
    delete f.secondDrink;
    f.done = true;
  } else f.fight = true;
}
export function validTown(g: Game) {
  const m = memory(g),
    f = m.facts;
  const end =
    g.claims.conflicts.find(
      (c) => g.world.islands.find((i) => i.id === c.island)?.name === "Last Call",
    )?.result ?? undefined;
  if (f.ending !== end || ((end || m.pressed) && !f.mixed) || (f.mixed && !end && !complete(g)))
    return false;
  if (f.calendarDays !== (f.forest ? R.years * R.daysPerYear : undefined)) return false;
  if (
    !end &&
    Object.entries(ingredients).some(
      ([name, item]) => held(g, name) !== g.claims.things.includes(item),
    )
  )
    return false;
  if (
    ["done", "fight", "retry", "secondDrink", "foe"].some((key) => key in f) &&
    (!m.left || end !== "poured")
  )
    return false;
  if (f.done && f.fight) return false;
  if (f.foe !== undefined && (f.foe === 0 || Number(f.foe) >= g.nextBoat || !f.retry)) return false;
  if ((end === "served" || f.secondDrink) && all.some((item) => g.claims.things.includes(item)))
    return false;
  return Object.entries(f).every(([key, value]) => {
    switch (key) {
      case "ending":
      case "calendarDays":
        return true;
      case "forest":
        return typeof value === "boolean";
      case "taster":
        return typeof value === "string";
      case "retry":
      case "dancing":
      case "slow":
      case "foe":
        return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
      default:
        return (
          [
            "free",
            "leftVat",
            "bottle",
            "mixed",
            "invited",
            "secondDrink",
            "fight",
            "done",
            "missing",
          ].includes(key) && value === true
        );
    }
  });
}
