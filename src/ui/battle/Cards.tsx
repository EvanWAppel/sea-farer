import { briefly, shipsOf, statesOf, stillAt } from "../../app/company";
import type { Scene, Shown } from "../../app/replay";
import { TOGETHER } from "../../content/company-words";
import { BATTLE } from "../../content/fight-words";
import { HULLS } from "../../content/hulls";
import type { Effects } from "../../content/trades";
import { effectsAboard } from "../../sim/trades";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";
import { useScrolls } from "../scrolls";

interface Props {
  scene: Scene;
  /** Whether the player, or a captain waiting to be told, has the turn. */
  live: boolean;
  /** Whether it is over, and nobody has a turn or needs telling. */
  done: boolean;
  /** The ship the orders are for, and the one they are about. Those two are shown in full. */
  who: number;
  aimed: number;
  /** Everything in force aboard the player's own ship. */
  effects: Effects;
  /** Whether a captain's boat is to be left to it once its turn comes. */
  isLeft: (boat: number) => boolean;
  onAim: (at: number) => void;
  /** Leave a captain to it for the rest of the fight, or not after all. */
  onLeave: (who: number) => void;
}

/** Every ship in the fight, theirs and yours, each always in the same place. */
export function Cards(props: Props) {
  return (
    <section class="fighters company" ref={useScrolls<HTMLElement>()} aria-label={BATTLE.strength}>
      {(["them", "you"] as const).map((side) => (
        <section key={side} class="side" aria-label={TOGETHER.sides[side]}>
          <h4 data-side={side}>{TOGETHER.sides[side]}</h4>
          {shipsOf(props.scene, side).map((i) => (
            <Card key={props.scene.fighters[i]?.boat ?? "you"} {...props} i={i} />
          ))}
        </section>
      ))}
    </section>
  );
}

function Card(props: Props & { i: number }) {
  const { scene, live, done, who, aimed, effects, isLeft, onAim, onLeave, i } = props;
  const ship = scene.fighters[i] as Shown;
  const { side, boat, captain, out, alone } = ship;
  const name = ship.name ?? BATTLE.you;
  const full = i === who || i === aimed;
  const isTurn = !done && out === null && i === (live ? who : scene.turn);
  const marks = [
    ...(isTurn ? [boat === null ? TOGETHER.yourTurn : TOGETHER.turn] : []),
    ...(live && i === aimed && out === null ? [TOGETHER.aimed] : []),
    ...statesOf(scene, i).map((s) => TOGETHER.states[s]),
  ];
  // With one of them left there is nobody else to aim at, but the button stays while it has the focus.
  const canAim = live && out === null && stillAt(scene, "them").length > 1;
  return (
    <section
      class="fighter"
      aria-label={name}
      data-side={side}
      data-full={full}
      data-turn={isTurn}
      data-aimed={live && i === aimed}
      data-out={out}
    >
      <h3>
        {side === "them" ? (
          <button
            type="button"
            class="aim-at"
            aria-label={TOGETHER.aim(name)}
            aria-pressed={i === aimed}
            aria-disabled={!canAim}
            onClick={() => canAim && onAim(i)}
          >
            {name}
          </button>
        ) : (
          name
        )}
      </h3>
      {marks.length > 0 && (
        <p class="marks" data-testid="marks">
          {marks.join(", ")}
        </p>
      )}
      {captain !== null && boat !== null && !done && (
        <LeaveCard
          name={name}
          pressed={alone === true || isLeft(boat)}
          can={alone !== true && out === null}
          onLeave={() => onLeave(i)}
        />
      )}
      {full ? (
        <>
          <p>{captain === null ? HULLS[ship.kind].name : `${HULLS[ship.kind].name}, ${captain}`}</p>
          <ShipState
            ship={ship}
            crewBar={ship.hands / ship.began}
            nobody={ship.look === "warden"}
            effects={boat === null ? effects : effectsAboard(ship)}
          />
          <Arms ship={ship} />
        </>
      ) : (
        <p>{briefly(ship)}</p>
      )}
    </section>
  );
}

interface LeaveProps {
  name: string;
  pressed: boolean;
  can: boolean;
  onLeave: () => void;
}

/** Say beforehand that a captain needs no telling. Once they are at it, there is no calling them back. */
function LeaveCard({ name, pressed, can, onLeave }: LeaveProps) {
  return (
    <button
      type="button"
      class="leave"
      aria-label={TOGETHER.leaveCard(name)}
      aria-pressed={pressed}
      aria-disabled={!can}
      onClick={() => can && onLeave()}
    >
      {pressed ? TOGETHER.isAlone : TOGETHER.always}
    </button>
  );
}
