import type { OfferReport } from "../../app/captains";
import { OFFER } from "../../content/captain-words";
import { Choice } from "../Choice";
import { paper } from "../paper";
import { Sign } from "../powers/Sign";
import { useLost } from "../settle";

interface Props {
  offer: OfferReport;
  /** How many more captains have had one. */
  others: number;
  onMatch: () => void;
  /** Leave it for later. Only at sea, where it is in the way. */
  onLater?: () => void;
  /** It has gone, and the keyboard was on one of its buttons. */
  onLost?: () => void;
}

/** Somebody would like one of the player's captains, and this is what it would take to keep them. */
export function Offer({ offer, others, onMatch, onLater, onLost }: Props) {
  const { by, title, says, match, later, bar, waits } = offer;
  const card = useLost(onLost);
  return (
    <section
      class="card envoy"
      style={paper(title)}
      aria-label={title}
      data-testid="offer"
      ref={card}
    >
      <h2>
        <Sign of={by} /> {title}
      </h2>
      <p class="asks">{says}</p>
      <div class="choices">
        <Choice
          name={OFFER.match}
          says={bar ? `${match} ${bar}` : match}
          can={bar === null}
          {...(onLater ? { hotkey: "Y" } : {})}
          onChoose={onMatch}
        />
        {onLater && (
          <Choice name={OFFER.later} kind="quiet" says={later} hotkey="N" onChoose={onLater} />
        )}
      </div>
      <p class="waits">
        {/* Said once, not over again as it counts down. */}
        <span aria-live="off">{waits}</span>
        {others > 0 && <span>{OFFER.more(others)}</span>}
      </p>
    </section>
  );
}
