import type { Answer, Problem, SeaClaims, Step } from "../../content/claiming";
import { rules, SEA, W } from "../../content/seas/fixing-to-words";
import type { SeaMemory } from "../sea-memory";
import type { SeaTools } from "../sea-tools";
import { type Game, type GameEvent, ticksIn } from "../state";
import type { Island } from "../world";
import { log, memory } from "./fixing-to";
import { carrying } from "./things";

export function unfinished(g: Game, id: number) {
  const due = g.seas?.[SEA]?.facts?.[`due${id}`];
  if (typeof due !== "number") return;
  return { waiting: g.tick < due, coin: rules.extra, text: W.returned };
}

function declare(land: Island, tools: SeaTools): Answer {
  const { id, region } = land;
  return {
    says: W.declare,
    after: W.believed,
    bar: (g) => tools.barToTaking(g, id),
    act: (g) => {
      const f = memory(g).facts;
      f[`used${region}`] = id;
      f[`due${id}`] = g.tick + ticksIn(rules.returnDays);
      return tools.takeIsland(g, id, "agreement");
    },
  };
}

type Option = Pick<Answer, "use"> & { label: string; apply: () => GameEvent[] };
function alternatives(
  options: Option[],
  before: string | undefined,
  f: SeaMemory["facts"],
  land: Island,
): Answer[] {
  if (!before) return [];
  return options.flatMap((option) => {
    if (option.label === before) return [];
    const text = W.remember(before, option.label);
    return [
      {
        says: W.change(before, option.label),
        ...(option.use && { use: option.use }),
        after: text,
        act: () => {
          f[`used${land.region}`] = land.id;
          f[`then${land.region}`] = before;
          f[`now${land.region}`] = option.label;
          return [...option.apply(), log(text)];
        },
      },
    ];
  });
}
function correspondence(g: Game, land: Island, sea: SeaClaims, m: SeaMemory, tools: SeaTools) {
  const people = sea.people?.[String(tools.resultOf(g, sea))];
  if (!people || land.name !== (sea.whyAt ?? sea.conflict?.island)) return [];
  return (["reason", "letter"] as const).flatMap((key) => {
    const old = m[key];
    if (old === null) return [];
    const speech = key === "reason" ? people.why : people.letter;
    const options = (speech.answers ?? []).map(({ label, reply }, n) => ({
      label,
      apply: () => {
        m[key] = n;
        if (key === "letter") {
          m.sent = g.tick;
          m.replied = false;
        }
        return reply.map(log);
      },
    }));
    return alternatives(options, options[old]?.label, memory(g).facts, land);
  });
}
function corrections(
  g: Game,
  land: Island,
  sea: SeaClaims,
  m: SeaMemory,
  problem: Problem,
  tools: SeaTools,
) {
  const old = m.answers[land.id];
  if (old === undefined) return [];
  const options: Option[] = [];
  let selected: string | undefined;
  const f = memory(g).facts;
  const said = f[`said${land.id}`];
  // A single choice can lead to a different last step for each answer.
  for (const [step, s] of problem.steps.entries()) {
    if ("aboard" in s) continue;
    const card = s.instead?.(g, land.id, tools) ?? s;
    for (const [choice, a] of card.choices.entries()) {
      if (a.next !== undefined || a.act || a.load || a.defer) continue;
      const value = m === g.memory ? options.length : (a.remember ?? choice);
      const branch = problem.steps[0].choices.find((c) => c.next === step);
      const label = !a.use && a.remember !== undefined && branch ? branch.says : a.says;
      // A shortcut can share the ordinary answer's number on several steps.
      if (value === old && (!a.use || a.remember === undefined))
        selected = s.instead && typeof said === "string" ? said : label;
      if (a.use && options.some((o) => o.label === label)) continue;
      options.push({
        label,
        ...(a.use && { use: a.use }),
        apply: () => {
          m.answers[land.id] = value;
          const events = sea.onAnswer?.(g, { island: land.id, step, choice }, tools) ?? [];
          if (a.after) events.push(log(a.after));
          if (a.log) events.push(log(a.log));
          return events;
        },
      });
    }
  }
  const gift = options.find((o) => o.use && o.label === said);
  // A correction can be the first (or only) choice on its own card.
  const offered = options.filter((o) => !o.use || carrying(g, o.use));
  return alternatives(offered, gift?.label ?? selected, f, land);
}
export function activities(g: Game, tools: SeaTools, land: Island | undefined) {
  const f = g.seas[SEA]?.facts;
  if (!f?.end || !land || f[`used${land.region}`] !== undefined) return [];
  if (!tools.countsAsSea(g.world.regions[land.region])) return [];
  const sea = tools.written(g.world, land.region);
  if (!sea) return [];
  const p = sea.problems.find((p) => p.island === land.name);
  const id = land.id;
  const choices: Answer[] = [];
  if (f.end === "doubt") {
    if (
      !p ||
      id === g.home ||
      g.holdings.some((h) => h.island === id) ||
      g.claims.problems.some((e) => e.island === id && (e.claimed || e.step === null))
    )
      return [];
    choices.push(declare(land, tools));
  } else {
    const m = tools.seaMemory(g, sea.sea);
    if (!m) return [];
    if (p && !tools.localMemory(g, id)?.replacement)
      choices.push(...corrections(g, land, sea, m, p, tools));
    choices.push(...correspondence(g, land, sea, m, tools));
  }
  const [first, ...others] = choices;
  if (!first) return [];
  const card: Step = {
    text: f.end === "doubt" ? W.doubt : W.correct,
    choices: [first, ...others],
    deferAfterClaim: true,
  };
  return [{ island: id, card }];
}
