import { useKeys } from "./keys";

interface Props {
  name: string;
  /** What it would do or cost. When it can't be done, why not. */
  says?: string;
  /** The key that does the same, by its usual name. */
  hotkey?: string;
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
  const { name, says, hotkey, can = true, primary = false, first = false } = props;
  const { pressed, onChoose } = props;
  const { shown, aria } = useKeys();
  return (
    <button
      type="button"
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
        {name}
        {hotkey && <kbd>{shown(hotkey)}</kbd>}
      </span>
      {says && <small>{says}</small>}
    </button>
  );
}
