import { hiring, mending } from "../../app/prices";
import { PORT_WORDS } from "../../content/ports";
import { PORT } from "../../content/text";
import { Choice } from "../Choice";
import { ShipState } from "../Condition";
import type { Section } from "./section";

/** Away from home, people see to the ship and join it, for coin or for goods. */
export function Chandler({ game, order }: Section) {
  const mend = mending(game);
  const hire = hiring(game);
  return (
    <section aria-label={PORT.ship}>
      <h3>{PORT.ship}</h3>
      <ShipState ship={game.ship} />
      <div class="choices">
        <Choice
          name={PORT_WORDS.repair}
          says={mend.says}
          can={mend.can}
          onChoose={() => order({ type: "repair" })}
        />
        <Choice
          name={PORT_WORDS.hire}
          says={hire.says}
          can={hire.can}
          onChoose={() => order({ type: "hire" })}
        />
      </div>
    </section>
  );
}
