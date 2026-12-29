import type { Session } from "../app/session";
import { SKY_WORDS } from "../content/weather";
import { Key, Says } from "./keys";
import { paper } from "./paper";

/** What the weather is about to do, or is doing, and the way to sit it out. */
export function SkyLine({ session }: { session: Session }) {
  const { sky, isWaiting } = session;
  if (!sky) return null;
  return (
    <p class={sky.urgent ? "alarm paper" : "paper"} style={paper("sky")} data-testid="sky">
      <Says text={sky.text} />{" "}
      {sky.canWait && (
        <button type="button" onClick={() => session.waitOut()} data-wait>
          {isWaiting ? SKY_WORDS.stop : SKY_WORDS.wait} <Key of="X" />
        </button>
      )}
    </p>
  );
}
