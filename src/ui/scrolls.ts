import { useLayoutEffect, useRef } from "preact/hooks";

/**
 * For something that can be too tall for its place. While it is, the keyboard can stop on it and the
 * arrows move it, as a wheel does anywhere. Otherwise there is nothing to stop for.
 */
export function useScrolls<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isTooTall = el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0;
    if (isTooTall === (el.dataset.scrolls !== undefined)) return;
    if (isTooTall) {
      el.dataset.scrolls = "";
      el.tabIndex = 0;
    } else {
      delete el.dataset.scrolls;
      el.removeAttribute("tabindex");
    }
  });
  return ref;
}

/** Whether the arrow keys are moving something up and down, and so aren't for the ship. */
export const isScrolling = (): boolean =>
  document.activeElement?.matches("[data-scrolls]") ?? false;
