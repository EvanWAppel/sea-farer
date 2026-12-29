import type { ComponentChildren } from "preact";

interface Props {
  can: boolean;
  onPress: () => void;
  label?: string;
  /** The id of whatever says why it is out of use, or what it will do. */
  about?: string;
  /** What it does, for whoever has to find it again among others like it. */
  act?: string;
  children: ComponentChildren;
}

/**
 * A button that may be out of use for now. It isn't disabled, which would drop the keyboard's place
 * the moment pressing it uses up the last of something.
 */
export function Press({ can, onPress, label, about, act, children }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={about}
      aria-disabled={!can}
      data-act={act}
      onClick={() => {
        if (can) onPress();
      }}
    >
      {children}
    </button>
  );
}
