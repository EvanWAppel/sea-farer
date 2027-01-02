import { EDEN, lines, MONUMENT, neighbours, OLD_MAN, SEA } from "../../content/seas/reasonable";
import { DAY_SECONDS, TICKS_PER_SECOND } from "../../content/tuning";
import type { ClaimResponse, Game, GameEvent } from "../state";
import { graffiti } from "./free-frunkle";

const day = DAY_SECONDS * TICKS_PER_SECOND;
export function available(g: Game, island: number, step: number) {
  const name = g.world.islands.find((i) => i.id === island)?.name;
  if (name === "Widow's Kettle") {
    if (step === 1) return !g.ship.anchored;
    return step === 0 && !g.claims.problems.some((p) => p.island === island && p.claimed);
  }
  return true;
}
/** Her second step is offered only under way, and she never asks for the first once the island is held. */
export function quest(g: Game, name: string) {
  if (name !== "Widow's Kettle") return;
  const id = g.world.islands.find((i) => i.name === name)?.id;
  const entry = g.claims.problems.find((p) => p.island === id);
  if (entry?.step === 1) return "open" as const;
  if (entry?.step === 0 && entry.claimed) return "done" as const;
}
export function nearLisa(g: Game, id: number) {
  const land = g.world.islands.find((i) => i.id === id);
  return (
    !!land &&
    land.name === "Widow's Kettle" &&
    Math.hypot(g.ship.x - land.x, g.ship.y - land.y) < land.reach + EDEN.clear
  );
}
export function answerHere(g: Game, { island, step, choice }: ClaimResponse): GameEvent[] {
  const memory = g.seas[SEA];
  if (!memory) return [];
  const name = g.world.islands.find((i) => i.id === island)?.name;
  if (name === OLD_MAN && step === 1) {
    memory.facts.stopped = choice === 0;
    if (choice === 0)
      for (const site of g.world.sites)
        if (site.island === island && site.kind === "timber") site.stock = 0;
  }
  if (step === "conflict") {
    const result = g.claims.conflicts.find((c) => c.island === island)?.result;
    if (typeof result === "string") memory.facts.inscription = result;
  }
  return [];
}
export function passHere(g: Game): GameEvent[] {
  const memory = g.seas[SEA];
  if (!memory || g.tick % day) return [];
  for (const p of g.claims.problems)
    if (p.step === 2 && g.world.islands.find((i) => i.id === p.island)?.name === "Widow's Kettle") {
      p.step = 0;
      p.since = g.tick;
    }
  const name = memory.facts.inscription;
  if (
    typeof name !== "string" ||
    memory.settled === null ||
    g.tick <= memory.settled ||
    (Math.floor(g.tick / day) - Math.floor(memory.settled / day)) % EDEN.giftDays !== 0
  )
    return [];
  const island = g.world.islands.find((i) => i.name === name);
  if (
    island &&
    !g.world.ports.some((p) => p.island === island.id) &&
    !(island.id === g.home && g.harbour.market)
  ) {
    g.coin += EDEN.gift;
    return [{ type: "claim-log", text: EDEN.present(name, EDEN.gift) }];
  }
  return [];
}
export function validHere(g: Game) {
  const m = g.seas[SEA];
  if (!m) return true;
  const host = g.world.islands.find((i) => i.name === MONUMENT);
  const tree = g.world.islands.find((i) => i.name === OLD_MAN);
  const end = g.claims.conflicts.find((c) => c.island === host?.id)?.result ?? undefined;
  const choice = tree && m.answers[tree.id];
  return (
    m.facts.inscription === end &&
    m.pressed === (end === "mine") &&
    m.facts.stopped === (choice === undefined ? undefined : choice === 0)
  );
}
export const treeStopped = (g: Pick<Game, "seas">) => g.seas[SEA]?.facts.stopped === true;
export function sulking(g: Game, name: string) {
  const m = g.seas[SEA],
    winner = m?.facts.inscription;
  return (
    !!m &&
    m.settled !== null &&
    g.tick - m.settled < EDEN.sulkDays * day &&
    typeof winner === "string" &&
    winner !== "mine" &&
    winner !== "blank" &&
    winner !== name
  );
}
export function priceChange(g: Game, island: number) {
  const winner = g.seas[SEA]?.facts.inscription;
  if (!winner) return 0;
  const i = g.world.islands.find((i) => i.id === island);
  if (!i) return 0;
  if (g.world.regions[i.region]?.name !== SEA) return winner === "mine" ? EDEN.fame : 0;
  return winner === i.name ? -EDEN.best : sulking(g, i.name) ? EDEN.sulk : 0;
}
export function plinth(g: Game) {
  const answer = g.seas[SEA]?.facts.inscription;
  if (!answer) return [EDEN.inscription];
  const name = answer === "mine" ? g.player : EDEN.names[String(answer)];
  return [EDEN.inscription, name ?? "", ...graffiti(g)];
}
export function localLine(g: Game, island: string, name: string) {
  const end = g.seas[SEA]?.facts.inscription;
  const person = neighbours[name as keyof typeof neighbours];
  if (!person) return;
  if (!end && island === OLD_MAN && g.seas[SEA]?.facts.stopped !== undefined)
    return {
      line: treeStopped(g) ? lines["Lewis, if it stops"] : lines["Lewis, if it carries on"],
    };
  const line =
    end &&
    person.greetings[end === "mine" || end === "blank" ? end : end === island ? "won" : "lost"];
  const opening = island === MONUMENT ? plinth(g).join(" · ") : undefined;
  return { ...(line ? { line } : {}), ...(opening ? { opening } : {}) };
}
