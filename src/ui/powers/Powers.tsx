import { useMemo, useReducer, useRef, useState } from "preact/hooks";
import {
  envoyFrom,
  giftsFor,
  lettersTo,
  mindedBy,
  type PowerReport,
  reportOn,
  type Envoy as Waiting,
  warWords,
} from "../../app/powers";
import type { Session } from "../../app/session";
import { DEALING, POWER_WORDS, RUMOURS } from "../../content/power-words";
import { POWER_IDS, type PowerId, VIEW } from "../../content/powers";
import { DETAILS } from "../../content/text";
import type { Command } from "../../sim/game";
import { powerOf } from "../../sim/powers";
import { dayOf, type Game, type Power as Rival } from "../../sim/state";
import { Choice } from "../Choice";
import { Tabs } from "../empire/Tabs";
import { narration } from "../inherent-vice";
import { Key, Says } from "../keys";
import { Listbox } from "../Listbox";
import { Modal } from "../Modal";
import { useSettle } from "../settle";
import { Twice } from "../Twice";
import { Envoy } from "./Envoy";
import { Sign } from "./Sign";

interface Props {
  session: Session;
  order: (command: Command) => void;
  onClose: () => void;
}

const PAGES = ["powers", "news"] as const;
type PageId = (typeof PAGES)[number];

/** The four other powers, what there is between each of them and the player, and what they have been doing. */
export function Powers({ session, order, onClose }: Props) {
  const { game } = session;
  // Whoever is waiting for an answer is what this was opened for.
  const [picked, pick] = useState<PowerId>(
    () => (game.powers.find((p) => p.wants) ?? (game.powers[0] as Rival)).id,
  );
  const [page, setPage] = useState<PageId>("powers");
  const [orders, count] = useReducer((n: number, _: undefined) => n + 1, 0);
  // The world waits while this is open, so nothing changes until an order does.
  const reports = useMemo(
    () => POWER_IDS.map((id) => reportOn(game, id, session.deeds)),
    [game, orders],
  );
  const at = reports.find((r) => r.id === picked) as PowerReport;
  const act = (command: Command) => {
    order(command);
    count(undefined);
  };
  return (
    <Modal label={POWER_WORDS.title} class="powers" onClose={onClose}>
      <header>
        <h2>{POWER_WORDS.title}</h2>
        <p data-testid="coin-left">{POWER_WORDS.coin(game.coin)}</p>
        <button type="button" class="primary" onClick={onClose}>
          {POWER_WORDS.close} <Key of="O" />
        </button>
      </header>
      <Tabs
        tabs={PAGES.map((id) => ({ id, name: POWER_WORDS.pages[id] }))}
        at={page}
        onPick={setPage}
      />
      {page === "news" ? (
        <News session={session} />
      ) : (
        <div class="both" role="tabpanel" aria-label={POWER_WORDS.pages.powers}>
          <Listbox
            label={POWER_WORDS.title}
            groups={[
              {
                options: reports.map((report) => ({
                  id: report.id,
                  testId: `power-${report.id}`,
                  children: <PowerLine report={report} />,
                })),
              },
            ]}
            picked={picked}
            first
            onPick={pick}
          />
          <Power
            key={picked}
            game={game}
            report={at}
            said={session.aside ?? POWER_WORDS.about}
            orders={orders}
            act={act}
          />
        </div>
      )}
    </Modal>
  );
}

/** A power in the list: how things stand, and how it looks next to the player. */
function PowerLine({ report }: { report: PowerReport }) {
  const { id, name, gone, kind, terms, thinks, might, waiting } = report;
  return (
    <>
      <strong>
        <Sign of={id} /> {name}
      </strong>
      {gone ? (
        <small>{POWER_WORDS.gone}</small>
      ) : (
        <>
          <small class={kind === "war" ? "alarm" : ""}>
            <b>{terms}</b>
            {thinks && `. ${thinks}`}
          </small>
          <small>{might}</small>
          {waiting && <small class="alarm">{POWER_WORDS.waiting}</small>}
        </>
      )}
    </>
  );
}

interface PowerProps {
  game: Game;
  report: PowerReport;
  said: string;
  /** How many orders have been given here, any of which can have changed what is offered. */
  orders: number;
  act: (command: Command) => void;
}

function Power({ game, report, said, orders, act }: PowerProps) {
  const { id, name, about, gone, wars, paper, holds, yours, might } = report;
  const panel = useRef<HTMLDivElement>(null);
  const envoy = useMemo((): Waiting | null => {
    const { wants } = powerOf(game, id);
    return wants && envoyFrom(game, id, wants);
  }, [game, id, orders]);
  const { settle, ignoreSoon } = useSettle();
  return (
    // biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form
    <div
      class="more"
      role="group"
      aria-label={DETAILS}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
      tabIndex={0}
      ref={panel}
      data-testid="power"
      onClickCapture={ignoreSoon}
    >
      <p class="said" role="status" data-testid="said">
        <Says text={said} />
      </p>
      {envoy && (
        <Envoy
          envoy={envoy}
          onAnswer={(yes) => {
            // The buttons go once there is nobody to answer, and take the keyboard's place with them.
            panel.current?.focus();
            settle();
            act({ type: "answer", to: id, yes });
          }}
        />
      )}
      <section aria-label={name}>
        <h3>{name}</h3>
        <p>
          {about} {gone && POWER_WORDS.goneAbout}
        </p>
        {!gone && (
          <dl>
            <dt>{POWER_WORDS.paper}</dt>
            <dd data-testid="paper">{paper.join(" ")}</dd>
            <dt>{POWER_WORDS.holds}</dt>
            <dd data-testid="holds">
              {holds}. {yours}
            </dd>
            <dt>{POWER_WORDS.strength}</dt>
            <dd data-testid="might">{might}</dd>
            <dt>{POWER_WORDS.wars}</dt>
            <dd data-testid="wars">{wars}</dd>
          </dl>
        )}
        {!gone && report.kind !== "unaware" && <View report={report} />}
      </section>
      {!gone &&
        (report.kind === "unaware" ? (
          <div class="choices">
            <Choice
              name={DEALING.introduce}
              says={DEALING.introduction}
              can={true}
              onChoose={() => {
                panel.current?.focus();
                act({ type: "introduce", to: id });
              }}
            />
          </div>
        ) : (
          <Dealings game={game} id={id} orders={orders} act={act} onWar={settle} />
        ))}
    </div>
  );
}

/** What they think of the player, on a scale, and where that came from. */
function View({ report: { view, thinks, reasons, crowd } }: { report: PowerReport }) {
  const at = ((view + VIEW.most) / (2 * VIEW.most)) * 100;
  return (
    <>
      <h4>{POWER_WORDS.view}</h4>
      <p data-testid="view">
        <strong>{thinks}</strong>: {POWER_WORDS.outOf(view)}
      </p>
      <div class="bar opinion" data-bad={view < 0}>
        <div class="filled" style={{ width: `${at}%` }} />
        <i />
      </div>
      <table class="forces" aria-label={POWER_WORDS.why} data-testid="why">
        <tbody>
          {reasons.map(({ label, by }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td class={by < 0 ? "alarm" : ""}>{POWER_WORDS.signed(by)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {crowd && <p data-testid="crowd">{crowd}</p>}
    </>
  );
}

interface DealingsProps {
  game: Game;
  id: PowerId;
  orders: number;
  act: (command: Command) => void;
  onWar: () => void;
}

/** Everything that can be done about them, each with what it comes to and what they would say. */
function Dealings({ game, id, orders, act, onWar }: DealingsProps) {
  const { gifts, minded, letters, war, atWar } = useMemo(
    () => ({
      gifts: giftsFor(game, id),
      minded: mindedBy(game, id),
      letters: lettersTo(game, id),
      war: warWords(game, id),
      atWar: powerOf(game, id).terms.kind === "war",
    }),
    [game, id, orders],
  );
  return (
    <section aria-label={DEALING.title}>
      <h3>{DEALING.title}</h3>
      <h4>{DEALING.gifts}</h4>
      <div class="choices gifts">
        {gifts.map(({ coin, name, says, can }) => (
          <Choice
            key={coin}
            name={name}
            says={says}
            can={can}
            onChoose={() => act({ type: "gift", to: id, coin })}
          />
        ))}
      </div>
      {minded && <p class="minded">{minded}</p>}
      <h4>{DEALING.letters}</h4>
      <div class="choices">
        {letters.map(({ what, name, says, can }) => (
          <Choice
            key={what}
            name={name}
            says={says}
            can={can}
            onChoose={() => act({ type: "propose", to: id, what })}
          />
        ))}
      </div>
      <Twice
        name={DEALING.war}
        about={war}
        keep={DEALING.warKeep}
        sure={DEALING.warSure}
        onSure={() => {
          onWar();
          act({ type: "declare", on: id });
        }}
      >
        {(ask) => (
          <Choice
            name={DEALING.war}
            kind="harm"
            {...(atWar ? { says: DEALING.warAlready } : {})}
            can={!atWar}
            onChoose={ask}
          />
        )}
      </Twice>
    </section>
  );
}

/** What has been heard of all of them since the game was opened, newest first. */
function News({ session: { heard } }: { session: Session }) {
  return (
    <div
      class="heard"
      role="tabpanel"
      aria-label={POWER_WORDS.pages.news}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
      tabIndex={0}
    >
      <p>{heard.length > 0 ? RUMOURS.about : RUMOURS.none}</p>
      <ol>
        {heard.map(({ tick, text, of }, i) => (
          <li key={heard.length - i} data-testid="heard">
            <b>{RUMOURS.day(dayOf({ tick }))}</b>
            <span>
              {of.map((id) => (
                <Sign key={id} of={id} />
              ))}
            </span>
            <p>{narration(text)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
