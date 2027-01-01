import { ANSWER_KEYS } from "../content/settings-words";
import { stressed } from "./inherent-vice";
import { useKeys } from "./keys";

interface Props {
  name: string;
  /** What it would do or cost. When it can't be done, why not. */
  says?: string;
  /** The key that does the same, by its usual name. */
  hotkey?: string;
  /** Position among this page's answers, starting at zero. */
  answer?: number;
  can?: boolean;
  kind?: "harm" | "quiet";
  primary?: boolean;
  pulse?: boolean;
  first?: boolean;
  /** Set for one of several that stay chosen: whether this is it. */
  pressed?: boolean;
  onChoose: () => void;
}

/**
 * A button that says what it will do before you press it. One that can't be used stays where the
 * keyboard can reach it, because the reason is worth reading.
 */
export function Choice(props: Props) {
  const { name, says, answer, can = true, primary = false, first = false } = props;
  const hotkey = answer === undefined ? props.hotkey : ANSWER_KEYS[answer];
  const { pressed, onChoose } = props;
  const { shown, aria } = useKeys();
  return (
    <button
      type="button"
      data-answer={answer}
      data-kind={props.kind}
      class={`choice${primary ? " primary" : ""}`}
      aria-disabled={!can}
      aria-keyshortcuts={hotkey && aria(hotkey)}
      aria-pressed={pressed}
      data-pulse={props.pulse || undefined}
      data-first={first || undefined}
      onClick={() => {
        if (can) onChoose();
      }}
    >
      <span>
        {stressed(name)}
        {hotkey && <kbd aria-hidden={answer === undefined ? undefined : true}>{shown(hotkey)}</kbd>}
      </span>
      {says && <small>{says}</small>}
    </button>
  );
}
