import { PLACE } from "../content/text";
import { landOf } from "../sim/regions";
import type { Game } from "../sim/state";
import type { Region } from "../sim/world";

/**
 * A place has two names (PRD §12, D-066), and who is speaking decides which is used.
 *
 * The official one is what the chart prints. It is for labels and headings, for anything an official
 * or a power says, and for a warning the player has to act on, which has to match the chart.
 * The crew's is for the ship's log, and for what the crew, captains, traders and pirates say.
 */
type Charted = Pick<Game, "world">;

function regionById({ world }: Charted, id: number): Region {
  const region = world.regions[id];
  if (!region) throw new Error(`no region ${id}`);
  return region;
}

/** An island as the chart has it. */
export const officialName = (game: Charted, island: number): string => landOf(game, island).name;

/** An island as the crew has it. */
export const crewName = (game: Charted, island: number): string => landOf(game, island).nick;

/** A region as the chart has it. */
export const officialRegion = (game: Charted, region: number): string =>
  regionById(game, region).name;

/** A region as the crew has it. */
export const crewRegion = (game: Charted, region: number): string => regionById(game, region).nick;

/** The crew's name with the chart's beside it: for talk that sends the player to the chart to find it. */
export const chartedName = (game: Charted, island: number): string =>
  PLACE.charted(crewName(game, island), officialName(game, island));

/** The quiet second line of a card about an island, under the chart's name for it. */
export const crewCallsIt = (game: Charted, island: number): string =>
  PLACE.crewCalls(crewName(game, island));
