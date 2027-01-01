import { ARCADIA, CLARA } from "../content/arcadia";
import { CONTACTS } from "../content/contacts";
import { CLAIM, STABILITY } from "../content/holdings";
import type { Welcome } from "../content/reception";
import { UR_GAMESH } from "../content/ur-gamesh";
import { holdingOn, portOn } from "../sim/holdings";
import type { Game } from "../sim/state";
import { atCoast, islandById } from "../sim/world";

/** A visit without a market or a settlement. No stores or harbour services come with it. */
export function visitHere(game: Game) {
  if (!game.ship.anchored) return null;
  const island = game.world.islands.find(
    (i) => game.world.regions[i.region]?.name === UR_GAMESH && atCoast(i, game.ship),
  );
  if (!island || portOn(game, island.id) || holdingOn(game, island.id)) return null;
  const person = contactOn(game, island.id);
  return person && { island, person };
}

export function contactOn(game: Game, island: number) {
  const { name } = islandById(game.world, island);
  if (island === game.home && name === ARCADIA) return CLARA;
  return CONTACTS.find((c) => c.island === name) ?? null;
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
