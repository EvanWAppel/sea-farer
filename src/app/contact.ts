import { ARCADIA, CLARA } from "../content/arcadia";
import { CONTACTS } from "../content/contacts";
import { CLAIM, STABILITY } from "../content/holdings";
import type { Welcome } from "../content/reception";
import { holdingOn, portOn } from "../sim/holdings";
import type { Game } from "../sim/state";
import { islandById } from "../sim/world";

export function contactOn(game: Game, island: number) {
  const { name } = islandById(game.world, island);
  if (island === game.home && name === ARCADIA) return CLARA;
  return CONTACTS.find((c) => c.island === name || c.previous === name) ?? null;
}

export function moodOn(game: Game, island: number): Welcome {
  if (island === game.home) return "warm";
  const market = portOn(game, island);
  if (market)
    return market.goodwill < 0 ? "wary" : market.goodwill >= CLAIM.goodwill ? "warm" : "neutral";
  const local = holdingOn(game, island);
  if (!local) return "neutral";
  return local.stability < STABILITY.falls.grumbling
    ? "wary"
    : local.stability >= STABILITY.start.outpost
      ? "warm"
      : "neutral";
}
