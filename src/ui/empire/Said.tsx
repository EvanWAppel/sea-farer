import type { Notice } from "../../app/session";
import { ISLAND_NEWS } from "../../content/empire-words";
import { Key, Says } from "../keys";

/** A notice. One about raiders can point out where they are going. */
export function Said({ notice, onShow }: { notice: Notice; onShow: (islands: number[]) => void }) {
  const { text, show } = notice;
  if (!show)
    return (
      <p>
        <Says text={text} />
      </p>
    );
  return (
    <p class="raiders" data-testid="raiders">
      <Says text={text} />{" "}
      <button type="button" onClick={() => onShow(show)}>
        {ISLAND_NEWS.show} <Key of="V" />
      </button>
    </p>
  );
}
