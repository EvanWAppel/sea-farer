import { useLayoutEffect, useState } from "preact/hooks";
import {
  canMove,
  isFixed,
  KEY_SETS,
  type KeySet,
  type Moved,
  NONE_MOVED,
  placeOf,
  printed,
  standsFor,
  swap,
} from "../../app/keys";
import { change, settings } from "../../app/settings";
import { ACTIONS, SETTINGS } from "../../content/settings-words";
import { useLayout } from "../keys";
import { Twice } from "../Twice";
import { useSettings } from "./useSettings";

const WORDS = SETTINGS.keys;

/** Something a key does: which keys it is among, and where it is to begin with. */
interface Action {
  set: KeySet;
  code: string;
}
const doesOf = ({ set, code }: Action): string | undefined =>
  (ACTIONS[set] as Record<string, string>)[code];

/** Everything that has a key, and where that is. To move one, choose it and press the new one. */
export function Keys() {
  const { keys } = useSettings();
  const layout = useLayout();
  /** What the next key is for, if it is for anything. */
  const [waiting, setWaiting] = useState<Action | null>(null);
  const [said, say] = useState("");
  const printedFor = (moved: Moved, code: string) => printed(placeOf(moved, code), layout);

  const ask = (action: Action) => {
    setWaiting(action);
    say(WORDS.asks(doesOf(action) ?? ""));
  };
  const leave = (action: Action) => {
    setWaiting(null);
    say(WORDS.left(doesOf(action) ?? "", printedFor(keys[action.set], action.code)));
  };
  const put = (action: Action, to: string) => {
    const { set, code } = action;
    const does = doesOf(action) ?? "";
    // Everything about the old places, before anything moves.
    const before = settings().keys;
    const other = { set, code: standsFor(before[set], to) };
    const after = swap(before[set], code, to);
    change({ keys: { ...before, [set]: after } });
    setWaiting(null);
    const at = printedFor(after, code);
    const lost = doesOf(other);
    if (other.code === code) say(WORDS.same(does, at));
    else if (lost) say(WORDS.swapped(does, at, lost, printedFor(after, other.code)));
    else say(WORDS.moved(does, at));
  };

  // While one is being chosen, every key comes here first, and none goes any further.
  useLayoutEffect(() => {
    if (!waiting) return;
    const down = (e: KeyboardEvent) => {
      // Tab takes the keyboard somewhere else, and that is an answer too. The browser's own keys go to it.
      if (e.code === "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      if (e.code === "Escape" || isFixed(e.code) || canMove(e.code)) e.preventDefault();
      if (e.repeat || e.key === "Shift") return;
      if (e.code === "Escape") leave(waiting);
      else if (isFixed(e.code)) say(WORDS.fixed);
      else if (canMove(e.code)) put(waiting, e.code);
      else say(WORDS.unfit);
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  });

  return (
    <section class="keys">
      <h3>{WORDS.title}</h3>
      <p>{WORDS.about}</p>
      <p class="said" role="status" data-testid="keys-said">
        {said}
      </p>
      {KEY_SETS.map((set) => (
        <section key={set} aria-label={WORDS.sets[set]}>
          <h4>{WORDS.sets[set]}</h4>
          <ul>
            {Object.entries(ACTIONS[set]).map(([code, does]) => {
              const isWaiting = waiting?.set === set && waiting.code === code;
              const now = isWaiting ? WORDS.waiting : printedFor(keys[set], code);
              return (
                <li key={code}>
                  <button
                    type="button"
                    aria-label={WORDS.move(does, now)}
                    data-action={`${set}-${code}`}
                    data-waiting={isWaiting || undefined}
                    onClick={() => (isWaiting ? leave(waiting) : ask({ set, code }))}
                    onBlur={() => isWaiting && leave(waiting)}
                  >
                    <span>{does}</span>
                    <kbd data-widest={WORDS.waiting}>
                      {isWaiting ? WORDS.waiting : printedFor(keys[set], code)}
                    </kbd>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Twice
        name={WORDS.reset.name}
        about={WORDS.reset.about}
        keep={WORDS.reset.keep}
        sure={WORDS.reset.sure}
        onSure={() => {
          change({ keys: NONE_MOVED });
          say(WORDS.reset.done);
        }}
      />
    </section>
  );
}
