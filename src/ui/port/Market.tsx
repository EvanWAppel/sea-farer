import { marketNews, marketRows } from "../../app/dealing";
import { MARKET } from "../../content/text";
import { capacity, cargoWeight } from "../../sim/cargo";
import type { Market as Trading } from "../../sim/market";
import { DealTable } from "../DealTable";
import { Icon } from "../Icon";
import type { Section } from "./section";

/** What a port, or home once it has a market, will sell, and what it will take off your hands. */
export function Market({ game, port, order }: Section & { port: Trading }) {
  const news = marketNews(game, port);
  return (
    <section class="market" aria-label={MARKET.title}>
      <div class="market-heading">
        <h3>{MARKET.title}</h3>
        <p class="purse">
          <strong data-testid="purse">
            <Icon name="coin" /> {MARKET.coin(game.coin)}
          </strong>
          <span>
            <Icon name="hold" /> {MARKET.hold(cargoWeight(game.ship), capacity(game))}
          </span>
        </p>
      </div>
      {news && <p data-testid="news">{news}</p>}
      <DealTable
        rows={marketRows(game, port)}
        words={MARKET}
        onDeal={(way, good, amount) => order({ type: way, good, amount })}
      />
    </section>
  );
}
