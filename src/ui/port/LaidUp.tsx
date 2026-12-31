import { useState } from "preact/hooks";
import { type Berthed, type Compared, changing, compare, fleetHere } from "../../app/ships";
import { barWords } from "../../app/trial";
import { DRIVES } from "../../content/drives";
import { YARD } from "../../content/fleet-words";
import { HULLS } from "../../content/hulls";
import { SHIPPING } from "../../content/shipping-words";
import { offerFor } from "../../sim/fleet";
import type { LaidUp as Laid } from "../../sim/state";
import { Choice } from "../Choice";
import { Listbox } from "../Listbox";
import { Twice } from "../Twice";
import type { Section } from "./section";

type Yard = Section & { assign: ((which: number) => void) | undefined };

/** What to look at first: a ship that is waiting, or else the first there is. */
const firstPick = (ships: readonly Berthed[]): number | null =>
  (ships.find((s) => s.how === "kept") ?? ships[0])?.which ?? null;

/**
 * Ships laid up in this harbour, or on their way to it, each next to the ship you have, to change
 * to or to sell. Nothing where there are none. Hulls are built from the workshop's queue (T-W06).
 */
export function LaidUp(at: Yard) {
  const { game } = at;
  const ships = fleetHere(game);
  const [picked, pick] = useState<number | null>(() => firstPick(ships));
  if (ships.length === 0) return null;
  // Its place in the list may be another ship's by now, or nobody's.
  const ship = ships.find((s) => s.which === picked) ?? ships[0];
  if (!ship) return null;
  return (
    <section aria-label={YARD.laidUp} class="wide laid-up" data-testid="laid-up">
      <Listbox
        label={YARD.title}
        picked={ship.which}
        onPick={pick}
        groups={[
          {
            name: YARD.laidUp,
            options: ships.map((s) => ({
              id: s.which,
              testId: "berthed",
              children: <BerthedLine ship={s} />,
            })),
          },
        ]}
      />
      <Berth
        // With one fewer, whatever is in the same place is another ship, and nobody has asked about it.
        key={`${ship.which} of ${ships.length}`}
        {...at}
        ship={ship}
        onSold={() => pick(firstPick(fleetHere(game)))}
      />
    </section>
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

/** A ship that is laid up here, or will be. */
function Berth({
  game,
  order,
  ship,
  onSold,
  assign,
}: Yard & { ship: Berthed; onSold: () => void }) {
  const { which, called, hull, standing, condition, aboard, fitted } = ship;
  const laid = game.laidUp[which] as Laid;
  const price = offerFor(laid);
  const change = changing(game, which);
  const cantSell = barWords(game, { type: "sell-ship", which });
  return (
    <section aria-label={called} data-testid="picked">
      <h3>
        {called}{" "}
        <em>
          {HULLS[hull].name} · {DRIVES[laid.ship.drive].name}
        </em>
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
          {...change}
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
        {assign && (
          <Choice name={SHIPPING.assign} can={ship.how === "kept"} onChoose={() => assign(which)} />
        )}
      </div>
      <SideBySide rows={compare(game, laid.ship)} />
    </section>
  );
}

/** Two ships, a line for each thing worth knowing, with the better of the two marked. */
export function SideBySide({ rows }: { rows: readonly Compared[] }) {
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
