import { endingOf } from "../../app/words";
import { PORT, TRADE } from "../../content/text";
import { TRADES, type Trade } from "../../content/trades";
import { canAfford } from "../../sim/port";
import type { Section } from "./section";

/** Strange trades, and the chance to be rid of the ones that take payment. */
export function Dues({ game, order }: Section) {
  if (game.trades.length === 0) return null;
  return (
    <section aria-label={TRADE.title}>
      <h3>{TRADE.title}</h3>
      <ul class="recipes">
        {game.trades.map((held) => {
          const { name, ending }: Trade = TRADES[held.id];
          return (
            <li key={held.id}>
              <div>
                <strong>{name}</strong>
                <p>{endingOf(game, held)}</p>
              </div>
              {ending.how === "pay" && (
                <button
                  type="button"
                  disabled={!canAfford(game, ending.goods)}
                  onClick={() => order({ type: "settle", trade: held.id })}
                >
                  {PORT.settle}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
