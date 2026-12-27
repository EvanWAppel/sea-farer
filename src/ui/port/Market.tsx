import { marketNews, marketRows } from "../../app/dealing";
import { MARKET } from "../../content/text";
import { capacity, weightOf } from "../../sim/cargo";
import type { Port } from "../../sim/market";
import { DealTable } from "../DealTable";
import type { Section } from "./section";

/** What a port that isn't home will sell, and what it will take off your hands. */
export function Market({ game, port, order }: Section & { port: Port }) {
  const news = marketNews(game, port);
  return (
    <section aria-label={MARKET.title}>
      <h3>{MARKET.title}</h3>
      <p class="purse">
        <strong data-testid="purse">{MARKET.coin(game.coin)}</strong>
        <span>{MARKET.hold(weightOf(game.ship.hold), capacity(game))}</span>
      </p>
      {news && <p data-testid="news">{news}</p>}
      <DealTable
        rows={marketRows(game, port)}
        words={MARKET}
        onDeal={(way, good, amount) => order({ type: way, good, amount })}
      />
    </section>
  );
}
