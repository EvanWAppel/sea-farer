import { useState } from "preact/hooks";
import {
  type Berthed,
  buildBar,
  type Compared,
  canBuild,
  compare,
  fleetHere,
} from "../../app/ships";
import { barWords } from "../../app/trial";
import { WANTED, YARD } from "../../content/fleet-words";
import { HULL_IDS, HULLS, type HullId } from "../../content/hulls";
import { PORT } from "../../content/text";
import { offerFor } from "../../sim/fleet";
import type { LaidUp } from "../../sim/state";
import { Choice } from "../Choice";
import { Listbox } from "../Listbox";
import { Twice } from "../Twice";
import { Needs } from "./Needs";
import type { Section } from "./section";

/** What is picked: a ship laid up, by its place in the list of them all, or a hull to build. */
type Picked = `ship ${number}` | HullId;

const pickOf = ({ which }: Berthed): Picked => `ship ${which}`;

/** What to look at first: a ship that is waiting, or else the biggest there could be, or the next up. */
function firstPick({ game }: Pick<Section, "game">, ships: readonly Berthed[]): Picked {
  const waiting = ships.find((s) => s.how === "kept");
  if (waiting) return pickOf(waiting);
  const next = HULL_IDS[HULL_IDS.indexOf(game.ship.kind) + 1] ?? game.ship.kind;
  return canBuild(game) ?? next;
}

/** Ships laid up in this harbour and hulls that could be built, each next to the ship you have. */
export function Shipyard(at: Section) {
  const { game } = at;
  const ships = fleetHere(game);
  const [picked, pick] = useState<Picked>(() => firstPick(at, ships));
  const ship = ships.find((s) => pickOf(s) === picked);
  return (
    <>
      <Listbox
        label={YARD.title}
        picked={picked}
        onPick={pick}
        groups={[
          {
            name: YARD.laidUp,
            options: ships.map((s) => ({
              id: pickOf(s),
              testId: "berthed",
              children: <BerthedLine ship={s} />,
            })),
          },
          {
            name: YARD.toBuild,
            options: HULL_IDS.map((id) => ({
              id,
              testId: `hull-${id}`,
              children: <HullLine {...at} hull={id} />,
            })),
          },
        ]}
      />
      {ship ? (
        <Laid
          // With one fewer, whatever is in the same place is another ship, and nobody has asked about it.
          key={`${picked} of ${ships.length}`}
          {...at}
          ship={ship}
          // Its place in the list may be another ship's by now.
          onSold={() => pick(firstPick(at, fleetHere(game)))}
        />
      ) : (
        <Plan {...at} hull={picked as HullId} />
      )}
    </>
  );
}

function BerthedLine({ ship: { called, hull, standing, condition } }: { ship: Berthed }) {
  return (
    <>
      <strong>{called}</strong>
      <span>{HULLS[hull].name}</span>
      <small>
        {standing}. {condition}
      </small>
    </>
  );
}

function HullLine({ game, hull }: Pick<Section, "game"> & { hull: HullId }) {
  const bar = buildBar(game, hull);
  return (
    <>
      <strong>{HULLS[hull].name}</strong>
      <span>{bar === null ? YARD.enough : ""}</span>
      <small>{WANTED[hull]}</small>
    </>
  );
}

/** A ship that is laid up here, or will be. */
function Laid({ game, order, ship, onSold }: Section & { ship: Berthed; onSold: () => void }) {
  const { which, called, hull, how, standing, condition, aboard, fitted } = ship;
  const laid = game.laidUp[which] as LaidUp;
  const price = offerFor(laid);
  const cantTake = barWords(game, { type: "take-ship", which });
  const cantSell = barWords(game, { type: "sell-ship", which });
  return (
    <section aria-label={called} data-testid="picked">
      <h3>
        {called} <em>{HULLS[hull].name}</em>
      </h3>
      <dl class="facts">
        <dt>{standing}</dt>
        <dd>{condition}</dd>
        <dt>{YARD.aboard}</dt>
        <dd data-testid="aboard">{aboard}</dd>
        <dt>{YARD.fitted}</dt>
        <dd>{fitted}</dd>
      </dl>
      <div class="choices">
        <Choice
          name={YARD.change}
          says={cantTake ?? YARD.changeAbout(game.called)}
          can={cantTake === null}
          onChoose={() => order({ type: "take-ship", which })}
        />
        <Twice
          name={YARD.sell}
          about={YARD.sellAsk}
          keep={YARD.keep}
          sure={YARD.sellSure(price)}
          onSure={() => {
            order({ type: "sell-ship", which });
            onSold();
          }}
        >
          {(ask) => (
            <Choice
              name={YARD.sell}
              says={cantSell ?? YARD.sellAbout(price)}
              can={cantSell === null}
              onChoose={ask}
            />
          )}
        </Twice>
      </div>
      <SideBySide rows={compare(game, laid.ship)} />
      {how === "building" && <p>{YARD.asBuilt}</p>}
    </section>
  );
}

/** A hull that could be built: why anybody would, what it takes, and what is in the way. */
function Plan({ game, order, hull }: Section & { hull: HullId }) {
  const { name, about, needs, days } = HULLS[hull];
  const bar = buildBar(game, hull);
  return (
    <section aria-label={name} data-testid="picked">
      <h3>
        {name} <em>{PORT.days(days)}</em>
      </h3>
      <p>
        <strong>{WANTED[hull]}</strong> {about}
      </p>
      <Needs game={game} needs={needs} />
      <div class="choices one">
        <Choice
          name={YARD.build(name)}
          says={bar ?? YARD.takes(days)}
          can={bar === null}
          onChoose={() => order({ type: "build-ship", hull })}
        />
      </div>
      <SideBySide rows={compare(game, { kind: hull, gear: [] })} />
      <p>{YARD.asBuilt}</p>
    </section>
  );
}

/** Two ships, a line for each thing worth knowing, with the better of the two marked. */
function SideBySide({ rows }: { rows: readonly Compared[] }) {
  return (
    <table class="compare">
      <caption>{YARD.compare}</caption>
      <thead>
        <tr>
          <th />
          <th scope="col">{YARD.yours}</th>
          <th scope="col">{YARD.this}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, yours, theirs, is }) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{yours}</td>
            <td class={is ?? ""}>
              {theirs}
              {is && (
                <>
                  <i aria-hidden="true">{is === "better" ? " ▲" : " ▼"}</i>
                  <span class="unseen"> {YARD[is]}</span>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
