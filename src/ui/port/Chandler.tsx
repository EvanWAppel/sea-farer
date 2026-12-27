import { hirePrice, repairPrice } from "../../app/prices";
import { HULLS } from "../../content/hulls";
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
  const says = (price: number, about: string) =>
    price > coin ? MARKET.cantAfford(price - coin) : about;
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ShipState ship={ship} />
      <div class="choices">
        <Choice
          name={mending === null ? PORT.repair : MARKET.repair(mending)}
          says={mending === null ? MARKET.sound : says(mending, MARKET.repairAbout)}
          can={mending !== null && mending <= coin}
          onChoose={() => order({ type: "repair" })}
        />
        <Choice
          name={full ? PORT.hire : MARKET.hire(hiring)}
          says={full ? PORT.crewFull : says(hiring, MARKET.hireAbout)}
          can={!full && hiring <= coin}
          onChoose={() => order({ type: "hire" })}
        />
      </div>
    </section>
  );
}
