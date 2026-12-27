import { hirePrice, repairPrice } from "../../app/prices";
import { HULLS } from "../../content/hulls";
import { PORT_WORDS } from "../../content/ports";
import { MARKET, PORT } from "../../content/text";
import { Choice } from "../Choice";
import { ShipState } from "../Condition";
import type { Section } from "./section";

/** Away from home, people see to the ship and join it for coin. */
export function Chandler({ game, order }: Section) {
  const { ship, coin } = game;
  const mending = repairPrice(game);
  const hiring = hirePrice(game);
  const full = ship.hands >= HULLS[ship.kind].maxHands;
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ShipState ship={ship} />
      <div class="choices">
        <Choice
          name={PORT_WORDS.repair}
          says={
            mending === null
              ? PORT_WORDS.sound
              : mending > coin && coin > 0
                ? MARKET.partly(mending)
                : PORT_WORDS.repairCost(mending)
          }
          can={mending !== null && coin > 0}
          onChoose={() => order({ type: "repair" })}
        />
        <Choice
          name={PORT_WORDS.hire}
          says={
            full
              ? PORT_WORDS.crewFull
              : hiring > coin
                ? `${PORT_WORDS.hireCost(hiring)} ${MARKET.cantAfford(hiring - coin)}`
                : PORT_WORDS.hireCost(hiring)
          }
          can={!full && hiring <= coin}
          onChoose={() => order({ type: "hire" })}
        />
      </div>
    </section>
  );
}
