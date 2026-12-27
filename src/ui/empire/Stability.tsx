import { EMPIRE } from "../../content/empire-words";
import { STABILITY, type Stage } from "../../content/holdings";

const { falls, max } = STABILITY;

/** Stability as a bar, notched where each stage begins, so it shows how far there is to fall. */
export function Stability({ at, stage }: { at: number; stage: Stage }) {
  return (
    <div
      class="bar stability"
      data-stage={stage}
      title={`${EMPIRE.stability}: ${EMPIRE.outOf(at)}`}
    >
      <div class="filled" style={{ width: `${(at / max) * 100}%` }} />
      {Object.values(falls).map((line) => (
        <i key={line} style={{ left: `${(line / max) * 100}%` }} />
      ))}
    </div>
  );
}
