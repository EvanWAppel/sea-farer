import { HUB_WORDS } from "../content/hub-words";
import type { GameEvent } from "../sim/state";

export type HubEvent = Extract<GameEvent, { type: "hub-cleared" | "hub-shut" }>;

/** A notice about the hub, for what has no page of its own. */
export const hubLine = (event: HubEvent): string =>
  event.type === "hub-cleared"
    ? HUB_WORDS.cleared
    : HUB_WORDS.shut(event.days === 1 ? "a day" : `${event.days} days`);
