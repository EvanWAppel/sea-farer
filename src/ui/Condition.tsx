import { goesBy, rigWords } from "../app/drives";
import { wordsFor } from "../app/words";
import { CREW_ALARM, LOW_SHARE, RAGGED } from "../content/flotilla";
import { AT_WORKS } from "../content/hub-words";
import { SHIP } from "../content/text";
import type { Effects } from "../content/trades";
import { HULL, RIG } from "../content/tuning";
import { mostHands } from "../sim/fittings";
import { leastHands } from "../sim/handling";
import type { Ship } from "../sim/sailing";
import { isArmed } from "../sim/strength";
import { effectsAboard } from "../sim/trades";
import { Icon } from "./Icon";

type Spot = "food" | "hull" | "rig" | "gauge" | "crew" | "hold";
export function isLow(spot: Spot, share: number | null, alarm: boolean) {
  return !alarm && spot !== "crew" && spot !== "hold" && share !== null && share <= LOW_SHARE;
}

export function Bar({
  share,
  alarm = false,
  spot,
}: {
  share: number;
  alarm?: boolean;
  spot?: Spot;
}) {
  const width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  return (
    <div class="bar" data-low={(spot && isLow(spot, share, alarm)) || undefined} data-alarm={alarm}>
      <div class="filled" style={{ width }} />
    </div>
  );
}

export type Afloat = Pick<Ship, "kind" | "hull" | "rig" | "drive" | "hands" | "gear">;

/** The state of a hull in words, with a bar. */
export function HullState({ ship }: { ship: Afloat }) {
  return (
    <>
      <span data-testid="hull">{wordsFor(ship.hull, SHIP.hullWords)}</span>
      <Bar spot="hull" share={ship.hull / HULL.max} alarm={ship.hull < HULL.holed} />
    </>
  );
}

export function RigState({ ship }: { ship: Afloat }) {
  return (
    <>
      <span data-testid="sails">{rigWords(ship)}</span>
      <Bar spot="rig" share={ship.rig / RIG.max} alarm={ship.rig < RAGGED} />
    </>
  );
}

interface CrewProps {
  ship: Afloat;
  brief?: boolean;
  /** Everything in force aboard. For the player's ship that is more than its fittings. */
  effects?: Effects;
}

export function Hands({ ship, brief }: Pick<CrewProps, "ship" | "brief">) {
  const muskets = ship.gear.includes("muskets") && !brief;
  return (
    <span data-testid="crew">
      {SHIP.hands(ship.hands)}
      {isArmed(ship) && `, ${muskets ? SHIP.muskets(ship.hands) : SHIP.armed}`}
    </span>
  );
}

export function ShortHanded({ ship, effects = effectsAboard(ship) }: CrewProps) {
  const least = leastHands(ship.kind, effects);
  if (ship.hands >= least) return null;
  return (
    <span class="alarm" data-testid="short" title={SHIP.shortAbout(least)}>
      {" "}
      {SHIP.short}
    </span>
  );
}

/** Who is aboard, what they are holding, and whether there are enough of them. */
export function CrewState(props: CrewProps) {
  return (
    <>
      <Hands {...props} />
      <ShortHanded {...props} />
    </>
  );
}

/** Hull, sails and crew, the same everywhere a ship is looked over. In a fight, compare hands with the starting crew. */
export function ShipState({
  ship,
  crewBar,
  nobody = false,
  effects = effectsAboard(ship),
}: {
  ship: Afloat;
  crewBar?: number;
  /** Whether it sails itself. */
  nobody?: boolean;
  effects?: Effects;
}) {
  return (
    <dl class="state">
      <div class="measure">
        <dt>
          <Icon name="hull" />
          {SHIP.hull}
        </dt>
        <dd>
          <HullState ship={ship} />
        </dd>
      </div>
      <div class="measure">
        <dt>
          <Icon name={ship.drive === "sail" ? "sails" : "engine"} />
          {goesBy(ship)}
        </dt>
        <dd>
          <RigState ship={ship} />
        </dd>
      </div>
      <div class="measure">
        <dt>
          <Icon name="crew" />
          {SHIP.crew}
        </dt>
        <dd>
          {nobody ? (
            <span data-testid="crew">{AT_WORKS.nobody}</span>
          ) : (
            <>
              <CrewState ship={ship} brief={crewBar !== undefined} effects={effects} />
              <Bar
                share={crewBar ?? ship.hands / mostHands(ship)}
                alarm={
                  crewBar === undefined
                    ? ship.hands < leastHands(ship.kind, effects)
                    : crewBar < CREW_ALARM
                }
              />
            </>
          )}
        </dd>
      </div>
    </dl>
  );
}
