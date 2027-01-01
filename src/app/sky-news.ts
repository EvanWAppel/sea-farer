import { DUST } from "../content/ur-dangers";
import { SKY_LINE, SKY_WORDS, STORM } from "../content/weather";
import type { Weather } from "../sim/sky";
import type { Game, GameEvent } from "../sim/state";
import { isUnder, stormBy, stormOn, unsafeAtAnchor } from "../sim/storm";
import { wayWords } from "./edge";
import { wordsFor } from "./words";

type StormEvent<T extends string> = Extract<GameEvent, { type: T }>;

/** A line about the weather, whether to do something about it, and whether waiting at anchor would do. */
export interface SkyNews {
  text: string;
  urgent: boolean;
  canWait: boolean;
}

/** What there is to say of the weather for as long as it is so. */
export function skyLine(game: Game): SkyNews | null {
  const storm = stormOn(game);
  if (!storm) return goingBy(game);
  const { ship } = game;
  const { strength } = storm;
  const unsafe = unsafeAtAnchor(game);
  const urgent = !ship.anchored || unsafe !== null;
  if (storm.dust) {
    const text = isUnder(game, storm) ? DUST.here : DUST.coming(wayTo(game, storm));
    return {
      text: unsafe ? `${text} ${SKY_WORDS.unsafe[unsafe]}` : text,
      urgent,
      canWait: !urgent,
    };
  }
  if (isUnder(game, storm)) {
    const isWorst = (STORM.batters[strength - 1] ?? 0) > 0;
    const over = isWorst ? SKY_LINE.overWorst : SKY_LINE.over;
    const text = ship.anchored
      ? SKY_LINE.overAnchored(strength, unsafe)
      : over(strength, SKY_LINE.does[ship.drive]);
    return { text, urgent, canWait: !urgent };
  }
  const from = wayTo(game, storm);
  const text = ship.anchored
    ? SKY_LINE.comingAnchored(strength, from, unsafe)
    : SKY_LINE.coming(strength, from);
  return { text, urgent, canWait: !urgent };
}

const wayTo = ({ ship }: Game, storm: Weather): string =>
  wayWords(Math.atan2(storm.y - ship.y, storm.x - ship.x));

function goingBy(game: Game): SkyNews | null {
  const storm = stormBy(game);
  if (!storm) return null;
  return {
    text: storm.dust
      ? DUST.passing(wayTo(game, storm))
      : SKY_LINE.by(storm.strength, wayTo(game, storm)),
    urgent: false,
    canWait: false,
  };
}

/** What to say once a storm has gone, or null if there is nothing to tell. */
export function stormOver({ rig, hull }: StormEvent<"storm-over">, waited: boolean): string | null {
  const took = rig + hull;
  return waited || took >= 1 ? wordsFor(took, SKY_WORDS.over) : null;
}
