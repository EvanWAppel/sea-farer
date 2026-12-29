import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { standsFor } from "../app/keys";
import type { Session } from "../app/session";
import { change, settings } from "../app/settings";
import { SETTINGS } from "../content/settings-words";
import { isSilent, listen } from "../sound/room";
import { paper } from "./paper";

const WORDS = SETTINGS.sound;
/** By where it is to begin with. */
const KEY = `Key${WORDS.key[0]}`;
/** How long it says that the sound is off, or on. */
const SAYS_MS = 2500;

/**
 * The sound of a game while it is on the page, and the key that turns it off from anywhere. Returns
 * what the key has just done, in words, to be shown over whatever is open.
 */
export function useSound(session: Session) {
  useEffect(() => listen(session), [session]);
  const [said, say] = useState<{ text: string; times: number } | null>(null);
  const box = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { keys } = settings();
      if (standsFor(keys[session.scene ? "fight" : "sea"], e.code) !== KEY) return;
      // Settings is asking for a key to put something on, and any will do.
      if (document.querySelector("[data-waiting]")) return;
      // Nobody else is to take it for a key of theirs: in a fight, any key hurries the others along.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const muted = !settings().muted;
      change({ muted });
      const text = muted ? WORDS.isOff : isSilent(settings()) ? WORDS.isLow : WORDS.isOn;
      say((was) => ({ text, times: (was?.times ?? 0) + 1 }));
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [session]);

  // A popover, as a dialog that is open would cover anything else. A new one each time, or it would
  // stay under a dialog that has opened since.
  useLayoutEffect(() => {
    if (!said) return;
    box.current?.showPopover();
    const id = setTimeout(() => say(null), SAYS_MS);
    return () => clearTimeout(id);
  }, [said]);

  return (
    <div aria-live="polite">
      {said && (
        <p
          key={said.times}
          class="sound-said paper"
          style={paper("sound")}
          popover="manual"
          ref={box}
        >
          {said.text}
        </p>
      )}
    </div>
  );
}
