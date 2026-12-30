import { useLayoutEffect } from "preact/hooks";
import { CLARA } from "../../content/arcadia";
import { LESSON_CARD, LESSONS, type Lesson, type LessonId } from "../../content/lessons";
import { Key, Says } from "../keys";
import { portraitUrl } from "../portrait";
import "./lessons.css";
import { paper } from "../paper";
import { pointAt } from "./spots";

interface Props {
  id: LessonId | null;
  onDone: () => void;
  /** Not this one, nor any other. */
  onStop: () => void;
}

/**
 * One lesson, beside whatever else is on the screen. It takes neither the keyboard nor any room that
 * something else had, and it is read out when it comes, so what it comes in is always there.
 */
export function LessonCard({ id, onDone, onStop }: Props) {
  const lesson: Lesson | null = id && LESSONS[id];
  useLayoutEffect(() => pointAt(lesson?.about ?? null));
  useLayoutEffect(() => () => pointAt(null), []);
  return (
    <div class="lessons" aria-live="polite">
      {lesson && (
        <section
          class="card lesson"
          style={paper(lesson.title)}
          aria-label={lesson.title}
          data-testid="lesson"
          data-about={lesson.about}
          key={id}
        >
          <div class="teacher">
            <img src={portraitUrl(CLARA)} alt={CLARA.name} />
            <div>
              <strong>{CLARA.name}</strong>
              <h2>{lesson.title}</h2>
            </div>
          </div>
          <p>
            <Says text={lesson.text} />
          </p>
          <div>
            <button type="button" class="primary" onClick={onDone}>
              {LESSON_CARD.done} <Key of={LESSON_CARD.key} />
            </button>
            <button type="button" onClick={onStop}>
              {LESSON_CARD.stop}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
