import { useLayoutEffect, useRef } from "preact/hooks";
import { logLines } from "../../app/log";
import type { Scene } from "../../app/replay";
import { BATTLE } from "../../content/fight-words";

/** Everything so far, in sentences. The newest is at the bottom, and always in view. */
export function Log({ scene }: { scene: Scene }) {
  const box = useRef<HTMLDivElement>(null);
  const lines = logLines(scene);
  const last = lines.at(-1)?.text;
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines.length, last]);
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
    <div class="log" role="log" aria-label={BATTLE.log} ref={box} tabIndex={0}>
      <ol>
        {lines.map(({ key, side, text }) => (
          <li key={key} data-side={side ?? "round"}>
            {text}
          </li>
        ))}
      </ol>
    </div>
  );
}
