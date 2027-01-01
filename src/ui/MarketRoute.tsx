import { useState } from "preact/hooks";
import { shippingPorts } from "../app/shipping";
import { whyRefused } from "../app/trial";
import { GOOD_IDS, GOODS, type Good } from "../content/goods";
import { MARKET_ROUTE as W } from "../content/market-route";
import { SHIPPING } from "../content/shipping-words";
import { barToOrder } from "../sim/captains";
import { dealsIn, type Port, priceOf, termsFor } from "../sim/market";
import { marketPort } from "../sim/market-route";
import type { Captain, Game, Supply } from "../sim/state";
import { Bar } from "./Condition";
import "./market-route.css";

interface Props {
  game: Game;
  island: number;
  selected: number | null | undefined;
  onAssign: (id: number, order: Supply) => void;
}

export function MarketRoute({ game, island, selected, onAssign }: Props) {
  const [id, choose] = useState(selected);
  const port = marketPort(game, island);
  if (!port) return <p role="status">{W.unavailable}</p>;
  const captain = game.captains.find((c) => c.id === id) ?? game.captains[0];
  return (
    <section class="market-route" aria-label={W.title}>
      <div class="market-heading">
        <h3>{W.title}</h3>
        <span>{W.purse(game.coin)}</span>
      </div>
      {captain ? (
        <>
          <label>
            {W.vessel}
            <select value={captain.id} onChange={(e) => choose(Number(e.currentTarget.value))}>
              {game.captains.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.called} · {c.name}
                </option>
              ))}
            </select>
          </label>
          <TradeTerms
            key={`${captain.id}-${island}`}
            game={game}
            port={port}
            captain={captain}
            onAssign={onAssign}
          />
        </>
      ) : (
        <p>{W.noCaptain}</p>
      )}
    </section>
  );
}

function TradeTerms({
  game,
  port,
  captain,
  onAssign,
}: Pick<Props, "game" | "onAssign"> & { port: Port; captain: Captain }) {
  const current =
    captain.order?.kind === "supply" && captain.order.to === port.island && captain.order.market
      ? captain.order
      : undefined;
  const sources = shippingPorts(game).filter((p) => p.local);
  const [from, setFrom] = useState(current?.from ?? game.home);
  const source = sources.find((p) => p.island === from);
  const goods = GOOD_IDS.filter((g) => dealsIn(port, g));
  const [sell, setSell] = useState<Good>(
    () =>
      current?.market?.sell ??
      goods.find((g) => port.lacks.includes(g) && source?.stores[g]) ??
      goods.find((g) => source?.stores[g]) ??
      "timber",
  );
  const [buy, setBuy] = useState<Good | "">(current?.market?.buy ?? "");
  const [limit, setLimit] = useState(String(current?.market?.budget || W.budget));
  const budget = buy ? Number(limit) : 0;
  const order: Supply = {
    kind: "supply",
    from,
    to: port.island,
    market: buy ? { sell, buy, budget } : { sell, budget },
  };
  const bar = barToOrder(game, captain, order);
  const warning =
    buy && (!Number.isSafeInteger(budget) || budget < 1)
      ? W.budgetError
      : bar && whyRefused({ type: "order-captain", id: captain.id, order: order }, bar, game);
  return (
    <>
      <label>
        {SHIPPING.loading}
        <select value={from} onChange={(e) => setFrom(Number(e.currentTarget.value))}>
          {!source && (
            <option value={from} disabled>
              {W.lost}
            </option>
          )}
          {sources.map((s) => (
            <option key={s.island} value={s.island}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div class="market-legs">
        <div>
          <label>
            {W.sell}
            <select
              value={sell}
              onChange={(e) => {
                const next = e.currentTarget.value as Good;
                if (next === buy) setBuy("");
                setSell(next);
              }}
            >
              {goods.map((g) => (
                <option key={g} value={g}>
                  {GOODS[g].name} · {W.bid(priceOf(termsFor(game, port), g).sell)}
                </option>
              ))}
            </select>
          </label>
          {source && (
            <div class="market-shelf">
              {W.shelf(source.stores[sell], source.room)}
              <Bar share={source.stores[sell] / source.room} />
            </div>
          )}
        </div>
        <div>
          <label>
            {W.buy}
            <select value={buy} onChange={(e) => setBuy(e.currentTarget.value as Good | "")}>
              <option value="">{SHIPPING.noPickup}</option>
              {goods
                .filter((g) => g !== sell)
                .map((g) => (
                  <option key={g} value={g}>
                    {GOODS[g].name} · {W.ask(priceOf(termsFor(game, port), g).buy)}
                  </option>
                ))}
            </select>
          </label>
          <div class="market-shelf">
            {buy ? W.stock(port.stock[buy]) : W.saleOnly}
            {buy && <Bar share={port.stock[buy] / port.usual[buy]} />}
          </div>
        </div>
      </div>
      {buy && (
        <label class="market-limit">
          {W.budgetLabel}
          <input
            type="number"
            min="1"
            step="1"
            value={limit}
            onInput={(e) => setLimit(e.currentTarget.value)}
          />
        </label>
      )}
      <p>
        {W.repeat} {buy && W.price}
      </p>
      {warning ? (
        <strong role="status">{warning}</strong>
      ) : (
        (captain.order || captain.course) && <em>{SHIPPING.replace}</em>
      )}
      <button
        type="button"
        onClick={() => {
          if (!warning) onAssign(captain.id, order);
        }}
        aria-disabled={!!warning}
      >
        {W.assign}
      </button>
    </>
  );
}
