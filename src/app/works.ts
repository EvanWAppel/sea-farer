import { BATTLE } from "../content/fight-words";
import { AT_WORKS } from "../content/hub-words";
import { facingTo, type Hex } from "../sim/hex";
import { awayFrom, canTend, nextPush, type Push, pushesNow } from "../sim/works";
import type { Scene, Shown } from "./replay";
import { listed } from "./words";

/** The machine, as the page of the fight about it tells of it (M8). Every other fight has none. */

export const isBeside = ({ works }: Scene, at: Hex): boolean =>
  works !== undefined && awayFrom(works, at) === 0;

/** The order to work on it: what that would come to, or null and why not. Null where there is no machine. */
export function tendOrder(
  scene: Scene,
): { key: string; name: string; says: string | null; not: string } | null {
  const { works } = scene;
  if (!works) return null;
  const { done, needs } = works;
  const says = canTend(works, scene.fighters[scene.turn] as Shown)
    ? AT_WORKS.tendDoes(done + 1, needs)
    : null;
  return { key: AT_WORKS.key[0], name: AT_WORKS.tend, says, not: AT_WORKS.apart };
}

export interface Works {
  done: number;
  needs: number;
  /** How far along it is, and when it next moves everybody. */
  progress: string;
  /** Null once it is done, and won't. */
  pushes: string | null;
  /** Whether that is at the end of this round. */
  isSoon: boolean;
  /** Who it would move, from where to where, if nobody else went anywhere. */
  moves: Push[];
}

/** Everything the page shows of it. A ship that is thinking of going somewhere is reckoned as there. */
export function worksIn(scene: Scene, thinking?: { who: number; at: Hex }): Works | null {
  const { works } = scene;
  const rounds = nextPush(scene);
  if (!works || rounds === null) return null;
  const { done, needs } = works;
  const isKept = scene.fighters.some((f) => f.side === "them" && !f.out);
  const isDone = done >= needs || !isKept;
  const fighters = scene.fighters.map((f, i) =>
    thinking?.who === i ? { ...f, at: thinking.at } : f,
  );
  return {
    done,
    needs,
    progress: isKept || done >= needs ? AT_WORKS.progress(done, needs) : AT_WORKS.settled,
    pushes: isDone ? null : AT_WORKS.pushes(rounds),
    isSoon: rounds === 0 && !isDone,
    moves: isDone ? [] : pushesNow({ ...scene, fighters }),
  };
}

const wayOf = (from: Hex, to: Hex): string => BATTLE.facings[facingTo(from, to)] as string;

/** The same in words, for whoever can't see the map: where it is, how far along, and who it will move where. */
export function worksAround(scene: Scene, who: number): string[] {
  const { works } = scene;
  const all = worksIn(scene);
  if (!works || !all) return [];
  const { at } = scene.fighters[who] as Shown;
  const { around, goes, stays } = AT_WORKS;
  const far = awayFrom(works, at) + 1;
  const where = isBeside(scene, at) ? around.beside : around.far(far, wayOf(at, works.at));
  // The player first, whatever order they go in.
  const moves = all.moves.toSorted((a, b) => a.who - b.who);
  const moved = moves.map(({ who: i, from, to }) => {
    const { name } = scene.fighters[i] as Shown;
    return name === null ? goes.you(wayOf(from, to)) : goes.them(name, wayOf(from, to));
  });
  const goings = moved.length > 0 ? `: ${listed(moved)}.` : `. ${stays}`;
  return [where, `${all.progress}.`, ...(all.pushes ? [all.pushes + goings] : [])];
}
