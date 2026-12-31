import { EDGE_WORDS } from "../content/edge-words";
import { GOODS } from "../content/goods";
import type { Game, GameEvent } from "../sim/state";
import { worksOf } from "./drives";
import { wordsFor } from "./words";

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
      | "beast-ate"
      | "beast-fed"
      | "beast-brought"
      | "beast-leaving"
      | "carried-off";
  }
>;

const byId = <T extends { id: number }>(all: readonly T[], id: number): T => {
  const found = all.find((t) => t.id === id);
  if (!found) throw new Error(`nothing at the edge has the number ${id}`);
  return found;
};

/** What to say about something at the edge. `urgent` is for what is worth slowing down for. */
export function edgeLine(
  { world, region, ship }: Pick<Game, "world" | "region" | "ship">,
  event: EdgeEvent,
): { text: string; urgent: boolean } {
  switch (event.type) {
    case "hazard-seen":
      return {
        text: EDGE_WORDS.hazardSeen(byId(world.hazards, event.hazard).kind),
        urgent: true,
      };
    case "hazard": {
      const { kind } = byId(world.hazards, event.hazard);
      const { light, ...others } = EDGE_WORDS.hazard;
      const scale = kind === "light" ? light[worksOf(ship)] : others[kind];
      return { text: wordsFor(event.hull + event.rig, scale), urgent: true };
    }
    case "relic-seen":
      return { text: EDGE_WORDS.relicSeen(byId(world.relics, event.relic).kind), urgent: false };
    case "relic-fed":
      return { text: EDGE_WORDS.relicFed[byId(world.relics, event.relic).kind], urgent: false };
    case "relic-stopped": {
      const relic = byId(world.relics, event.relic);
      // The sea or the wind is about to be different for anybody who is there.
      const isHere = relic.region === region && relic.kind !== "ear";
      return { text: EDGE_WORDS.relicStopped[relic.kind], urgent: isHere };
    }
    case "beast-seen":
      return { text: EDGE_WORDS.beastSeen(event.beast), urgent: true };
    case "beast-gone":
      return { text: EDGE_WORDS.beastGone[event.beast], urgent: false };
    case "beast-ate":
      return { text: EDGE_WORDS.beastAte(event.amount), urgent: false };
    case "beast-fed":
      return { text: EDGE_WORDS.beastFed, urgent: false };
    case "beast-brought":
      return { text: EDGE_WORDS.beastBrought(GOODS[event.good].name), urgent: false };
    case "beast-leaving":
      return { text: EDGE_WORDS.beastLeaving, urgent: true };
    case "carried-off":
      return { text: EDGE_WORDS.carriedOff, urgent: true };
  }
}
