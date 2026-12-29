import type { ComponentChildren } from "preact";

interface Props {
  can: boolean;
  onPress: () => void;
  label?: string;
  /** The id of whatever says why it is out of use, or what it will do. */
  about?: string;
  /** What it does, for whoever has to find it again among others like it. */
  act?: string;
  /** Whether Tab stops at it. Not where the arrow keys go from one to the next of a set. */
  stop?: boolean;
  /** For a press while it is out of use: to say why, where nothing else has. */
  onBarred?: () => void;
  children: ComponentChildren;
}

/**
 * A button that may be out of use for now. It isn't disabled, which would drop the keyboard's place
 * the moment pressing it uses up the last of something.
 */
export function Press({ can, onPress, label, about, act, stop, onBarred, children }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={about}
      aria-disabled={!can}
      data-act={act}
      tabIndex={stop === false ? -1 : undefined}
      onClick={() => {
        if (can) onPress();
        else onBarred?.();
      }}
    >
      {children}
    </button>
  );
}
