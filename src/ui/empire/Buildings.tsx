import { barTo, whyNot } from "../../app/trial";
import { daysUntil } from "../../app/words";
import { ASHORE } from "../../content/empire-words";
import { BUILDING_IDS, BUILDINGS, type Building, type BuildingId } from "../../content/holdings";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import type { Holding } from "../../sim/state";
import { Press } from "../Press";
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
  const bar = state ? null : barTo(game, { type: "build", building: id });
  return (
    <li data-testid={`building-${id}`}>
      <div>
        <strong>{name}</strong> {!state && <small>{PORT.days(days)}</small>}
        <p>{about}</p>
        {!state && <Needs game={game} needs={needs} />}
        {/* What it takes shows what is short, and the heading that they are busy. */}
        {bar && bar !== "short" && bar !== "busy" && <p class="bar-to">{whyNot("build", bar)}</p>}
      </div>
      {state ? (
        <em>{state}</em>
      ) : (
        <Press
          label={`${ASHORE.build}: ${name}`}
          can={bar === null}
          onPress={() => order({ type: "build", building: id })}
        >
          {ASHORE.build}
        </Press>
      )}
    </li>
  );
}
