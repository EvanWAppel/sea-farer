import { useState } from "preact/hooks";
import { comfortOf, empireReport, type IslandReport, type RegionReport } from "../../app/empire";
import { asPercent } from "../../app/orders";
import { shortOf } from "../../app/powers";
import { fleetOf } from "../../app/ships";
import { ON_ISLAND } from "../../content/captain-words";
import { EMPIRE, STAGE_WORDS, WORST } from "../../content/empire-words";
import { FLEET_WORDS, YARD } from "../../content/fleet-words";
import { HULLS } from "../../content/hulls";
import { ATTACK } from "../../content/power-words";
import { DETAILS } from "../../content/text";
import type { Game } from "../../sim/game";
import { Key } from "../keys";
import { Listbox } from "../Listbox";
import { Modal } from "../Modal";
import { Network } from "../Network";
import type { Section } from "../port/section";
import { useScrolls } from "../scrolls";
import { Stability } from "./Stability";

interface Props extends Section {
  onShow: (islands: number[]) => void;
  onClose: () => void;
}

/** Every island held, worst first, with all there is to know about the one picked, and the regions. */
export function Empire({ game, order, onShow, onClose }: Props) {
  // Forecast again only after an order, keeping the same island picked if its rank changes.
  const [{ islands, regions, control, bill, machine }, report] = useState(() => empireReport(game));
  const [comfort] = useState(() => comfortOf(game));
  const [picked, pick] = useState(0);
  const at = islands[picked];
  const issue: Section["order"] = (command) => {
    order(command);
    const next = empireReport(game);
    report(next);
    pick(
      Math.max(
        0,
        next.islands.findIndex((i) => i.island === at?.island),
      ),
    );
  };
  const first = useScrolls<HTMLUListElement>();
  const { length } = islands;
  return (
    <Modal label={EMPIRE.title} class="empire" onClose={onClose}>
      <header>
        <h2>{EMPIRE.title}</h2>
        <p>
          {length > 0 ? `${EMPIRE.count(length)} ${EMPIRE.waits}` : EMPIRE.none}
          {game.laidUp.length > 0 && ` ${FLEET_WORDS.count(game.laidUp.length)}`}
          {length > 0 && (
            <span class={comfort.isOver ? "comfort alarm" : "comfort"} data-testid="comfort">
              {comfort.says}
            </span>
          )}
        </p>
        <button type="button" class="primary" data-first={!at || undefined} onClick={onClose}>
          {EMPIRE.close} <Key of="T" />
        </button>
      </header>
      {at ? (
        <Listbox
          label={EMPIRE.title}
          groups={[
            {
              options: islands.map((island, i) => ({
                id: i,
                testId: "island",
                children: <IslandLine island={island} />,
              })),
            },
          ]}
          picked={picked}
          first
          onPick={pick}
        />
      ) : (
        <ul class="first" aria-label={EMPIRE.title} ref={first}>
          {EMPIRE.first.map((way) => (
            <li key={way}>{way}</li>
          ))}
        </ul>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
      <div
        class="more"
        role="group"
        aria-label={DETAILS}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
        tabIndex={0}
      >
        {at && <Island key={at.island} report={at} onShow={() => onShow([at.island])} />}
        {at && <Network key={at.island} game={game} island={at.island} order={issue} />}
        {at && <Network game={game} island={game.home} order={issue} />}
        <Fleet game={game} onShow={(island) => onShow([island])} />
        <Regions regions={regions} says={[control, bill, machine]} />
      </div>
    </Modal>
  );
}

/** An island in the list: how it stands, and the worst of what is wrong with it. */
function IslandLine({ island }: { island: IslandReport }) {
  const { name, stability, stage, leaving, worst } = island;
  return (
    <>
      <strong>{name}</strong>
      <span class="stage" data-stage={stage}>
        {STAGE_WORDS[stage]} <b>{Math.round(stability)}</b>
      </span>
      <Stability at={stability} stage={stage} />
      <small>{worst?.says ?? WORST.none}</small>
      {leaving && <small class="left">{leaving}</small>}
    </>
  );
}

/** Ships laid up anywhere: where each is, what state it is in, and when it can be had. */
function Fleet({ game, onShow }: { game: Game; onShow: (island: number) => void }) {
  const ships = fleetOf(game);
  return (
    <section aria-label={FLEET_WORDS.title} data-testid="fleet">
      <h3>{FLEET_WORDS.title}</h3>
      <p>{FLEET_WORDS.sailing(game.called, HULLS[game.ship.kind].name)}</p>
      {ships.length === 0 ? (
        <p>{FLEET_WORDS.none}</p>
      ) : (
        <ul class="fleet">
          {ships.map(({ which, called, hull, place, island, standing, condition, aboard }) => (
            <li key={which}>
              <strong>{called}</strong>
              <span>{FLEET_WORDS.at(HULLS[hull].name, place)}</span>
              <small>
                {standing}. {condition} {YARD.aboard}: {aboard.toLowerCase()}.
              </small>
              <button
                type="button"
                aria-label={`${FLEET_WORDS.show}: ${called}`}
                onClick={() => onShow(island)}
              >
                {FLEET_WORDS.show}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Island({ report, onShow }: { report: IslandReport; onShow: () => void }) {
  const { name, region, forces, net, raid, workshop } = report;
  return (
    <section aria-label={name} data-testid="picked">
      <h3>
        {name}
        <em>{region}</em>
      </h3>
      <dl>
        {raid && (
          <>
            <dt class="alarm">{raid.by ? ATTACK.title(shortOf(raid.by)) : EMPIRE.raid}</dt>
            <dd class="alarm" data-testid="raid">
              {EMPIRE.raidIn(raid.days)}.{" "}
              {EMPIRE.raidOdds(raid.strength, raid.defence, asPercent(raid.odds))}
              {raid.patrol > 0 && `. ${ON_ISLAND.counted(raid.patrol)}`}
            </dd>
          </>
        )}
        <dt>{EMPIRE.food}</dt>
        <dd>
          <span class={report.hungry ? "alarm" : ""} data-testid="island-food">
            {report.food}
          </span>
          ; {report.eats}
        </dd>
        <dt>{EMPIRE.hands}</dt>
        <dd>{report.hands}</dd>
        {report.captains.length > 0 && (
          <>
            <dt>{ON_ISLAND.title}</dt>
            <dd data-testid="callers">{report.captains.join(". ")}</dd>
          </>
        )}
        <dt>{EMPIRE.buildings}</dt>
        <dd>{report.buildings}</dd>
        <dt>{EMPIRE.makes}</dt>
        <dd>{report.makes}</dd>
        {workshop && (
          <>
            <dt>{EMPIRE.workshop}</dt>
            <dd>{workshop}</dd>
          </>
        )}
      </dl>
      <h4>{EMPIRE.forces}</h4>
      <table class="forces">
        <tbody>
          {forces.map(({ label, by }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td class={by < 0 ? "alarm" : ""}>{EMPIRE.perDay(by)}</td>
            </tr>
          ))}
          <tr class="net">
            <th scope="row">{EMPIRE.net}</th>
            <td class={net < 0 ? "alarm" : ""}>{EMPIRE.perDay(net)}</td>
          </tr>
        </tbody>
      </table>
      <button type="button" onClick={onShow}>
        {EMPIRE.show}
      </button>
    </section>
  );
}

interface Held {
  regions: readonly RegionReport[];
  /** What to say about all of them. */
  says: readonly (string | null)[];
}

function Regions({ regions, says }: Held) {
  return (
    <section aria-label={EMPIRE.regions}>
      <h3>{EMPIRE.regions}</h3>
      {says.map((line) => line && <p key={line}>{line}</p>)}
      <ul class="regions">
        {regions.map(({ region, name, counted, unrest, home, ours, bonus, office }) => (
          <li key={region} data-ours={ours}>
            <p>
              <strong>{name}</strong>
              <span>{(ours ? EMPIRE.regionOurs : EMPIRE.regionCount)(counted, home)}</span>
            </p>
            <small>
              {(ours ? EMPIRE.regionGives : EMPIRE.regionWould)(bonus.name)}. {bonus.about}
              {unrest > 0 && ` ${EMPIRE.regionUnrest(unrest)}`}
            </small>
            {office && <small data-testid="office">{office}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}
