import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { known, type Screen, Teacher } from "../../app/lessons";
import type { Session } from "../../app/session";
import { change, settings } from "../../app/settings";
import { LESSON_CARD, type LessonId } from "../../content/lessons";
import { obey } from "../../sim/game";
import type { Pressed } from "../Sea";
import { LessonCard } from "./LessonCard";

/** How often to look whether one is due. */
const LOOK_MS = 250;

/** What is on the screen now, as far as a lesson cares. */
const screenOf = (session: Session, chart: boolean): Screen => ({
  fight: session.scene !== null,
  turn: session.pending.length === 0 && session.ended === null && session.scene?.stage === "fight",
  chart,
  envoy: session.envoy !== null && session.point === null,
  // Waiting for a storm to pass isn't knowing about the clock.
  speed: session.isWaiting ? 1 : session.speed,
  alarm: session.alarm !== null || session.shown.some((n) => n.urgent),
});

/** No event comes of it, so nothing has to be told, and a fight that is playing back goes on as it was. */
const learn = ({ game }: Session, lesson: LessonId) => obey(game, { type: "learn", lesson });

/**
 * Lessons as they come up. `covered` is whether something is open over the sea or the fight: it has
 * the player's attention, and is in front of whatever a lesson could be about.
 */
export function useLessons(session: Session, chart: boolean, covered: boolean) {
  const teacher = useMemo(() => new Teacher(performance.now()), [session]);
  const [given, give] = useState<LessonId | null>(null);
  // The timer and the keys outlive a render.
  const now = useRef({ chart, covered, given });
  now.current = { chart, covered, given };

  useEffect(() => {
    const look = () => {
      if (!settings().lessons || now.current.covered) return give(null);
      const { game } = session;
      const screen = screenOf(session, now.current.chart);
      for (const id of known(game, screen)) if (!game.taught.includes(id)) learn(session, id);
      give(teacher.look(game, screen, performance.now()));
    };
    const id = setInterval(look, LOOK_MS);
    return () => clearInterval(id);
  }, [session]);

  const putAway = () => {
    teacher.putAway(performance.now());
    give(null);
  };
  const done = () => {
    if (now.current.given) learn(session, now.current.given);
    putAway();
  };
  const stop = () => {
    change({ lessons: false });
    session.reply(LESSON_CARD.stopped);
    putAway();
  };
  return {
    card: <LessonCard id={covered ? null : given} onDone={done} onStop={stop} />,
    /** Given a key: true if it was for the lesson that is up. */
    take: (e: Pressed): boolean => {
      const isOurs = e.code === `Key${LESSON_CARD.key}` && now.current.given !== null;
      if (isOurs && !e.repeat && !now.current.covered) done();
      return isOurs && !now.current.covered;
    },
  };
}
