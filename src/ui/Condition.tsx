import { wordsFor } from "../app/words";
import { HULLS } from "../content/hulls";
import { SHIP } from "../content/text";
import { HULL, RIG } from "../content/tuning";
import type { Ship } from "../sim/sailing";
import { isArmed } from "../sim/strength";

export function Bar({ share, alarm = false }: { share: number; alarm?: boolean }) {
  const width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  return (
    <div class="bar" data-alarm={alarm}>
      <div class="filled" style={{ width }} />
    </div>
  );
}

/** Below this the sails are as bad as a holed hull, and marked the same way. */
const RAGGED = 35;

export type Afloat = Pick<Ship, "kind" | "hull" | "rig" | "hands" | "gear">;

/** The state of a hull in words, with a bar. */
export function HullState({ ship }: { ship: Afloat }) {
  return (
    <>
      <span data-testid="hull">{wordsFor(ship.hull, SHIP.hullWords)}</span>
      <Bar share={ship.hull / HULL.max} alarm={ship.hull < HULL.holed} />
    </>
  );
}

export function RigState({ ship }: { ship: Afloat }) {
  return (
    <>
      <span data-testid="sails">{wordsFor(ship.rig, SHIP.rigWords)}</span>
      <Bar share={ship.rig / RIG.max} alarm={ship.rig < RAGGED} />
    </>
  );
}

/** Who is aboard, what they are holding, and whether there are enough of them. */
export function CrewState({ ship, brief = false }: { ship: Afloat; brief?: boolean }) {
  const { minHands } = HULLS[ship.kind];
  const muskets = ship.gear.includes("muskets") && !brief;
  return (
    <>
      <span data-testid="crew">
        {SHIP.hands(ship.hands)}
        {isArmed(ship) && `, ${muskets ? SHIP.muskets(ship.hands) : SHIP.armed}`}
      </span>
      {ship.hands < minHands && (
        <span class="alarm" data-testid="short" title={SHIP.shortAbout(minHands)}>
          {" "}
          {SHIP.short}
        </span>
      )}
    </>
  );
}

/** Hull, sails and crew, the same everywhere a ship is looked over. In a fight, the crew has a bar. */
export function ShipState({ ship, crewBar }: { ship: Afloat; crewBar?: number }) {
  return (
    <dl class="state">
      <dt>{SHIP.hull}</dt>
      <dd>
        <HullState ship={ship} />
      </dd>
      <dt>{SHIP.sails}</dt>
      <dd>
        <RigState ship={ship} />
      </dd>
      <dt>{SHIP.crew}</dt>
      <dd>
        <CrewState ship={ship} brief={crewBar !== undefined} />
        {crewBar !== undefined && <Bar share={crewBar} alarm={crewBar < 0.5} />}
      </dd>
    </dl>
  );
}
