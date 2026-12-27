import { daysUntil } from "../../app/words";
import { ASHORE } from "../../content/empire-words";
import { BUILDING_IDS, BUILDINGS, type Building, type BuildingId } from "../../content/holdings";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { canAfford } from "../../sim/port";
import type { Holding } from "../../sim/state";
import { Needs } from "../port/Needs";
import type { Section } from "../port/section";

/** What stands on an island, what is going up, and what could. */
export function Buildings({ game, holding, order }: Section & { holding: Holding }) {
  return (
    <section aria-label={ASHORE.buildings}>
      <h3>{ASHORE.buildings}</h3>
      {holding.building && <p class="job">{ASHORE.oneAtATime}</p>}
      <ul class="recipes">
        {BUILDING_IDS.map((id) => (
          <BuildingLine key={id} id={id} game={game} holding={holding} order={order} />
        ))}
      </ul>
    </section>
  );
}

/** How a building stands already, in a word, or null if it could be built. */
function stateOf(game: Game, holding: Holding, id: BuildingId): string | null {
  const { island, buildings, building } = holding;
  if (buildings.includes(id)) return ASHORE.built;
  if (id === "harbour" && game.world.ports.some((p) => p.island === island)) return ASHORE.comes;
  return building?.id === id ? ASHORE.underWay(daysUntil(game, building.ready)) : null;
}

function BuildingLine(props: Section & { id: BuildingId; holding: Holding }) {
  const { id, game, holding, order } = props;
  const { name, about, needs, days }: Building = BUILDINGS[id];
  const state = stateOf(game, holding, id);
  return (
    <li data-testid={`building-${id}`}>
      <div>
        <strong>{name}</strong> {!state && <small>{PORT.days(days)}</small>}
        <p>{about}</p>
        {!state && <Needs game={game} needs={needs} />}
      </div>
      {state ? (
        <em>{state}</em>
      ) : (
        <button
          type="button"
          aria-label={`${ASHORE.build}: ${name}`}
          disabled={holding.building !== null || !canAfford(game, needs)}
          onClick={() => order({ type: "build", building: id })}
        >
          {ASHORE.build}
        </button>
      )}
    </li>
  );
}
