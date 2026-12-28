import { CONTEST } from "../../content/hub";
import { Machine } from "../battle/Machine";

const MIDDLE = { q: 0, r: 0 };
const [needs] = CONTEST.needs;

/** The machine on a page about it, with all of it lit: the one in the fight, seen by itself. */
export function Works({ says }: { says: string }) {
  return (
    <svg class="works" viewBox="-2.1 -2.1 4.2 4.2" role="img" aria-label={says}>
      <Machine at={MIDDLE} works={{ done: needs, needs }} />
    </svg>
  );
}
