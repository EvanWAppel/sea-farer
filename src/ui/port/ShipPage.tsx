import {
  doingWords,
  fittingDoes,
  haveWords,
  ownFigures,
  refitsHere,
  type SlotReport,
  slotsOf,
} from "../../app/ships";
import { barWords } from "../../app/trial";
import { DRIVES } from "../../content/drives";
import { FITTINGS } from "../../content/fittings";
import { FITTING, REFIT } from "../../content/fleet-words";
import type { Gear } from "../../content/goods";
import { HULLS } from "../../content/hulls";
import { Press } from "../Press";
import { Chandler } from "./Chandler";
import { Dues } from "./Dues";
import { LaidUp } from "./LaidUp";
import { Needs } from "./Needs";
import type { Section } from "./section";

/** The ship you have: its state, how it sails, what is fitted to it, and the ships laid up here. */
export function ShipPage(at: Section) {
  const { game } = at;
  return (
    <>
      <div>
        <Chandler {...at}>
          <ShipName game={game} />
        </Chandler>
        <Dues {...at} />
        <dl class="figures" data-testid="figures">
          {ownFigures(game).map(({ name, says }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{says}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <Fittings {...at} />
        <Refits {...at} />
      </div>
      <LaidUp {...at} />
    </>
  );
}

/** What drives the ship, and everything that could instead. The workshop's screen will do this better. */
function Refits({ game, order }: Section) {
  const refits = refitsHere(game);
  const { name, about } = DRIVES[game.ship.drive];
  return (
    <section aria-label={REFIT.title} class="fittings">
      <h3>{REFIT.title}</h3>
      <p>{REFIT.now(name, about)}</p>
      <ul class="recipes">
        {refits.map(({ drive, name, about, needs, takes, bar }) => (
          <li key={drive} data-testid={`refit-${drive}`}>
            <div>
              <strong>{name}</strong>
              <p>{about}</p>
              <Needs game={game} needs={needs} />
              <p>{takes}</p>
              {bar && <p class="bar-to">{bar}</p>}
            </div>
            <Press
              label={`${REFIT.order}: ${name}`}
              can={bar === null}
              onPress={() => order({ type: "refit", drive })}
            >
              {REFIT.order}
            </Press>
          </li>
        ))}
      </ul>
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
