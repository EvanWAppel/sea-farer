import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import { fleetOnly } from "../../app/edition";
import type { Notice } from "../../app/session";
import { ISLAND_NEWS } from "../../content/empire-words";
import { HUD } from "../../content/text";
import { Key, Says } from "../keys";
import { paper } from "../paper";

interface TagProps {
  text: string;
  kind?: "raiders" | "sky" | "alarm" | undefined;
  urgent?: boolean;
  dismiss: () => void;
  children?: ComponentChildren;
}

/** The words are a label for the close button. Actions on the paper are separate controls. */
export function NoticeTag({ text, kind, urgent, dismiss, children }: TagProps) {
  const id = useId();
  const message = useId();
  const style = urgent ? "alarm" : kind === "raiders" ? "raiders" : "";
  if (fleetOnly)
    return (
      <p class={`paper ${style}`} style={paper(kind ?? text)} data-testid={kind}>
        <Says text={text} /> {children}
      </p>
    );
  return (
    <p class={`notice-tag paper ${style}`} style={paper(kind ?? text)}>
      <span data-testid={kind}>
        <label id={message} for={id}>
          <Says text={text} />
        </label>{" "}
        {children}
      </span>
      <button
        type="button"
        id={id}
        class="dismiss"
        onClick={dismiss}
        title={HUD.dismiss}
        aria-label={HUD.dismiss}
        aria-describedby={message}
      />
    </p>
  );
}

/** A notice. One about raiders can point out where they are going. */
export function Said({
  notice,
  onShow,
  dismiss,
}: {
  notice: Notice;
  onShow: (islands: number[]) => void;
  dismiss: () => void;
}) {
  const { text, show } = notice;
  return (
    <NoticeTag text={text} kind={show ? "raiders" : undefined} dismiss={dismiss}>
      {show && (
        <button type="button" onClick={() => onShow(show)}>
          {ISLAND_NEWS.show} <Key of="V" />
        </button>
      )}
    </NoticeTag>
  );
}
