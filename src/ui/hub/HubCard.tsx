import { hubCard } from "../../app/hub";
import type { Session } from "../../app/session";
import { SITE } from "../../content/text";
import { Key } from "../keys";
import { paper } from "../paper";

interface Props {
  session: Session;
  /** Go down, or read what came of it. */
  onOpen: (what: "below" | "epilogue") => void;
}

/** The island in the middle, and whatever there is to do about it. */
export function HubCard({ session, onOpen }: Props) {
  const card = hubCard(session.game);
  if (!card) return null;
  const { name, about, now, go, anchor } = card;
  return (
    <section class="card site hub" style={paper("hub")} aria-label={name}>
      <h2>{name}</h2>
      <p class="about">{about}</p>
      <div data-testid="hub-now">
        {now.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {anchor && (
        <button type="button" class="primary" onClick={() => session.toggleAnchor()}>
          {SITE.anchor} <Key of="E" />
        </button>
      )}
      {go?.bar && (
        <p class="alarm" data-testid="hub-bar">
          {go.bar}
        </p>
      )}
      {go && (
        <button
          type="button"
          class="primary"
          aria-disabled={go.bar !== null}
          onClick={() => {
            if (go.bar === null) onOpen(go.opens);
          }}
        >
          {go.says} <Key of="U" />
        </button>
      )}
    </section>
  );
}
