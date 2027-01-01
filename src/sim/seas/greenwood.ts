import type { Conflict, Step } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { spoken } from "../../content/dialogue";
import { agents, GREEN, INN, invitations, lines, SEA, WATER } from "../../content/seas/greenwood";
import { DAY_SECONDS, TICKS_PER_SECOND } from "../../content/tuning";
import type { ClaimResponse, Game, GameEvent } from "../state";
import { warlordWariness } from "./warlords";

export const outcome = (g: Game) =>
  g.claims.conflicts.find((c) => islandName(g, c.island) === INN)?.result;

const day = DAY_SECONDS * TICKS_PER_SECOND;
const islandName = (g: Game, id: number) => g.world.islands.find((i) => i.id === id)?.name;
const solved = (g: Game, name: string) =>
  g.claims.problems.some((p) => p.step === null && islandName(g, p.island) === name);
export const approach = (g: Game) => invitations.every((name) => solved(g, name));
export function available(g: Game, id: number, step: number) {
  const name = islandName(g, id);
  if (name === "Stumpage") return !outcome(g) && (step === 0 || approach(g));
  if (name === "Slice") return solved(g, "Lovelorn");
  if (name === "Cardigan" && step === 1) return g.seas[SEA]?.facts.sailed === day;
  return true;
}
export function inspect(g: Game, id: number) {
  const name = islandName(g, id);
  const clue = name && GREEN.clues[name];
  if (clue) return { kind: "inspect" as const, label: clue[0], lines: [clue[1]] };
}
export function landing(g: Game, id: number) {
  const facts = g.seas[SEA]?.facts;
  const name = islandName(g, id);
  if (name === "Stumpage" && !facts?.bev && !approach(g))
    return { speaker: "Bev", lines: [lines.Bev.greeting] };
}
export function heard(g: Game, kind: string, id: number | undefined): undefined {
  const m = g.seas[SEA];
  if (!m || id === undefined) return;
  const name = islandName(g, id);
  if (kind === "inspect" && name) m.facts[`clue:${name}`] = true;
  if (name === "Stumpage" && kind !== "first") m.facts.bev = true;
}
export function welcome(g: Game, c: Contact, perks: readonly string[]): Partial<Contact> {
  const { name, island, scene } = c;
  const m = g.seas[SEA],
    end = outcome(g);
  const warning = !m?.facts.bev;
  if (island === INN) {
    if (end === "mulch") return { name: GREEN.mulch, line: lines.Mulch.mulch, opening: GREEN.sign };
    if (end === "skelly")
      return { name: GREEN.skelly, line: lines.Skelly.skelly, opening: GREEN.sign };
    return {
      opening: [
        GREEN.sign,
        perks.includes("Firebrand") && GREEN.search,
        warning && spoken("Mulch", lines.Mulch.warning),
        warning && spoken("Skelly", lines.Skelly.warning),
      ]
        .filter(Boolean)
        .join("\n"),
      line: end === "beaten" ? agents.beaten : c.greeting,
    };
  }
  const person = lines[name as keyof typeof lines];
  return {
    opening: [scene, warning && "warning" in person && person.warning].filter(Boolean).join("\n"),
    ...(end === "skelly" &&
      name !== "Bev" && { name: name === "Slacks" ? GREEN.trousers : GREEN.bear }),
  };
}
export function decide(g: Game, conflict: Conflict, perks: readonly string[]): Step {
  const m = g.seas[SEA];
  const canWarn =
    m && !m.facts.warned && Object.keys(GREEN.clues).some((name) => m.facts[`clue:${name}`]);
  const charge = !perks.includes("Iconoclast") && warlordWariness(g, perks) > 0;
  const [first, ...others] = conflict.choices;
  const price = charge ? { costs: { coin: GREEN.fee } } : {};
  return {
    text: conflict.text,
    scene: [conflict.scene, charge && GREEN.charged].filter(Boolean).join("\n"),
    turns: conflict.turns ?? [conflict.text],
    choices: [
      { ...first, ...price },
      ...others.map((a) => ({ ...a, ...price })),
      ...(canWarn ? [GREEN.warning] : []),
    ],
  };
}
export function claimed(g: Game, island: number) {
  const m = g.seas[SEA];
  if (!m) return;
  if (islandName(g, island) === INN && outcome(g)) {
    m.facts.blessing = true;
    m.facts.together = true;
  }
}
export function answered(g: Game, { step, island }: ClaimResponse): GameEvent[] {
  const m = g.seas[SEA];
  if (!m) return [];
  const name = islandName(g, island);
  if (name === "Stumpage") m.facts.bev = true;
  if (name === "Slice" && solved(g, name)) m.facts.together = true;
  if (name === "Cardigan" && step === 0) m.facts.sailed = 0;
  if (step === "conflict" && !outcome(g)) m.facts.warned = true;
  return [];
}
export const wearing = (g: Game) =>
  typeof g.seas[SEA]?.facts.sailed === "number" && Number(g.seas[SEA]?.facts.sailed) < day;
export function passDay(g: Game): GameEvent[] {
  const m = g.seas[SEA];
  if (m && wearing(g) && !g.ship.anchored && g.ship.speed > 0)
    m.facts.sailed = Number(m.facts.sailed) + 1;
  return [];
}
export function validate(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const end = outcome(g);
  const { sailed, blessing, together, warned } = m.facts;
  return (
    !!end === !!blessing &&
    !!together === (!!end || solved(g, "Slice")) &&
    (!warned || Object.keys(GREEN.clues).some((name) => m.facts[`clue:${name}`] === true)) &&
    (sailed === undefined ||
      (typeof sailed === "number" && Number.isInteger(sailed) && sailed >= 0 && sailed <= day)) &&
    Object.entries(m.facts).every(([k, v]) => {
      if (k === "sailed") return true;
      if (k === "hit" || k === "near") return typeof v === "boolean";
      if (["bedX", "bedY", "logX", "logY"].includes(k))
        return typeof v === "number" && Number.isFinite(v);
      if (["logAt", "bedAt", "bailing"].includes(k))
        return (
          typeof v === "number" &&
          Number.isInteger(v) &&
          v >= 0 &&
          v <= g.tick + (k === "bailing" ? WATER.lost : 0)
        );
      return (
        v === true &&
        (["bev", "together", "warned", "blessing", "breached"].includes(k) ||
          (k.startsWith("visit:") &&
            g.world.islands.some(
              (i) => g.world.regions[i.region]?.name === SEA && k === `visit:${i.name}`,
            )) ||
          Object.keys(GREEN.clues).some((name) => k === `clue:${name}`) ||
          (end === "mulch" && /^rumour:\d+:[01]$/.test(k)))
      );
    })
  );
}

export function fog(g: Game) {
  return g.world.regions[g.region]?.name === SEA && g.tick % WATER.fogPeriod < WATER.clearAt
    ? WATER.fogSight
    : 1;
}
export function swamped(g: Game) {
  return Number(g.seas[SEA]?.facts.bailing) > g.tick;
}
