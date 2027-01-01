import type { Envoy as Waiting } from "../../app/powers";
import { ENVOY } from "../../content/power-words";
import { Choice } from "../Choice";
import { paper } from "../paper";
import { useLost } from "../settle";
import { Sign } from "./Sign";

interface Props {
  envoy: Waiting;
  onAnswer: (yes: boolean) => void;
  /** Leave it for later. Only at sea, where it is in the way. */
  onLater?: () => void;
  /** It has gone, and the keyboard was on one of its buttons. */
  onLost?: () => void;
}

/** Somebody waiting for an answer: what they want, and what saying yes and no come to. */
export function Envoy({ envoy, onAnswer, onLater, onLost }: Props) {
  const { id, title, asks, yes, no, bar, waits } = envoy;
  const card = useLost(onLost);
  // At sea, the keys do the same.
  const hotkey = (key: string) => (onLater ? { hotkey: key } : {});
  return (
    <section class="card envoy" style={paper(id)} aria-label={title} data-testid="envoy" ref={card}>
      <h2>
        <Sign of={id} /> {title}
      </h2>
      <p class="asks">“{asks}”</p>
      <div class="choices">
        <Choice
          name={ENVOY.yes}
          says={bar ? `${yes} ${bar}` : yes}
          can={bar === null}
          {...hotkey("Y")}
          onChoose={() => onAnswer(true)}
        />
        <Choice name={ENVOY.no} says={no} {...hotkey("N")} onChoose={() => onAnswer(false)} />
      </div>
      <p class="waits">
        {/* Said once, not over again as it counts down. */}
        <span aria-live="off">{waits}</span>
        {onLater && (
          <button type="button" class="quiet" onClick={onLater}>
            {ENVOY.later}
          </button>
        )}
      </p>
    </section>
  );
}
