import { captainAboard } from "../app/captains";
import { joinersAgainst } from "../app/company";
import { looksLike } from "../app/dealing";
import { flagOf } from "../app/powers";
import type { Session } from "../app/session";
import { BOATS } from "../content/boats";
import { AT_SEA } from "../content/captain-words";
import { HAIL } from "../content/fight-words";
import { HULLS } from "../content/hulls";
import { boatInReach } from "../sim/boats";
import type { Command } from "../sim/game";
import { Key } from "./keys";
import { paper } from "./paper";
import { Sign } from "./powers/Sign";

interface Props {
  session: Session;
  order: (command: Command) => void;
}

/** Somebody close enough to talk to. The styles cut it to a line when there is another card below. */
export function BoatCard({ session: { game }, order }: Props) {
  const boat = boatInReach(game);
  if (!boat) return null;
  const { kind, ship } = boat;
  const ours = captainAboard(game, boat);
  const name = ours?.name ?? boat.name;
  const stranger = `${BOATS[kind].name}, ${HULLS[ship.kind].name.toLowerCase()}. ${BOATS[kind].about}`;
  const flag = flagOf(game, boat);
  const would = ours ? null : joinersAgainst(game, boat);
  return (
    <section
      class="card site boat"
      style={paper(name)}
      aria-label={name}
      data-kind={ours ? "captain" : kind}
    >
      <h2>{name}</h2>
      <p>{ours?.about ?? stranger}</p>
      {flag && (
        <p class="flag" data-testid="flag">
          <Sign of={flag.id} /> {flag.whose}
        </p>
      )}
      <strong data-testid="looks">{ours ? AT_SEA.looks : looksLike(game, ship)}</strong>
      {(would?.them || would?.you) && (
        <p>
          {would.them} {would.you}
        </p>
      )}
      <button type="button" class="primary" onClick={() => order({ type: "hail", boat: boat.id })}>
        {HAIL.hail} <Key of="H" />
      </button>
    </section>
  );
}
