import { useState } from "preact/hooks";
import type { Assignment } from "../../app/shipping";
import {
  doingWords,
  fittingDoes,
  haveWords,
  ownFigures,
  type SlotReport,
  slotsOf,
} from "../../app/ships";
import { barWords } from "../../app/trial";
import { CROSSINGS, crossingWords } from "../../content/crossings";
import { DRIVES } from "../../content/drives";
import { FITTINGS } from "../../content/fittings";
import { FITTING, REFIT } from "../../content/fleet-words";
import type { Gear } from "../../content/goods";
import { HULLS } from "../../content/hulls";
import { SHIPPING } from "../../content/shipping-words";
import { outcome } from "../../sim/deeps";
import { atHome } from "../../sim/port";
import { fitness } from "../../sim/waterway";
import { CrewStanding } from "../CrewStanding";
import { Press } from "../Press";
import { Chandler } from "./Chandler";
import { Dues } from "./Dues";
import { LaidUp } from "./LaidUp";
import { Shipping } from "./Shipping";
import type { Section } from "./section";

/** The ship you have: its state, how it sails, what is fitted to it, and the ships laid up here. */
export function ShipPage(at: Section) {
  const { game } = at;
  const [shipping, open] = useState<Assignment | null>(null);
  const home = atHome(game);
  const first = game.captains[0];
  return (
    <>
      <div>
        <Chandler {...at}>
          <ShipName game={game} />
        </Chandler>
        {home && first && (
          <button type="button" onClick={() => open({ id: first.id })}>
            {SHIPPING.title}
          </button>
        )}
        <Dues {...at} />
        <dl class="figures" data-testid="figures">
          {ownFigures(game).map(({ name, says }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{says}</dd>
            </div>
          ))}
        </dl>
        <details>
          <summary>{CROSSINGS.range}</summary>
          <p>{CROSSINGS.direction}</p>
          <ul>
            {CROSSINGS.ratings.map((n) => (
              <li key={n}>
                {CROSSINGS.needs(n)}{" "}
                {crossingWords(outcome(n - fitness(game.ship), false), n - fitness(game.ship))}
              </li>
            ))}
          </ul>
        </details>
        <Drive game={game} />
        <CrewStanding ship={game.ship} />
      </div>
      <Fittings {...at} />
      <LaidUp {...at} assign={home ? (which) => open({ which }) : undefined} />
      {shipping && <Shipping {...at} initial={shipping} close={() => open(null)} />}
    </>
  );
}

/** What drives the ship, and where it could have something else put in. */
function Drive({ game }: Pick<Section, "game">) {
  const { name, about } = DRIVES[game.ship.drive];
  return (
    <section aria-label={REFIT.title} data-testid="drive">
      <h3>{REFIT.title}</h3>
      <p>{REFIT.now(name, about)}</p>
      <p>{REFIT.elsewhere}</p>
    </section>
  );
}

/** Every kind of place aboard, with what is in it and what is waiting in the locker. */
function Fittings(at: Section) {
  const { game } = at;
  const slots = slotsOf(game);
  return (
    <section aria-label={FITTING.title} class="fittings">
      <h3>{FITTING.title}</h3>
      {slots.every(({ items }) => items.length === 0) && <p>{FITTING.empty}</p>}
      {slots.map((report) => (
        <Places key={report.slot} {...at} report={report} />
      ))}
    </section>
  );
}

function Places({ report, ...at }: Section & { report: SlotReport }) {
  const { slot, name, filled, items } = report;
  return (
    <section aria-label={name} data-testid={`slot-${slot}`}>
      <h4>
        {name} <em>{filled}</em>
      </h4>
      <ul class="recipes">
        {items.map((item) => (
          <Item key={item.id} {...at} {...item} />
        ))}
      </ul>
    </section>
  );
}

type ItemProps = Section & { id: Gear; aboard: number; locker: number };

/** One fitting, aboard, in the locker or both. Both buttons stay, so the keyboard keeps its place. */
function Item({ game, order, id, aboard, locker }: ItemProps) {
  const { name, about } = FITTINGS[id];
  const does = doingWords(fittingDoes(id, game.ship.kind));
  const bars = {
    fit: locker > 0 ? barWords(game, { type: "fit", gear: id }) : null,
    unfit: aboard > 0 ? barWords(game, { type: "unfit", gear: id }) : null,
  };
  return (
    <li data-testid={`fitting-${id}`}>
      <div>
        <strong>{name}</strong> <em>{haveWords(game, id)}</em>
        <p>
          {about} {does}
        </p>
        {(bars.fit ?? bars.unfit) && <p class="bar-to">{bars.fit ?? bars.unfit}</p>}
      </div>
      <span class="ways">
        <Press
          label={`${FITTING.fit}: ${name}`}
          can={locker > 0 && bars.fit === null}
          onPress={() => order({ type: "fit", gear: id })}
        >
          {FITTING.fit}
        </Press>
        <Press
          label={`${FITTING.takeOff}: ${name}`}
          can={aboard > 0 && bars.unfit === null}
          onPress={() => order({ type: "unfit", gear: id })}
        >
          {FITTING.takeOff}
        </Press>
      </span>
    </li>
  );
}

/** What the ship you have is called, and what it is. */
function ShipName({ game }: Pick<Section, "game">) {
  const { name, about } = HULLS[game.ship.kind];
  return (
    <p class="called">
      <strong>{game.called}</strong>, {name.toLowerCase()}. <em>{about}</em>
    </p>
  );
}
