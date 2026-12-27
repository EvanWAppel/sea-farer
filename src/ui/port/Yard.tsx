import { listGoods, wordsFor } from "../../app/words";
import { HULLS } from "../../content/hulls";
import { PORT_WORDS } from "../../content/ports";
import { PORT, SHIP } from "../../content/text";
import { CREW } from "../../content/tuning";
import { canAfford, repairBill, toHand } from "../../sim/port";
import type { Section } from "./section";

/** At home: the ship is mended with timber and canvas, and hands are paid in provisions. */
export function Yard({ game, order }: Section) {
  const { ship } = game;
  const bill = repairBill(game);
  if ("coin" in bill) throw new Error("home is paid in goods");
  const { timber, canvas } = bill;
  // Mending goes as far as the goods do, so some of either is enough to start.
  const some = (good: "timber" | "canvas") => bill[good] > 0 && toHand(game, good) > 0;
  const needs = listGoods({ ...(timber > 0 && { timber }), ...(canvas > 0 && { canvas }) });
  const full = ship.hands >= HULLS[ship.kind].maxHands;
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ul class="recipes">
        <li>
          <div>
            <strong>
              {SHIP.hull}: {wordsFor(ship.hull, SHIP.hullWords)}. {SHIP.sails}:{" "}
              {wordsFor(ship.rig, SHIP.rigWords)}
            </strong>
            <p>{needs ? PORT_WORDS.repairHome(needs) : PORT.sound}</p>
          </div>
          <button
            type="button"
            disabled={!some("timber") && !some("canvas")}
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
