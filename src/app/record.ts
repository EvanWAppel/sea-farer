import { CAPTAINS } from "../content/captains";
import { COMFORT } from "../content/holdings";
import { QUEUE } from "../content/levels";
import { PERK_PAIRS, PERKS, type Perk, type PerkId } from "../content/perks";
import { RECORD } from "../content/record-words";
import { levelOf, TOP_LEVEL } from "../sim/experience";
import { choicesFor, pickedOf } from "../sim/perks";
import { perksOf } from "../sim/sea-memory";
import type { Game } from "../sim/state";
import { type LevelOnHud, levelOnHud, type Opened, opensAt } from "./levels";

/** The page about the player's level (T-1206): what it takes to go up, what that opens, and what to choose. */

/** The most captains at a level. */
const captainsAt = (level: number): number => CAPTAINS.byLevel[level - 1] ?? CAPTAINS.most;

/**
 * Everything one level opens. Whatever has a name and says for itself which level it needs is in
 * `opensAt`, which the card about a level goes by too. The rest is what every level brings.
 */
export function nextOpens(level: number): Opened[] {
  const { kinds } = RECORD;
  const captains = captainsAt(level);
  const pairs = PERK_PAIRS.filter((pair) => pair.level === level);
  return [
    ...opensAt(level, level),
    {
      kind: kinds.captains,
      names: captains > captainsAt(level - 1) ? [RECORD.captains(captains)] : [],
    },
    { kind: kinds.islands, names: [RECORD.islands(COMFORT.islands + COMFORT.perLevel * level)] },
    { kind: kinds.room, names: [RECORD.room(QUEUE.room(level))] },
    {
      kind: kinds.choice,
      names: pairs.map(({ of: [one, other] }) => RECORD.choice(PERKS[one].name, PERKS[other].name)),
    },
  ].filter(({ names }) => names.length > 0);
}

/** One of the things to choose from. */
export interface Choosable extends Omit<Perk, "effects"> {
  id: PerkId;
}
function choosable(id: PerkId): Choosable {
  const { name, does, remark } = PERKS[id];
  return { id, name, does, remark };
}

export interface RecordReport extends Pick<LevelOnHud, "level" | "share" | "says"> {
  /** The level after this one, or null at the last. */
  next: { level: number; opens: Opened[] } | null;
  /** The choices still to make, the earliest first, */
  waiting: { level: number; of: [Choosable, Choosable] }[];
  /** and what came of the others. */
  earned: { name: string; does: string } | null;
  chosen: (Choosable & { level: number })[];
}

export function recordReport(game: Game): RecordReport {
  const { level, share, says } = levelOnHud(game);
  const next = levelOf(game) + 1;
  return {
    ...{ level, share, says },
    next: next > TOP_LEVEL ? null : { level: next, opens: nextOpens(next) },
    waiting: choicesFor(game).map(({ level, of: [one, other] }) => ({
      level,
      of: [choosable(one), choosable(other)],
    })),
    earned: perksOf(game)[0] ?? null,
    chosen: PERK_PAIRS.flatMap((pair) => {
      const id = pickedOf(game, pair);
      return id === null ? [] : [{ level: pair.level, ...choosable(id) }];
    }),
  };
}
