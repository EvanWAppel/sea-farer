import type { Shown } from "../../app/replay";
import { BATTLE } from "../../content/fight-words";
import { HULLS } from "../../content/hulls";
import { HULL } from "../../content/tuning";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";

export function FighterCard({ ship }: { ship: Shown }) {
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
      <ShipState ship={ship} crewBar={ship.hands / ship.began} />
      <Arms ship={ship} />
    </section>
  );
}
