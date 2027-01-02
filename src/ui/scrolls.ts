import { useLayoutEffect, useRef } from "preact/hooks";

/**
 * For something that can be too tall for its place. While it is, the keyboard can stop on it and the
 * arrows move it, as a wheel does anywhere. Otherwise there is nothing to stop for. `tidy` has a go at
 * making it fit first.
 */
export function useScrolls<T extends HTMLElement>(tidy?: (el: T) => void) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    tidy?.(el);
    const isTooTall = spills(el) && el.clientHeight > 0;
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

/** A pixel over is only rounding. */
const spills = (el: Element) => el.scrollHeight > el.clientHeight + 1;

/** Set the cards down the side closer together, if that is what it takes to show all of them. */
export function tighten(list: HTMLElement) {
  // The list is somewhere else once the chart is open, and what it left behind needn't stay tight.
  for (const el of list.closest(".hud")?.querySelectorAll<HTMLElement>("[data-tight]") ?? [])
    delete el.dataset.tight;
  const side = list.closest<HTMLElement>(".hud[data-sailing] .side, .hud .low");
  // On a narrow screen the key and the fleet share a column, which has no room for numbers side by side.
  if (!side) return;
  if (side.matches(".low") && !getComputedStyle(side).getPropertyValue("--wide")) return;
  if ([list, ...side.querySelectorAll(".card.flotilla, .here")].some(spills))
    side.dataset.tight = "";
}

/** Whether the arrow keys are moving something up and down, and so aren't for the ship. */
export const isScrolling = (): boolean =>
  document.activeElement?.matches("[data-scrolls]") ?? false;
