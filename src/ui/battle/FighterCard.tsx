import type { Shown } from "../../app/replay";
import { BATTLE } from "../../content/fight-words";
import { HULLS } from "../../content/hulls";
import type { Effects } from "../../content/trades";
import { HULL } from "../../content/tuning";
import { effectsAboard } from "../../sim/trades";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";

interface Props {
  ship: Shown;
  /** Everything in force aboard, where that is more than the fittings: the player's people count. */
  effects?: Effects;
}

export function FighterCard({ ship, effects = effectsAboard(ship) }: Props) {
  return (
    <section class="fighter" data-side={ship.side} aria-label={ship.name ?? BATTLE.you}>
      <h3>{ship.name ?? BATTLE.you}</h3>
      <p>
        {HULLS[ship.kind].name}
        {ship.braced && <strong>, {BATTLE.braced.toLowerCase()}</strong>}
        {ship.hull < HULL.holed && (
          <>
            ,{" "}
            <strong class="alarm" data-testid="holed">
              {BATTLE.holed}
            </strong>
          </>
        )}
      </p>
      <ShipState
        ship={ship}
        crewBar={ship.hands / ship.began}
        nobody={ship.look === "warden"}
        effects={effects}
      />
      <Arms ship={ship} />
    </section>
  );
}
