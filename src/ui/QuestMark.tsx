import { LEGEND } from "../content/power-words";
import { QUEST_MARK } from "../render/marks";
import type { Quest } from "../sim/quests";

/** The chart's mark for an island with something to do, or with nothing left. */
export function QuestMark({ of, named = false }: { of: Quest; named?: boolean }) {
  const { path, ink, disc } = QUEST_MARK[of];
  const label = LEGEND.quests[of];
  return (
    <svg class="sign quest" viewBox="-7 -7 14 14" data-quest={of} role="img" aria-hidden={named}>
      <title>{label}</title>
      <circle r="6" fill={disc} stroke={ink} stroke-width="1" />
      <path d={path} stroke={ink} />
    </svg>
  );
}
