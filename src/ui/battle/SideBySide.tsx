import { SPOILS_WORDS } from "../../content/fight-words";
import { HULLS } from "../../content/hulls";
import { roomIn } from "../../sim/cargo";
import { barToFit } from "../../sim/fittings";
import type { Ship } from "../../sim/sailing";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";

/** Their fittings, and your muskets if there is somewhere to keep them. */
const withMuskets = (theirs: Ship, { gear }: Ship): Ship["gear"] =>
  gear.includes("muskets") && barToFit(theirs, "muskets") === null
    ? [...theirs.gear, "muskets"]
    : theirs.gear;

/** The ship you have, and theirs as it would be with you in it. */
export function SideBySide({ yours, theirs }: { yours: Ship; theirs: Ship }) {
  const { name, minHands, maxHands } = HULLS[theirs.kind];
  const moved: Ship = {
    ...theirs,
    hands: Math.min(yours.hands, maxHands),
    gear: withMuskets(theirs, yours),
  };
  return (
    <>
      <div class="sides">
        <Column title={SPOILS_WORDS.yours} ship={yours} />
        <Column title={SPOILS_WORDS.theirs} ship={moved} />
      </div>
      {yours.hands < minHands && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.short(yours.hands, minHands, name)}
        </p>
      )}
      {yours.hands > maxHands && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.tooMany(yours.hands - maxHands)}
        </p>
      )}
    </>
  );
}

function Column({ title, ship }: { title: string; ship: Ship }) {
  const { name, speed, minHands, maxHands } = HULLS[ship.kind];
  return (
    <section aria-label={title}>
      <h3>
        {title} <em>{name}</em>
      </h3>
      <ShipState ship={ship} />
      <Arms ship={ship} />
      <dl class="figures">
        <dt>{SPOILS_WORDS.speed}</dt>
        <dd>{(speed / 10).toFixed(1)}</dd>
        <dt>{SPOILS_WORDS.carries}</dt>
        <dd>{roomIn(ship)}</dd>
        <dt>{SPOILS_WORDS.needs}</dt>
        <dd>{SPOILS_WORDS.needsRange(minHands, maxHands)}</dd>
      </dl>
    </section>
  );
}
