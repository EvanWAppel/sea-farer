import { useLayoutEffect, useRef } from "preact/hooks";

/** How long presses count for nothing once what was pressed has gone. */
const SETTLE_MS = 400;

/**
 * For when pressing something takes it away, and whatever was under it, or moves up, is a button too.
 * The second half of a double click was meant for what isn't there any more.
 */
export function useSettle() {
  const moved = useRef(Number.NEGATIVE_INFINITY);
  /** When the last press that wasn't the second half of a double click was made. */
  const began = useRef(Number.NEGATIVE_INFINITY);
  const isSettling = (at = performance.now()) => at - moved.current < SETTLE_MS;
  return {
    settle: () => {
      moved.current = performance.now();
    },
    isSettling: () => isSettling(),
    /**
     * For `onClickCapture` on whatever holds the buttons. A button pressed with a key clicks as well.
     * It goes by when the click was made: a slow computer may take a while to get round to it.
     * What the browser itself counts as the second half of a double click never lands on something new.
     */
    ignoreSoon: (e: Event) => {
      const again = (e as MouseEvent).detail > 1;
      if (!again) began.current = e.timeStamp;
      if (isSettling(e.timeStamp) || (again && moved.current >= began.current)) e.stopPropagation();
    },
  };
}
export type Settling = ReturnType<typeof useSettle>;

/** For `onKeyDownCapture`, where one button takes another's place: a key held down presses only the first. */
export function ignoreRepeats(e: KeyboardEvent): void {
  if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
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
