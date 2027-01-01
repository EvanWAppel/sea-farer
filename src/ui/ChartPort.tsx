import { contactOn, moodOn, visitHere } from "../app/contact";
import { offersHere } from "../app/empire";
import { officialRegion } from "../app/places";
import { GOOD_IDS, GOODS } from "../content/goods";
import { CHART_PORT as W } from "../content/port-chart";
import { SHIPPING } from "../content/shipping-words";
import { SITE_KINDS } from "../content/sites";
import { hamlet } from "../render/hamlets";
import type { Place } from "../render/place";
import { moor } from "../sim/berth";
import { whereabouts } from "../sim/convoy";
import { builtAt } from "../sim/harbour";
import { depotHere, depotOn, portOn } from "../sim/holdings";
import { dealsIn, priceOf, termsFor } from "../sim/market";
import { openPortHere } from "../sim/port";
import type { Command, Game } from "../sim/state";
import { hasTemple } from "../sim/temples";
import { islandById } from "../sim/world";
import { Bar } from "./Condition";
import { Flotilla } from "./Flotilla";
import { MarketRoute } from "./MarketRoute";
import { Modal } from "./Modal";
import { Network } from "./Network";
import { Picture } from "./port/Picture";
import { WelcomeAshore } from "./Welcome";
import "./chart-port.css";

interface Props {
  game: Game;
  island: number;
  selected: number | null | undefined;
  onSelect: (id: number | null) => void;
  order: (command: Command) => void;
  show: (screen: "port" | "claim" | null) => void;
}

export function ChartPort({ game, island: id, selected, onSelect, order, show }: Props) {
  const island = islandById(game.world, id);
  const depot = depotOn(game, id);
  const port = portOn(game, id);
  const home = id === game.home;
  const here =
    depotHere(game)?.island === id ||
    openPortHere(game)?.island === id ||
    visitHere(game)?.island.id === id;
  const person =
    !game.claims.burned.length && hasTemple(game.world, id)
      ? null
      : depot || here || game.visitedMarkets.includes(id) || game.claims.forced.includes(id)
        ? contactOn(game, id)
        : null;
  const claimable = !depot && offersHere(game).some((o) => o.island === id);
  const sites = [
    ...new Set(
      game.world.sites
        .filter((s) => s.known && s.island === id)
        .map((s) => SITE_KINDS[s.kind].good),
    ),
  ];
  const captain = game.captains.find((c) => c.id === selected);
  const chosen = captain ?? game;
  const close = () => show(null);
  const sail = () => {
    const at = captain ? whereabouts(game, captain) : game.ship;
    const to = moor(island, Math.atan2(at.y - island.y, at.x - island.x), chosen.ship.kind);
    const id = captain?.id ?? null;
    order({ type: "course", id, to, speed: 1 });
    onSelect(id);
    close();
  };
  const place: Place = home
    ? { of: "home", island, harbour: builtAt(game), village: hamlet(game, island) }
    : depot?.holding
      ? { of: "held", island, holding: depot.holding, village: hamlet(game, island) }
      : { of: "port", island, village: hamlet(game, island) };
  return (
    <Modal class="chart-port" label={island.name} onClose={close}>
      <header>
        <div>
          <small>
            {officialRegion(game, island.region)} ·{" "}
            {home ? W.home : depot ? W.owned : port ? W.open : W.shore}
          </small>
          <h2>{island.name}</h2>
        </div>
        <button type="button" data-first onClick={close}>
          {W.close}
        </button>
      </header>
      {(depot || port) && <Picture place={place} label={island.name} />}
      {person && <WelcomeAshore compact person={person} mood={moodOn(game, id)} />}
      <div class="quay">
        <span>
          {sites.length ? [W.supplies, ...sites.map((g) => GOODS[g].name)].join(" · ") : W.noSites}
        </span>
        {(!here || captain) && (
          <button type="button" onClick={sail}>
            {W.sail(chosen.called)}
          </button>
        )}
        {claimable && (
          <button type="button" onClick={() => show("claim")}>
            {W.claim}
          </button>
        )}
        {here && (
          <button type="button" class="primary" onClick={() => show("port")}>
            {W.visit}
          </button>
        )}
      </div>
      {depot ? (
        <>
          <Network game={game} island={id} order={order} />
          <section class="port-stores">
            <h3>
              {SHIPPING.stock} <small>{W.stores(depot.room)}</small>
            </h3>
            <div>
              {GOOD_IDS.map((g) => (
                <div key={g}>
                  <span>{GOODS[g].name}</span>
                  <b>{depot.stores[g]}</b>
                  <Bar share={depot.stores[g] / depot.room} alarm={depot.stores[g] >= depot.room} />
                </div>
              ))}
            </div>
          </section>
          <Flotilla
            game={game}
            selected={selected}
            onSelect={(id) => {
              onSelect(id);
              close();
            }}
            wide
          />
        </>
      ) : port && !game.visitedMarkets.includes(id) ? (
        <p>{W.visitFirst}</p>
      ) : port ? (
        <div class="port-trade">
          <section>
            <h3>
              {W.stock} <small>{W.goodwill(port.goodwill)}</small>
            </h3>
            <table>
              <thead>
                <tr>
                  <th>{W.goods}</th>
                  <th>{W.stock}</th>
                  <th>{W.bids}</th>
                  <th>{W.asks}</th>
                </tr>
              </thead>
              <tbody>
                {GOOD_IDS.filter((g) => dealsIn(port, g)).map((g) => {
                  const price = priceOf(termsFor(game, port), g);
                  return (
                    <tr key={g}>
                      <th>{GOODS[g].name}</th>
                      <td>
                        {port.stock[g]}
                        <Bar share={port.stock[g] / port.usual[g]} />
                      </td>
                      <td>{price.sell}</td>
                      <td>{price.buy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <MarketRoute
            game={game}
            island={id}
            selected={selected}
            onAssign={(id, run) => {
              const c = game.captains.find((c) => c.id === id);
              order({ type: "order-captain", id, order: run });
              if (c?.order?.kind === "supply" && c.order.market === run.market) {
                if (c.course) order({ type: "resume", id });
                onSelect(id);
                close();
              }
            }}
          />
        </div>
      ) : (
        !claimable && <p>{W.anchor}</p>
      )}
    </Modal>
  );
}
