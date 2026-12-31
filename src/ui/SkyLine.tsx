import type { Session } from "../app/session";
import { SKY_WORDS } from "../content/weather";
import { NoticeTag } from "./empire/Said";
import { Key } from "./keys";

/** What the weather is about to do, or is doing, and the way to sit it out. */
export function SkyLine({ session, refresh }: { session: Session; refresh: () => void }) {
  const { sky, isWaiting } = session;
  if (!sky) return null;
  return (
    <NoticeTag
      text={sky.text}
      kind="sky"
      urgent={sky.urgent}
      dismiss={() => {
        session.dismissSky();
        refresh();
      }}
    >
      {sky.canWait && (
        <button type="button" onClick={() => session.waitOut()} data-wait>
          {isWaiting ? SKY_WORDS.stop : SKY_WORDS.wait} <Key of="X" />
        </button>
      )}
    </NoticeTag>
  );
}
