import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { comfortOf } from "../../app/empire";
import { type Choosable, recordReport } from "../../app/record";
import type { Session } from "../../app/session";
import { listed } from "../../app/words";
import type { PerkId } from "../../content/perks";
import { RECORD } from "../../content/record-words";
import type { Command } from "../../sim/game";
import { perksOf } from "../../sim/sea-memory";
import { resume } from "../../sim/seas/kopekiya-water";
import { Bar } from "../Condition";
import { Key } from "../keys";
import { Modal } from "../Modal";
import { ignoreRepeats, useSettle } from "../settle";

interface Props {
  session: Session;
  order: (command: Command) => void;
  onClose: () => void;
}

/** The player's level, what the next one opens, and the choices that came with those before (T-1206). */
export function PlayerRecord({ session, order, onClose }: Props) {
  const { game } = session;
  const [orders, count] = useReducer((n: number, _: undefined) => n + 1, 0);
  // The world waits while this is open, so nothing changes until something is chosen.
  const report = useMemo(() => recordReport(game), [game, orders]);
  const comfort = useMemo(() => comfortOf(game), [game]);
  const { level, share, says, next, waiting, chosen } = report;
  const earned = perksOf(game);
  const papers = resume(game);
  /** The one whose button has been pressed once. The next press on it is for good. */
  const [armed, arm] = useState<PerkId | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (orders)
      (panel.current?.querySelector<HTMLElement>("[data-first]") ?? panel.current)?.focus();
  }, [orders]);
  const { settle, ignoreSoon } = useSettle();
  const press = (perk: Choosable) => {
    // Either way, the second half of a double click isn't an answer.
    settle();
    if (armed !== perk.id) {
      arm(perk.id);
      return;
    }
    arm(null);
    order({ type: "perk", id: perk.id });
    count(undefined);
    session.tell(RECORD.done(perk.name));
  };
  const pair = waiting.flatMap(({ of }) => (of.some((p) => p.id === armed) ? of : []));
  const [is, other] = [pair.find((p) => p.id === armed), pair.find((p) => p.id !== armed)];
  const longest = waiting
    .flatMap(({ of: [a, b] }) => (a && b ? [RECORD.again(a.name, b.name)] : []))
    .reduce((long, line) => (line.length > long.length ? line : long), "");
  const title = next ? RECORD.next(next.level) : RECORD.last;
  return (
    <Modal label={RECORD.title} class="record" onClose={onClose}>
      <header>
        <h2>{RECORD.title}</h2>
        <p data-testid="record-level">
          <strong>{level}</strong>. {says}.
        </p>
        <button type="button" class="primary" onClick={onClose}>
          {RECORD.close} <Key of="I" />
        </button>
        <div class="to-next" aria-hidden="true">
          <Bar share={share} />
        </div>
        <div class="saying">
          <p class="said" role="status" data-testid="said">
            {is && other ? RECORD.again(is.name, other.name) : session.aside}
          </p>
          {/* Room for the longest of them, or pressing a button would move it from under the mouse. */}
          <p class="said room" aria-hidden="true">
            {longest}
          </p>
        </div>
      </header>
      {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
      <div
        class="more"
        role="group"
        aria-label={RECORD.about}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
        tabIndex={0}
        ref={panel}
        data-first={!waiting.length || undefined}
        onClickCapture={ignoreSoon}
        onKeyDownCapture={ignoreRepeats}
      >
        {waiting.length > 0 && (
          <section aria-label={RECORD.waiting(waiting.length)} data-testid="choices">
            <h3>{RECORD.waiting(waiting.length)}</h3>
            {waiting.map(({ level, of }) => (
              // biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form
              <div
                class="pair"
                role="group"
                aria-label={RECORD.level(level)}
                key={level}
                data-testid={`pair-${level}`}
              >
                <h4>
                  {RECORD.level(level)} <small id={`for-good-${level}`}>{RECORD.forGood}</small>
                </h4>
                {of.map((perk) => (
                  <Perk
                    key={perk.id}
                    perk={perk}
                    first={perk === waiting[0]?.of[0]}
                    armed={armed === perk.id}
                    about={`for-good-${level}`}
                    onPress={() => press(perk)}
                    onLeave={() => arm((now) => (now === perk.id ? null : now))}
                  />
                ))}
              </div>
            ))}
          </section>
        )}
        <section aria-label={title} data-testid="next">
          <h3>{title}</h3>
          {next ? (
            <dl>
              {next.opens.map(({ kind, names }) => (
                <div key={kind}>
                  <dt>{kind}</dt>
                  <dd>{listed(names)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>{RECORD.top}</p>
          )}
        </section>
        <section aria-label={RECORD.held}>
          <h3>{RECORD.held}</h3>
          <p class={comfort.isOver ? "alarm" : ""} data-testid="comfort">
            {comfort.says}
          </p>
        </section>
        <section aria-label={RECORD.chosen} data-testid="chosen">
          <h3>{RECORD.chosen}</h3>
          {papers && <p>{papers}</p>}
          {!earned.length && chosen.length === 0 ? (
            <p>{RECORD.noneChosen}</p>
          ) : (
            <ul>
              {earned.map((perk) => (
                <li key={perk.name}>
                  <strong>{perk.name}</strong> {perk.does}
                </li>
              ))}
              {chosen.map(({ id, level, name, does }) => (
                <li key={id}>
                  <strong>{name}</strong> <small>{RECORD.level(level)}</small> {does}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  );
}

interface PerkProps {
  perk: Choosable;
  first: boolean;
  /** Whether its button has been pressed once already. */
  armed: boolean;
  /** The id of whatever says that it is for good. */
  about: string;
  onPress: () => void;
  /** The keyboard, or the mouse, has gone to something else. */
  onLeave: () => void;
}

/** One of a pair. Its one button is pressed twice: once to say which, and once to say so again. */
function Perk({ perk, first, armed, about, onPress, onLeave }: PerkProps) {
  const { id, name, does, remark } = perk;
  const says = armed ? RECORD.sure : RECORD.choose;
  return (
    <div class="perk" data-armed={armed || undefined}>
      <strong>{name}</strong>
      <p id={`does-${id}`}>{does}</p>
      <p class="remark">{remark}</p>
      <button
        type="button"
        aria-label={RECORD.button(says, name)}
        data-first={first || undefined}
        aria-describedby={`does-${id} ${about}`}
        onClick={onPress}
        onBlur={onLeave}
      >
        {says}
      </button>
    </div>
  );
}
