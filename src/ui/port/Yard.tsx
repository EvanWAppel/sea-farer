import { wordsFor } from "../../app/words";
import { HULLS } from "../../content/hulls";
import { PORT, SHIP } from "../../content/text";
import { CREW, HULL } from "../../content/tuning";
import { canAfford, repairCost, toHand } from "../../sim/port";
import type { Section } from "./section";

/** At home: the ship is mended with timber, and hands are paid in provisions. */
export function Yard({ game, order }: Section) {
  const { ship } = game;
  const repairs = repairCost(game);
  const full = ship.hands >= HULLS[ship.kind].maxHands;
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ul class="recipes">
        <li>
          <div>
            <strong>
              {SHIP.hull}: {wordsFor(ship.hull, SHIP.hullWords)}
            </strong>
            <p>{repairs === 0 ? PORT.sound : PORT.repairCost(repairs)}</p>
          </div>
          <button
            type="button"
            disabled={ship.hull === HULL.max || toHand(game, "timber") === 0}
            onClick={() => order({ type: "repair" })}
          >
            {PORT.repair}
          </button>
        </li>
        <li>
          <div>
            <strong>
              {SHIP.crew}: {SHIP.hands(ship.hands)}
            </strong>
            <p>{full ? PORT.crewFull : PORT.hireCost(CREW.signOn)}</p>
          </div>
          <button
            type="button"
            disabled={full || !canAfford(game, { provisions: CREW.signOn })}
            onClick={() => order({ type: "hire" })}
          >
            {PORT.hire}
          </button>
        </li>
      </ul>
    </section>
  );
}
