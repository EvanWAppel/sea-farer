import { useState } from "preact/hooks";
import { officialName } from "../app/places";
import { whyNot } from "../app/trial";
import { NETWORK as W } from "../content/network";
import { barToImprove, nextLevel } from "../sim/harbour";
import { depotOn, reachableDepot } from "../sim/holdings";
import { linksFor } from "../sim/network";
import type { Holding } from "../sim/state";
import { Buildings, HomeOffice } from "./empire/Buildings";
import { paper } from "./paper";
import { Needs } from "./port/Needs";
import { Industry } from "./port/Stores";
import type { Section } from "./port/section";
import "./network.css";

function Trade({ game, order, holding }: Section & { holding: Holding }) {
  const { island, link } = holding;
  const [picked, pick] = useState(link);
  const ports = linksFor(game, island);
  const to = ports.find((p) => p.island === picked)?.island ?? ports[0]?.island;
  if (to === undefined) return null;
  return (
    <div class="trade-choice">
      <label>
        {W.with}{" "}
        <select
          aria-label={W.with}
          value={String(to)}
          onChange={(e) => pick(Number(e.currentTarget.value))}
        >
          {ports.map((port, i) => (
            <option key={port.island} value={port.island}>
              {W.port(officialName(game, port.island), port.distance, i === 0)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-disabled={to === link}
        onClick={() => {
          if (to !== link) order({ type: "link", island, to });
        }}
      >
        {link === null ? W.link : W.change}
      </button>
    </div>
  );
}

export function TradePrompt({ game, order }: Section) {
  const h = game.holdings.find((h) => h.link === null);
  if (!h) return null;
  return (
    <aside class="trade-boat paper" style={paper("trade-boat")} data-testid="trade-boat">
      <strong>{W.ask(officialName(game, h.island))}</strong>
      <Trade key={h.island} game={game} order={order} holding={h} />
    </aside>
  );
}

export function Network({ game, order, island }: Section & { island: number }) {
  const depot = depotOn(game, island);
  const [open, setOpen] = useState(false);
  if (!depot) return null;
  const home = island === game.home;
  const next = home && nextLevel(game);
  const bar = home ? barToImprove(game) : null;
  return (
    <section class="network">
      {depot.holding && <Trade game={game} order={order} holding={depot.holding} />}
      {depot.stores === game.stores && (
        <>
          <strong>{W.shared}</strong>
          {reachableDepot(game, island) && (
            <details onToggle={(e) => setOpen(e.currentTarget.open)}>
              <summary>{home ? W.home(officialName(game, island)) : W.improve}</summary>
              {open && (
                <>
                  {next && (
                    <div>
                      <Needs game={game} needs={next.needs} />
                      <button
                        type="button"
                        aria-disabled={!!bar}
                        onClick={() => {
                          if (!bar) order({ type: "improve" });
                        }}
                      >
                        {next.name}
                      </button>
                      {bar && <p>{whyNot("improve", bar)}</p>}
                    </div>
                  )}
                  {depot.holding ? (
                    <Buildings game={game} holding={depot.holding} order={order} />
                  ) : (
                    <HomeOffice game={game} order={order} />
                  )}
                  <Industry game={game} order={order} depot={depot} />
                </>
              )}
            </details>
          )}
        </>
      )}
    </section>
  );
}
