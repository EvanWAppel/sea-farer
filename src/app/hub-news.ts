import { HUB_WORDS } from "../content/hub-words";
import type { Game, GameEvent } from "../sim/state";
import { shortOf } from "./powers";
import { listed } from "./words";

export type HubEvent = Extract<
  GameEvent,
  { type: "hub-open" | "hub-cleared" | "hub-shut" | "hub-asks" | "won" }
>;

/** A notice about the hub, or null for what has a page of its own. */
export function hubLine(_game: Game, event: HubEvent): string | null {
  switch (event.type) {
    case "hub-open":
      return HUB_WORDS.opens(listed(event.alarmed.map(shortOf)));
    case "hub-cleared":
      return HUB_WORDS.cleared;
    case "hub-shut":
      return HUB_WORDS.shut(event.days === 1 ? "a day" : `${event.days} days`);
    case "hub-asks":
      return HUB_WORDS.asks;
    case "won":
      return null;
  }
}
