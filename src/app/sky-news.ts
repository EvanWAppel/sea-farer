import { SKY_LINE, SKY_WORDS, STORM } from "../content/weather";
import type { Game, GameEvent } from "../sim/state";
import { isUnder, stormOn } from "../sim/storm";
import { wayWords } from "./edge";
import { wordsFor } from "./words";

type StormEvent<T extends string> = Extract<GameEvent, { type: T }>;

/** What there is to say of the weather for as long as it is so, and whether to do something about it. */
export function skyLine(game: Game): { text: string; urgent: boolean } | null {
  const storm = stormOn(game);
  if (!storm) return null;
  const { ship } = game;
  const { strength } = storm;
  const urgent = !ship.anchored;
  if (isUnder(game, storm)) {
    const isWorst = (STORM.batters[strength - 1] ?? 0) > 0;
    const over = isWorst ? SKY_LINE.overWorst : SKY_LINE.over;
    const text = urgent
      ? over(strength, SKY_LINE.does[ship.drive])
      : SKY_LINE.overAnchored(strength);
    return { text, urgent };
  }
  const from = wayWords(Math.atan2(storm.y - ship.y, storm.x - ship.x));
  return { text: (urgent ? SKY_LINE.coming : SKY_LINE.comingAnchored)(strength, from), urgent };
}

/** What to say once a storm has gone, or null if there is nothing to tell. */
export function stormOver({ rig, hull }: StormEvent<"storm-over">, waited: boolean): string | null {
  const took = rig + hull;
  return waited || took >= 1 ? wordsFor(took, SKY_WORDS.over) : null;
}
