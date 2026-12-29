import { crewStanding } from "../app/ships";
import { STANDING_WORDS } from "../content/standing";
import type { Ship } from "../sim/sailing";

/** How good the crew of a ship is at it, what that does for the ship, and what is next. */
export function CrewStanding({ ship }: { ship: Pick<Ship, "xp"> }) {
  const { name, does, next } = crewStanding(ship);
  return (
    <p data-testid="standing">
      {STANDING_WORDS.title} <strong>{name.toLowerCase()}</strong>. {does} <em>{next}.</em>
    </p>
  );
}
