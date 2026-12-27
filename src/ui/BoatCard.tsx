import { looksLike } from "../app/dealing";
import { flagOf } from "../app/powers";
import type { Session } from "../app/session";
import { BOATS } from "../content/boats";
import { HAIL } from "../content/fight-words";
import { HULLS } from "../content/hulls";
import { boatInReach } from "../sim/boats";
import type { Command } from "../sim/game";
import { Sign } from "./powers/Sign";

interface Props {
  session: Session;
  order: (command: Command) => void;
}

/** Somebody close enough to talk to. The styles cut it to a line when there is another card below. */
export function BoatCard({ session: { game }, order }: Props) {
  const boat = boatInReach(game);
  if (!boat) return null;
  const { name, kind, ship } = boat;
  const flag = flagOf(game, boat);
  return (
    <section class="card site boat" aria-label={name} data-kind={kind}>
      <h2>{name}</h2>
      <p>
        {BOATS[kind].name}, {HULLS[ship.kind].name.toLowerCase()}. {BOATS[kind].about}
      </p>
      {flag && (
        <p class="flag" data-testid="flag">
          <Sign of={flag.id} /> {flag.whose}
        </p>
      )}
      <strong data-testid="looks">{looksLike(game, ship)}</strong>
      <button type="button" class="primary" onClick={() => order({ type: "hail", boat: boat.id })}>
        {HAIL.hail} (H)
      </button>
    </section>
  );
}
