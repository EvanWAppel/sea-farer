import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import {
  type CaptainReport,
  captainReport,
  captainsAllowed,
  type MoodReport,
  payOffWords,
  payroll,
  shipsFor,
} from "../../app/captains";
import type { Session } from "../../app/session";
import { CAPTAIN_WORDS, COMMAND, MOOD_WORDS } from "../../content/captain-words";
import { LOYALTY } from "../../content/captains";
import { EMPIRE } from "../../content/empire-words";
import { DETAILS } from "../../content/text";
import { captainById } from "../../sim/captains";
import type { Command } from "../../sim/game";
import type { Game } from "../../sim/state";
import { Choice } from "../Choice";
import { Key, Says } from "../keys";
import { Listbox } from "../Listbox";
import { Modal } from "../Modal";
import { ignoreRepeats, useSettle } from "../settle";
import { Twice } from "../Twice";
import { CaptainShip } from "./CaptainShip";
import { Offer } from "./Offer";
import { Ordering } from "./Ordering";

interface Props {
  session: Session;
  /** Whom it was opened for, if anybody. */
  at: number | null;
  order: (command: Command) => void;
  onClose: () => void;
}

/** Everybody who sails for the player: how each is, what they are doing, and what to do about it. */
export function Captains({ session, at, order, onClose }: Props) {
  const { game } = session;
  const { captains } = game;
  // Whoever has had an offer is what this was opened for, if nobody else is.
  const [picked, pick] = useState(
    () => at ?? (captains.find((c) => c.offer) ?? captains[0])?.id ?? null,
  );
  const [orders, count] = useReducer((n: number, _: undefined) => n + 1, 0);
  // The world waits while this is open, so nothing changes until an order does.
  const reports = useMemo(() => game.captains.map((c) => captainReport(game, c)), [game, orders]);
  const report = reports.find((r) => r.id === picked) ?? reports[0];
  const act = (command: Command) => {
    order(command);
    count(undefined);
  };
  const panel = useRef<HTMLDivElement>(null);
  const leave = useRef<HTMLButtonElement>(null);
  const { settle, ignoreSoon } = useSettle();
  /** For what takes its own button with it, and perhaps the captain. The keyboard's place falls to the page. */
  const actAndGo = (command: Command) => {
    panel.current?.focus();
    settle();
    act(command);
    if (game.captains.length === 0) leave.current?.focus();
  };
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [report?.id]);
  return (
    <Modal label={CAPTAIN_WORDS.title} class="powers captains" onClose={onClose}>
      {/* With nobody left, the keyboard is on its button. */}
      <header onClickCapture={report ? undefined : ignoreSoon} onKeyDownCapture={ignoreRepeats}>
        <h2>{CAPTAIN_WORDS.title}</h2>
        <p class="retinue">
          <span data-testid="payroll">{CAPTAIN_WORDS.payroll(payroll(game), game.coin)}</span>{" "}
          <span data-testid="allowed">{captainsAllowed(game)}</span>
        </p>
        <button
          type="button"
          class="primary"
          data-first={!report || undefined}
          ref={leave}
          onClick={onClose}
        >
          {CAPTAIN_WORDS.close} <Key of="K" />
        </button>
      </header>
      {report ? (
        <div class="both">
          <Listbox
            label={CAPTAIN_WORDS.title}
            groups={[
              {
                options: reports.map((r) => ({
                  id: r.id,
                  testId: `captain-${r.id}`,
                  children: <CaptainLine report={r} />,
                })),
              },
            ]}
            picked={report.id}
            first
            onPick={pick}
          />
          {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
          <div
            class="more"
            role="group"
            aria-label={DETAILS}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
            tabIndex={0}
            ref={panel}
            data-testid="captain"
            onClickCapture={ignoreSoon}
            onKeyDownCapture={ignoreRepeats}
          >
            <p class="said" role="status" data-testid="said">
              <Says text={session.aside ?? CAPTAIN_WORDS.about} />
            </p>
            <Captain
              key={report.id}
              game={game}
              report={report}
              orders={orders}
              act={act}
              actAndGo={actAndGo}
              settle={settle}
            />
          </div>
        </div>
      ) : (
        <div class="how">
          {session.aside && (
            <p class="said" role="status">
              <Says text={session.aside} />
            </p>
          )}
          <p>{CAPTAIN_WORDS.none}</p>
          <ul>
            {CAPTAIN_WORDS.how.map((way) => (
              <li key={way}>{way}</li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function CaptainLine({ report }: { report: CaptainReport }) {
  const { name, mood, where, order, offer } = report;
  return (
    <>
      <strong>{name}</strong>
      <small class="commanded-ship">{report.ship}</small>
      <small>{order}</small>
      <small>{where}</small>
      <small class={mood.is === "content" ? "" : "alarm"}>
        <b>{mood.name}</b>
      </small>
      {offer && <small class="alarm">{offer.waits}</small>}
    </>
  );
}

interface CaptainProps {
  game: Game;
  report: CaptainReport;
  /** How many orders have been given here, any of which can have changed what is offered. */
  orders: number;
  act: (command: Command) => void;
  /** The same, for what takes its own button with it. */
  actAndGo: (command: Command) => void;
  settle: () => void;
}

function Captain({ game, report, orders, act, actAndGo, settle }: CaptainProps) {
  const { id, name, habit, about, good, bad, mood, offer } = report;
  const captain = captainById(game, id);
  const facts = [
    [CAPTAIN_WORDS.where, report.where],
    [CAPTAIN_WORDS.order, report.order],
    [CAPTAIN_WORDS.ship, `${report.ship}. ${report.condition}`],
    [CAPTAIN_WORDS.crew, report.crew],
    [CAPTAIN_WORDS.fitted, report.fitted],
    [CAPTAIN_WORDS.aboard, report.aboard],
  ] as const;
  return (
    <>
      {offer && (
        <Offer offer={offer} others={0} onMatch={() => actAndGo({ type: "match-offer", id })} />
      )}
      <section aria-label={name} class="captain-profile">
        <h3>
          <CaptainShip captain={captain} />
          <span>
            {name}
            <small>{habit}</small>
          </span>
        </h3>
        <p>{about}</p>
        <div class="habit">
          <span>{CAPTAIN_WORDS.good(good)}</span>
          <span>{CAPTAIN_WORDS.bad(bad)}</span>
        </div>
        <dl>
          {facts.map(([label, says]) => (
            <Fact key={label} label={label} says={says} />
          ))}
          <dt>{CAPTAIN_WORDS.pay}</dt>
          <dd data-testid="pay">
            {report.wage}. <span class={report.late ? "alarm" : ""}>{report.owed}</span>
          </dd>
        </dl>
        <Mood mood={mood} />
      </section>
      <Ordering
        game={game}
        captain={captain}
        orders={orders}
        onOrder={(order) => act({ type: "order-captain", id, order })}
        settle={settle}
      />
      <TheirShip game={game} id={id} name={name} orders={orders} act={actAndGo} settle={settle} />
    </>
  );
}

const Fact = ({ label, says }: { label: string; says: string }) => (
  <>
    <dt>{label}</dt>
    <dd data-testid={`fact-${label.toLowerCase()}`}>{says}</dd>
  </>
);

/** What they think of the player, on a scale, and what is moving it. */
function Mood({ mood }: { mood: MoodReport }) {
  return (
    <>
      <div class="mood-line">
        <h4>{CAPTAIN_WORDS.mood}</h4>
        <p data-testid="mood">
          <strong>{mood.name}</strong>: {MOOD_WORDS.scale(mood.at)}
        </p>
      </div>
      <div class="bar" data-bad={mood.is !== "content"}>
        <div class="filled" style={{ width: `${(mood.at / LOYALTY.most) * 100}%` }} />
      </div>
      {mood.reasons.length > 0 && (
        <table class="forces" aria-label={MOOD_WORDS.why} data-testid="why">
          <tbody>
            {mood.reasons.map(({ label, by }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td class={by < 0 ? "alarm" : ""}>{EMPIRE.perDay(by)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {mood.until && <p class="alarm">{mood.until}</p>}
    </>
  );
}

interface TheirShipProps {
  game: Game;
  id: number;
  name: string;
  orders: number;
  act: (command: Command) => void;
  settle: () => void;
}

/** Another ship for them, or none. What can't be taken back is asked twice. */
function TheirShip({ game, id, name, orders, act, settle }: TheirShipProps) {
  const { ships, bar, off } = useMemo(() => {
    const captain = captainById(game, id);
    return { ...shipsFor(game, captain), off: payOffWords(game, captain) };
  }, [game, id, orders]);
  return (
    <section aria-label={COMMAND.title}>
      <h3>{COMMAND.title}</h3>
      {bar && <p>{bar}</p>}
      <div class="choices one">
        {ships.map((ship) => {
          const { which, called, smaller } = ship;
          const says = ship.bar ? `${ship.bar} ${ship.says}` : ship.says;
          const move = () => act({ type: "promote", id, which });
          const choice = (onChoose: () => void) => (
            <Choice
              name={ship.name}
              says={says}
              can={ship.bar === null}
              onChoose={() => {
                settle();
                onChoose();
              }}
            />
          );
          return smaller ? (
            <Twice
              key={called}
              name={ship.name}
              about={COMMAND.smallerAsk(name, called)}
              keep={COMMAND.smallerKeep}
              sure={COMMAND.smallerSure}
              onSure={move}
            >
              {choice}
            </Twice>
          ) : (
            <div key={called}>{choice(move)}</div>
          );
        })}
        <Twice
          name={COMMAND.payOff}
          about={`${COMMAND.payOffAsk(name)} ${off.says}`}
          keep={COMMAND.payOffKeep}
          sure={COMMAND.payOffSure}
          onSure={() => act({ type: "pay-off", id })}
        >
          {(ask) => (
            <Choice
              name={COMMAND.payOff}
              says={off.bar ?? off.says}
              can={off.bar === null}
              onChoose={() => {
                settle();
                ask();
              }}
            />
          )}
        </Twice>
      </div>
    </section>
  );
}
