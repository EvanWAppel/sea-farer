import { useLayoutEffect, useRef } from "preact/hooks";

/** How long presses count for nothing once what was pressed has gone. */
export const SETTLE_MS = 400;

/**
 * For when pressing something takes it away, and whatever was under it, or moves up, is a button too.
 * The second half of a double click was meant for what isn't there any more.
 */
export function useSettle() {
  const moved = useRef(Number.NEGATIVE_INFINITY);
  return {
    settle: () => {
      moved.current = performance.now();
    },
    /** For `onClickCapture` on whatever holds the buttons. A button pressed with a key clicks as well. */
    ignoreSoon: (e: Event) => {
      if (performance.now() - moved.current < SETTLE_MS) e.stopPropagation();
    },
  };
}

/** For a card that goes once it is answered: what to do if the keyboard was on one of its buttons. */
export function useLost(onLost: (() => void) | undefined) {
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(
    () => () => {
      if (card.current?.contains(document.activeElement)) onLost?.();
    },
    [],
  );
  return card;
}
