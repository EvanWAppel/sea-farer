import { EDGE_WORDS } from "../content/edge-words";
import { GOODS } from "../content/goods";
import type { Game, GameEvent } from "../sim/state";

export type EdgeEvent = Extract<
  GameEvent,
  {
    type:
      | "hazard-seen"
      | "hazard"
      | "relic-seen"
      | "relic-fed"
      | "relic-stopped"
      | "beast-seen"
      | "beast-gone"
      | "beast-ate";
  }
>;

const byId = <T extends { id: number }>(all: readonly T[], id: number): T => {
  const found = all.find((t) => t.id === id);
  if (!found) throw new Error(`nothing at the edge has the number ${id}`);
  return found;
};

/** What to say about something at the edge. `urgent` is for what is worth slowing down for. */
export function edgeLine(
  { world }: Pick<Game, "world">,
  event: EdgeEvent,
): { text: string; urgent: boolean } {
  switch (event.type) {
    case "hazard-seen":
      return {
        text: EDGE_WORDS.hazardSeen(byId(world.hazards, event.hazard).kind),
        urgent: true,
      };
    case "hazard":
      return { text: EDGE_WORDS.hazard[byId(world.hazards, event.hazard).kind], urgent: true };
    case "relic-seen":
      return { text: EDGE_WORDS.relicSeen(byId(world.relics, event.relic).kind), urgent: false };
    case "relic-fed":
      return { text: EDGE_WORDS.relicFed(byId(world.relics, event.relic).kind), urgent: false };
    case "relic-stopped":
      return { text: EDGE_WORDS.relicStopped(byId(world.relics, event.relic).kind), urgent: false };
    case "beast-seen":
      return { text: EDGE_WORDS.beastSeen(event.beast), urgent: true };
    case "beast-gone":
      return { text: EDGE_WORDS.beastGone(event.beast), urgent: false };
    case "beast-ate":
      return { text: EDGE_WORDS.beastAte(event.amount, GOODS[event.good].name), urgent: false };
  }
}
