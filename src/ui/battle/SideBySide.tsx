import { SPOILS_WORDS } from "../../content/fight-words";
import { HULLS } from "../../content/hulls";
import { roomIn } from "../../sim/cargo";
import { barToFit, mostHands } from "../../sim/fittings";
import { leastHands } from "../../sim/handling";
import type { Ship } from "../../sim/sailing";
import type { Game } from "../../sim/state";
import { effectsWith } from "../../sim/trades";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";

/** Their fittings, and your muskets if there is somewhere to keep them. */
const withMuskets = (theirs: Ship, { gear }: Ship): Ship["gear"] =>
  gear.includes("muskets") && barToFit(theirs, "muskets") === null
    ? [...theirs.gear, "muskets"]
    : theirs.gear;

/** The ship you have, and theirs as it would be with you in it. */
export function SideBySide({ game, theirs }: { game: Game; theirs: Ship }) {
  const { ship: yours } = game;
  const { name } = HULLS[theirs.kind];
  const most = mostHands(theirs);
  const moved: Ship = {
    ...theirs,
    hands: Math.min(yours.hands, most),
    gear: withMuskets(theirs, yours),
  };
  // Whoever has a name comes along, so a bosun counts in both.
  const least = leastHands(theirs.kind, effectsWith(game, moved));
  return (
    <>
      <div class="sides">
        <Column title={SPOILS_WORDS.yours} game={game} ship={yours} />
        <Column title={SPOILS_WORDS.theirs} game={game} ship={moved} />
      </div>
      {yours.hands < least && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.short(yours.hands, least, name)}
        </p>
      )}
      {yours.hands > most && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.tooMany(yours.hands - most)}
        </p>
      )}
    </>
  );
}

function Column({ title, game, ship }: { title: string; game: Game; ship: Ship }) {
  const { name, speed } = HULLS[ship.kind];
  const effects = effectsWith(game, ship);
  return (
    <section aria-label={title}>
      <h3>
        {title} <em>{name}</em>
      </h3>
      <ShipState ship={ship} effects={effects} />
      <Arms ship={ship} />
      <dl class="figures">
        <dt>{SPOILS_WORDS.speed}</dt>
        <dd>{(speed / 10).toFixed(1)}</dd>
        <dt>{SPOILS_WORDS.carries}</dt>
        <dd>{roomIn(ship)}</dd>
        <dt>{SPOILS_WORDS.needs}</dt>
        <dd>{SPOILS_WORDS.needsRange(leastHands(ship.kind, effects), mostHands(ship))}</dd>
      </dl>
    </section>
  );
}
