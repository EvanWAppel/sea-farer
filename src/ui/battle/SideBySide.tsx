import { figuresOf } from "../../app/ships";
import { CROSSINGS } from "../../content/crossings";
import { SPOILS_WORDS } from "../../content/fight-words";
import { FIGURES, WATER } from "../../content/fleet-words";
import { HULLS } from "../../content/hulls";
import { standingOf } from "../../sim/crews";
import { draftOf } from "../../sim/depths";
import { barToFit, mostHands } from "../../sim/fittings";
import type { Ship } from "../../sim/sailing";
import type { Game } from "../../sim/state";
import { effectsWith } from "../../sim/trades";
import { fitness } from "../../sim/waterway";
import { Arms } from "../Arms";
import { ShipState } from "../Condition";

/** Their fittings, and your muskets if there is somewhere to keep them. */
const withMuskets = (theirs: Ship, { gear }: Ship): Ship["gear"] =>
  gear.includes("muskets") && barToFit(theirs, "muskets") === null
    ? [...theirs.gear, "muskets"]
    : theirs.gear;

interface Props {
  game: Game;
  theirs: Ship;
  /** Why it can't be taken, if it can't. Then nobody is left behind. */
  bar: string | null;
}

/** The ship you have, and theirs as it would be with you in it. */
export function SideBySide({ game, theirs, bar }: Props) {
  const { ship: yours } = game;
  const { name } = HULLS[theirs.kind];
  const most = mostHands(theirs);
  const moved: Ship = {
    ...theirs,
    hands: Math.min(yours.hands, most),
    gear: withMuskets(theirs, yours),
  };
  // Whoever has a name comes along, so a bosun counts in both.
  const { least } = figuresOf(game, moved);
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
      {bar === null && yours.hands > most && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.tooMany(yours.hands - most)}
        </p>
      )}
    </>
  );
}

function Column({ title, game, ship }: { title: string; game: Game; ship: Ship }) {
  const { name } = HULLS[ship.kind];
  const { speed, room, least, most } = figuresOf(game, ship);
  return (
    <section aria-label={title}>
      <h3>
        {title} <em>{name}</em>
      </h3>
      <ShipState ship={ship} effects={effectsWith(game, ship)} />
      <Arms ship={ship} />
      <dl class="figures">
        <dt>{FIGURES.speed.name}</dt>
        <dd>{FIGURES.speed.says(speed)}</dd>
        <dt>{FIGURES.room.name}</dt>
        <dd>{FIGURES.room.says(room)}</dd>
        <dt>{CROSSINGS.name}</dt>
        <dd>{CROSSINGS.fit(fitness(ship))}</dd>
        <dt>{WATER.name}</dt>
        <dd>{WATER.says[draftOf(ship)]}</dd>
        <dt>{SPOILS_WORDS.needs}</dt>
        <dd>{SPOILS_WORDS.needsRange(least, most)}</dd>
        <dt>{SPOILS_WORDS.crew}</dt>
        <dd>{standingOf(ship).name}</dd>
      </dl>
    </section>
  );
}
