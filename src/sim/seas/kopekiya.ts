import type { Answer, Conflict, Step } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { type PowerId, VIEW } from "../../content/powers";
import {
  blank,
  coal,
  coalPrice,
  filed,
  fileStep,
  files,
  forge,
  hosts,
  notices,
  RESUME,
  RULES,
  resumeSteps,
  SEA,
  show,
} from "../../content/seas/kopekiya";
import { mostHands } from "../fittings";
import type { SeaTools } from "../sea-tools";
import type { ClaimResponse, Game, GameEvent, Refusal } from "../state";
import { available } from "./things";

function facts(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error("Missing sea memory");
  return m.facts;
}
export function opinion(g: Game, id: PowerId) {
  const f = g.seas[SEA]?.facts;
  return id === "unmoored" ? 0 : f?.organized ? RULES.trust : f?.forged ? -RULES.trust : 0;
}
const log = (text: string): GameEvent[] => [{ type: "claim-log", text }];
export function mark(g: Game, key: string, text?: string) {
  facts(g)[key] = true;
  return text ? log(text) : [];
}
export function anchorHere(g: Game, id: number): GameEvent[] {
  if (g.world.regions[g.region]?.name !== SEA || facts(g)[`visit${id}`]) return [];
  const island = g.world.islands.find((i) => i.id === id && i.region === g.region);
  if (!island) return [];
  return mark(g, `visit${id}`, island.name === "Pechat" ? notices.stamp : undefined);
}
export function catchFolder(g: Game) {
  const m = g.seas[SEA];
  if (!m?.arrived || m.facts.folder || m.facts.shoes) return [];
  const count = Number(m.facts.catches ?? 0) + 1;
  m.facts.catches = count;
  return count === RULES.catches ? mark(g, "folder", notices.found) : [];
}
export function greet(g: Game, { island, line: remembered }: Contact) {
  if (remembered) return {};
  const line = g.seas[SEA]?.facts.shoes && hosts.find((h) => h.island === island)?.after;
  return line ? { line } : {};
}
export function checkBerth(g: Game): Refusal | null {
  return g.ship.hands >= mostHands(g.ship) ? "crew-full" : null;
}
export function business(g: Game, island: string, main?: Step): Step | undefined {
  const extra = errands(g, island);
  return main && extra ? { ...main, choices: [...main.choices, ...extra.choices] } : extra;
}
function errands(g: Game, island: string): Step | undefined {
  const f = g.seas[SEA]?.facts;
  if (island === "Kotel") return { text: coalPrice, choices: [coal] };
  if (island === "Nul" && !f?.resume) {
    const answer = resumeSteps[f?.told ? 2 : f?.offered ? 1 : 0] as Answer;
    return { text: RESUME, choices: [answer] };
  }
  if (island === "Pechat") {
    const choices: Answer[] = [];
    if (f?.resume && !f.approved) choices.push(show);
    if (available(g, "blank")) choices.push(blank);
    if (choices.length)
      return { text: notices.approved, choices: choices as [Answer, ...Answer[]] };
  }
}
export function beginFiles(g: Game, island: string) {
  mark(g, island);
  return log(notices.file(files.filter((name) => !facts(g)[name])));
}
export function conflictHere(
  g: Game,
  initial: Conflict,
  _perks: readonly string[],
  shore?: string,
): Step | undefined {
  const f = g.seas[SEA]?.facts;
  if (f?.forging) return forge[f.copied ? 2 : f.written ? 1 : 0];
  if (!f?.organizing) return initial;
  const left = files.filter((name) => !f[name]);
  if (!left.length) return filed;
  return shore && left.includes(shore) ? fileStep(shore, left) : undefined;
}
export function finishHere(g: Game, { island, step }: ClaimResponse, { syncRoster }: SeaTools) {
  const f = facts(g);
  const name = g.world.islands.find((i) => i.id === island)?.name;
  if (step === "conflict") {
    if (f.forging) f.forged = true;
    else f.organized = true;
    for (const power of g.powers)
      power.view = Math.min(VIEW.most, Math.max(-VIEW.most, power.view + opinion(g, power.id)));
  }
  if (name === "Nakhod") {
    delete f.folder;
    f.shoes = true;
  }
  if (name === "Kopirka") {
    syncRoster(g);
    const crew = g.ship.logbook?.crew;
    if (!crew) throw Error("missing muster");
    crew.splice(g.ship.hands - g.people.length, 0, { name: notices.osip, origin: island, xp: 0 });
    g.ship.hands++;
  }
  if (name === "Kotel" && g.claims.problems.some((p) => p.island === island && p.step === null))
    f.pilot = true;
  return [];
}

export function valid(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const f = m.facts;
  const allowed = [
    "folder",
    "shoes",
    "pilot",
    "offered",
    "told",
    "resume",
    "approved",
    "blank",
    "organizing",
    "forging",
    "written",
    "copied",
    "organized",
    "forged",
    ...files,
    ...g.world.islands
      .filter((i) => g.world.regions[i.region]?.name === SEA)
      .map((i) => `visit${i.id}`),
  ];
  const end = g.claims.conflicts.find((c) =>
    g.world.islands.some((i) => i.id === c.island && i.name === "Blankograd"),
  )?.result;
  return (
    Object.entries(f).every(([key, v]) =>
      key === "catches"
        ? m.arrived && typeof v === "number" && Number.isInteger(v) && v > 0 && v <= RULES.catches
        : allowed.includes(key) && v === true,
    ) &&
    (!f.folder || (f.catches === RULES.catches && !f.shoes)) &&
    (!f.approved || !!f.resume) &&
    (!f.resume || !!f.told) &&
    (!f.told || !!f.offered) &&
    !(f.organizing && f.forging) &&
    (!f.written || !!f.forging) &&
    (!f.copied || !!f.written) &&
    !!f.organized === (end === "organized") &&
    !!f.forged === (end === "forged") &&
    (!f.organized || files.every((name) => f[name])) &&
    (!f.forged || !!f.copied)
  );
}
