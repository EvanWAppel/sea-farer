import { type PowerId, REALM, RIVALRY, VIEW } from "../content/powers";
import { dist } from "./geometry";
import { landOf } from "./regions";
import type { Game, GameEvent, Power } from "./state";
import type { Island } from "./world";

/** What the powers think of each other, and the wars that come of it. */

/** The islands each power holds, in no particular order. */
export function realmsOf(game: Pick<Game, "world" | "domains">): Record<PowerId, Island[]> {
  const realms: Record<PowerId, Island[]> = {
    bureau: [],
    salvage: [],
    unmoored: [],
    attendants: [],
  };
  for (const { by, island } of game.domains) realms[by].push(landOf(game, island));
  return realms;
}

/** Whether anything of one is within this distance of anything of the other. */
export const isNear = (ours: readonly Island[], theirs: readonly Island[], far: number): boolean =>
  ours.some((a) => theirs.some((b) => dist(a, b) <= far));

/** A day's worth of thinking about each other, and any peace there is to be had. */
export function passRivalry(game: Game): GameEvent[] {
  const realms = realmsOf(game);
  const alive = game.powers.filter((p) => realms[p.id].length > 0);
  const average = game.domains.length / alive.length;
  const [largest] = [...alive].sort((a, b) => realms[b.id].length - realms[a.id].length);
  const pull = (one: Power, other: Power): number => {
    if (one.wars.includes(other.id)) return RIVALRY.tires;
    const ours = realms[one.id];
    const theirs = realms[other.id];
    const close = ours.filter((i) => isNear([i], theirs, RIVALRY.close)).length / ours.length;
    const over = other === largest ? theirs.length / average - 1 : 0;
    const foes = one.wars.filter((id) => other.wars.includes(id)).length;
    const gone = one.toward[other.id] * RIVALRY.fades;
    return foes * RIVALRY.shared - close * RIVALRY.borders - over * RIVALRY.envy - gone;
  };
  for (const one of alive)
    for (const other of alive) {
      if (one === other) continue;
      const view = one.toward[other.id] + pull(one, other);
      one.toward[other.id] = Math.min(VIEW.most, Math.max(-VIEW.most, view));
    }
  const events: GameEvent[] = [];
  for (const [i, one] of alive.entries())
    for (const other of alive.slice(i + 1)) {
      if (!one.wars.includes(other.id)) continue;
      const enough = one.toward[other.id] >= RIVALRY.peace && other.toward[one.id] >= RIVALRY.peace;
      if (enough || !isNear(realms[one.id], realms[other.id], REALM.reach))
        events.push(makePeace(one, other));
    }
  return events;
}

/** The view below which this power declares war on that one. Preying on the weak needs less of a reason. */
export function warLevel(taste: number, ours: number, theirs: number): number {
  return RIVALRY.war + RIVALRY.prey * taste * Math.max(0, 1 - theirs / ours);
}

export function declareWar(one: Power, other: Power): GameEvent {
  one.wars.push(other.id);
  other.wars.push(one.id);
  // Whatever they thought before, they have now been declared war on.
  for (const [a, b] of [
    [one, other],
    [other, one],
  ] as const)
    a.toward[b.id] = Math.min(a.toward[b.id], RIVALRY.war);
  return { type: "powers-war", between: [one.id, other.id] };
}

export function makePeace(one: Power, other: Power): GameEvent {
  one.wars = one.wars.filter((id) => id !== other.id);
  other.wars = other.wars.filter((id) => id !== one.id);
  return { type: "powers-peace", between: [one.id, other.id] };
}
