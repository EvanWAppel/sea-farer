import { useLayoutEffect, useRef } from "preact/hooks";
import { TEST_WORDS } from "../content/test-games";

/**
 * Says that a test game is one (D-080), over whatever else is on the page, so that no picture of
 * one passes for the real game. A popover, as a dialog that is open covers anything else, and
 * shown again whenever one opens, or it would stay under that. It is plain words: read once where a
 * screen reader comes to them, and never announced.
 */
export function TestMark() {
  const mark = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = mark.current;
    if (!el) return;
    const raise = () => {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    };
    raise();
    // A dialog says that it has opened by its `open`, which is all this listens for.
    const opened = new MutationObserver((changes) => {
      if (changes.some(({ target }) => target instanceof HTMLDialogElement && target.open)) raise();
    });
    opened.observe(document.body, { subtree: true, attributeFilter: ["open"] });
    return () => opened.disconnect();
  }, []);
  return (
    <p class="test-mark" popover="manual" data-testid="test-game" ref={mark}>
      {TEST_WORDS.mark}
    </p>
  );
}
