import { edgeHere } from "../app/edge";
import type { Session } from "../app/session";
import { SITE } from "../content/text";
import type { Command } from "../sim/game";
import { Key } from "./keys";
import "./edge.css";
import { paper } from "./paper";

interface Props {
  session: Session;
  order: (command: Command) => void;
}

/** Old machinery alongside, or something living close by. Above another card, it is cut to a line. */
export function EdgeCard({ session, order }: Props) {
  const here = edgeHere(session.game);
  if (!here) return null;
  const { kind, name, about, now, give, anchor } = here;
  return (
    <section class="card site edge" style={paper(kind)} aria-label={name} data-kind={kind}>
      <h2>{name}</h2>
      <p>{about}</p>
      <strong data-testid="edge-now">{now}</strong>
      {anchor ? (
        <button type="button" class="primary" onClick={() => session.toggleAnchor()}>
          {SITE.anchor} <Key of="E" />
        </button>
      ) : (
        give && (
          <>
            {give.bar && <p data-testid="edge-bar">{give.bar}</p>}
            <button
              type="button"
              class="primary"
              aria-disabled={give.bar !== null}
              onClick={() => {
                if (give.bar === null) order(give.order);
              }}
            >
              {give.says} <Key of="B" />
            </button>
          </>
        )
      )}
    </section>
  );
}
