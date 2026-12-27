import type { ComponentChildren } from "preact";

interface Props {
  can: boolean;
  onPress: () => void;
  label?: string;
  children: ComponentChildren;
}

/**
 * A button that may be out of use for now. It isn't disabled, which would drop the keyboard's place
 * the moment pressing it uses up the last of something.
 */
export function Press({ can, onPress, label, children }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={!can}
      onClick={() => {
        if (can) onPress();
      }}
    >
      {children}
    </button>
  );
}
