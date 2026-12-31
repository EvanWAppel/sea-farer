import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { type Drop, queueDrop } from "../../app/queue-drag";
import { type Bench, benchHere, type Row } from "../../app/workshop";
import { QUEUE_WORDS } from "../../content/levels";
import { depotHere } from "../../sim/holdings";
import type { Job } from "../../sim/state";
import { Bar } from "../Condition";
import { Press } from "../Press";
import { Twice } from "../Twice";
import type { Props } from "./Workshop";

/** A row's place in the queue as its buttons say it: the first thing on the queue is item 1. */
const placeOf = (row: Row): number => row.which + 1;

/** A button on a row of the queue, by the place of its item and what it does, or the heading. */
type Place = { which: number; act: "up" | "down" | "off" | "abandon" } | "top";

/**
 * The queue of the place the ship is at (T-W06): how much of its room is taken, what is in hand and
 * for how long, and what waits behind it, to be moved up or down or taken off again.
 */
export function Queue({ game, order, say }: Props) {
  const bench = benchHere(game);
  const box = useRef<HTMLElement>(null);
  /** Where the keyboard is to be once the queue has been drawn again. */
  const next = useRef<Place | null>(null);
  useLayoutEffect(() => {
    const to = next.current;
    next.current = null;
    if (!to || !box.current) return;
    const button =
      to === "top"
        ? null
        : box.current.querySelector<HTMLElement>(`[data-which="${to.which}"] [data-act=${to.act}]`);
    (button ?? box.current.querySelector<HTMLElement>("h3"))?.focus();
  });
  const jobs = depotHere(game)?.jobs ?? [];
  const roomNow = () => benchHere(game)?.room ?? "";

  /** Move one that waits. The keyboard goes with it. */
  const move = ({ which, name }: Row, to: number, act: "up" | "down") => {
    const job = jobs[which];
    order({ type: "move-job", from: which, to });
    if (jobs[to] !== job) return;
    const waiting = benchHere(game)?.waiting ?? [];
    say(QUEUE_WORDS.moved(name, waiting.findIndex((row) => row.which === to) + 1, waiting.length));
    next.current = { which: to, act };
  };
  /** Take one off. The keyboard goes to the one that takes its place, or the one before. */
  const takeOff = ({ which, name }: Row) => {
    const before = jobs.length;
    order({ type: "take-off", which });
    if (jobs.length === before) return;
    say(QUEUE_WORDS.takenOff(name, roomNow()));
    const { waiting = [], made = [] } = benchHere(game) ?? {};
    const others = [...waiting, ...made.filter((r) => r.spare)];
    const row = others.find((r) => r.which >= which) ?? others.at(-1);
    next.current = row ? { which: row.which, act: "off" } : "top";
  };
  /**
   * Give up one in hand. The next takes its place, and the keyboard with it, or goes to the one
   * before where it was the last.
   */
  const abandon = ({ which, name }: Row) => {
    const before = jobs.length;
    order({ type: "abandon-job", which });
    if (jobs.length === before) return;
    say(QUEUE_WORDS.abandoned(name, roomNow()));
    const inHand = benchHere(game)?.hand ?? [];
    const row = inHand.find((r) => r.which >= which) ?? inHand.at(-1);
    next.current = row ? { which: row.which, act: "abandon" } : "top";
  };

  const drag = useQueueDrag(jobs, bench, (row, to) => {
    if (to === "off") takeOff(row);
    else move(row, to, to < row.which ? "up" : "down");
  });
  if (!bench) return null;
  const { hand, waiting, made } = bench;
  const isEmpty = hand.length + waiting.length + made.length === 0;
  // Nothing on a queue has a name of its own, and a row is known by its place alone. So a question
  // asked of one row would be left open on whatever took its place: any change puts them all away.
  const asOf = [...hand, ...waiting, ...made].map((row) => row.name).join("\n");
  return (
    <section
      aria-label={QUEUE_WORDS.title}
      class="queue"
      data-testid="queue"
      ref={box}
      {...drag.events}
    >
      <h3 tabIndex={-1}>
        {QUEUE_WORDS.title} <em data-testid="room">{bench.room}</em>
      </h3>
      <Bar share={bench.share} />
      {isEmpty && <p>{QUEUE_WORDS.empty}</p>}
      {hand.length > 0 && (
        <>
          <h4>{QUEUE_WORDS.inHand}</h4>
          <ol aria-label={QUEUE_WORDS.inHand} data-testid="in-hand">
            {hand.map((row) => (
              <li key={row.which} {...drag.slip(row)} data-testid="job">
                <About row={row} />
                <Twice
                  key={asOf}
                  listed
                  name={QUEUE_WORDS.abandon.label(placeOf(row), row.name)}
                  about={QUEUE_WORDS.abandon.ask}
                  keep={QUEUE_WORDS.abandon.keep}
                  sure={QUEUE_WORDS.abandon.label(placeOf(row), row.name)}
                  onSure={() => abandon(row)}
                >
                  {(ask) => (
                    <button
                      type="button"
                      key="ask"
                      aria-label={QUEUE_WORDS.abandon.label(placeOf(row), row.name)}
                      data-act="abandon"
                      onClick={ask}
                    >
                      {QUEUE_WORDS.abandon.on}
                    </button>
                  )}
                </Twice>
              </li>
            ))}
          </ol>
        </>
      )}
      {waiting.length > 0 && (
        <>
          <h4>{QUEUE_WORDS.waiting}</h4>
          <ol aria-label={QUEUE_WORDS.waiting} data-testid="waiting">
            {waiting.map((row) => (
              <li key={row.which} {...drag.slip(row)}>
                <About row={row} />
                <span class="ways">
                  <Way row={row} act="up" to={row.up} onMove={move} />
                  <Way row={row} act="down" to={row.down} onMove={move} />
                  <Press
                    can
                    act="off"
                    label={QUEUE_WORDS.takeOff.label(placeOf(row), row.name)}
                    onPress={() => takeOff(row)}
                  >
                    {QUEUE_WORDS.takeOff.on}
                  </Press>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <Made drag={drag} rows={made} onTakeOff={takeOff} />
      {!isEmpty && <p class="rules">{QUEUE_WORDS.rules}</p>}
    </section>
  );
}

/** What a row is, how much room it takes, and how it stands. */
function About({ row: { name, spaces, standing } }: { row: Row }) {
  return (
    <div class="queue-line" title={[name, QUEUE_WORDS.spaces(spaces), standing].join(" · ")}>
      <small>{QUEUE_WORDS.spaces(spaces)}</small>
      <strong>{name}</strong>
      <span>{standing}</span>
    </div>
  );
}

interface WayProps {
  row: Row;
  act: "up" | "down";
  /** The place it would go to, or null at that end of the line. */
  to: number | null;
  onMove: (row: Row, to: number, act: "up" | "down") => void;
}

/** A button that moves a row one place. At the end of the line it stays, out of use. */
function Way({ row, act, to, onMove }: WayProps) {
  return (
    <Press
      can={to !== null}
      act={act}
      label={QUEUE_WORDS[act].label(placeOf(row), row.name)}
      onPress={() => to !== null && onMove(row, to, act)}
    >
      {QUEUE_WORDS[act].on}
    </Press>
  );
}

/** What is made and still here, for want of room in the stores, or of a ship to put it in. */
function Made({
  rows,
  onTakeOff,
  drag,
}: {
  rows: Bench["made"];
  onTakeOff: (row: Row) => void;
  drag: ReturnType<typeof useQueueDrag>;
}) {
  if (rows.length === 0) return null;
  return (
    <>
      <h4>{QUEUE_WORDS.madeTitle}</h4>
      <ul aria-label={QUEUE_WORDS.madeTitle} data-testid="made">
        {rows.map((row) => (
          <li key={row.which} {...drag.slip(row)}>
            <About row={row} />
            {row.spare && (
              <Press
                can
                act="off"
                label={QUEUE_WORDS.takeOff.made(row.name)}
                onPress={() => onTakeOff(row)}
              >
                {QUEUE_WORDS.takeOff.on}
              </Press>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

interface Grab {
  id: number;
  startX: number;
  startY: number;
  row: Row;
  job: Job;
}

/** Keep the paper in place until release. The insertion rule marks the destination.
 * Releasing a cancelled gesture or a stale job must never remove the next job. */
function useQueueDrag(
  jobs: Job[],
  bench: Bench | null,
  commit: (row: Row, to: Exclude<Drop, null>) => void,
) {
  const held = useRef<Grab | null>(null);
  const frame = useRef<number | null>(null);
  const [preview, setPreview] = useState<{ from: number; to: Drop } | null>(null);
  const stopScroll = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  useLayoutEffect(() => stopScroll, []);
  const cancel = () => {
    stopScroll();
    held.current = null;
    setPreview(null);
  };
  function point(box: HTMLElement, grab: Grab, x: number, y: number): Drop {
    const rows = Array.from(box.querySelectorAll<HTMLElement>("[data-waiting]"), (el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return { which: Number(el.dataset.which), top, bottom };
    });
    return queueDrop(grab.row, { x, y }, box.getBoundingClientRect(), rows);
  }
  function previewAt(box: HTMLElement, grab: Grab, x: number, y: number) {
    const from = grab.row.which;
    const to = point(box, grab, x, y);
    setPreview((old) => (old?.from === from && old.to === to ? old : { from, to }));
    const page = box.closest(".page");
    if (!page || to === "off") return;
    const bounds = page.getBoundingClientRect();
    const { scrollEdge, scrollStep } = QUEUE_WORDS.drag;
    // Never let scrolling carry the queue past the pointer and turn a move into a refund.
    const queue = box.getBoundingClientRect();
    const step =
      y < bounds.top + scrollEdge
        ? -Math.min(scrollStep, y - queue.top)
        : y > bounds.bottom - scrollEdge
          ? Math.min(scrollStep, queue.bottom - y)
          : 0;
    if (Math.abs(step) < 1) return;
    const before = page.scrollTop;
    page.scrollTop += step;
    if (before !== page.scrollTop)
      frame.current = requestAnimationFrame(() => previewAt(box, grab, x, y));
  }
  function moving(e: PointerEvent) {
    const grab = held.current;
    if (!grab || grab.id !== e.pointerId || jobs[grab.row.which] !== grab.job) return null;
    return Math.hypot(e.clientX - grab.startX, e.clientY - grab.startY) >= QUEUE_WORDS.drag.distance
      ? grab
      : null;
  }
  return {
    events: {
      onPointerDown(e: PointerEvent) {
        if (
          !bench ||
          !e.isPrimary ||
          e.button !== 0 ||
          !(e.target instanceof Element) ||
          e.target.closest("button")
        )
          return;
        const slip = e.target.closest<HTMLElement>("li[data-which]");
        if (!slip || !(e.currentTarget instanceof HTMLElement)) return;
        const which = Number(slip.dataset.which);
        const row =
          bench.waiting.find((r) => r.which === which) ??
          bench.made.find((r) => r.which === which && r.spare);
        const job = jobs[which];
        if (!row || !job) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, row, job };
      },
      onPointerMove(e: PointerEvent) {
        if (held.current?.id !== e.pointerId || !(e.currentTarget instanceof HTMLElement)) return;
        stopScroll();
        const grab = moving(e);
        if (grab) previewAt(e.currentTarget, grab, e.clientX, e.clientY);
        else setPreview(null);
      },
      onPointerUp(e: PointerEvent) {
        if (held.current?.id !== e.pointerId || !(e.currentTarget instanceof HTMLElement)) return;
        const grab = moving(e);
        cancel();
        if (!grab) return;
        const to = point(e.currentTarget, grab, e.clientX, e.clientY);
        if (to !== null) commit(grab.row, to);
      },
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
    },
    slip(row: Row) {
      const source = preview?.from === row.which;
      return {
        style: { "--spaces": row.spaces },
        "data-which": row.which,
        "data-working": row.state === "hand" || undefined,
        "data-waiting": row.state === "waiting" || undefined,
        "data-spare": row.spare || undefined,
        "data-held": source || undefined,
        "data-drop":
          preview?.to === row.which
            ? preview.from > row.which
              ? "before"
              : "after"
            : source && preview?.to === "off"
              ? "off"
              : undefined,
        "data-release": source && preview?.to === "off" ? QUEUE_WORDS.drag.remove : undefined,
      };
    },
  };
}
