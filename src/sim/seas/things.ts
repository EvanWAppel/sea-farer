import { OPPOSITE } from "../../content/names";
import { rules as countess, SEA as dinner } from "../../content/seas/over-my-dead-body-words";
import { giver, type Thing } from "../../content/seas/things";
import type { Game } from "../state";

// Keep each item under its original giver's saved fact. Looking for it must
// never create a memory of a place the player hasn't visited.
export function carrying(g: Game, thing: Thing) {
  return g.seas[giver[thing]]?.facts[thing] === true;
}

export function available(g: Game, thing: Thing) {
  return g.seas[giver[thing]]?.facts[thing] === undefined;
}

export function receive(g: Game, thing: Thing) {
  const m = g.seas[giver[thing]];
  if (!m || !available(g, thing)) throw Error("Unavailable gift");
  m.facts[thing] = true;
  return [];
}

export function spend(g: Game, thing: Thing) {
  const m = g.seas[giver[thing]];
  if (!m || !carrying(g, thing)) throw Error("Missing gift");
  if (thing === "spare") m.facts.spare = false;
  else delete m.facts[thing];
}

export function canBuyBox(g: Game) {
  return (
    !g.seas[dinner]?.facts.box &&
    !g.claims.things.includes(countess.box) &&
    !g.ship.hold.longBox &&
    !g.laidUp.some((b) => b.ship.hold.longBox) &&
    !g.captains.some((c) => c.ship.hold.longBox) &&
    (g.testing || !g.stores.longBox) &&
    !g.holdings.some((h) => h.stores.longBox)
  );
}

export const hornUntil = (g: Game) => Number(g.seas[OPPOSITE]?.facts.horn ?? 0);
export const sounding = (g: Game) => hornUntil(g) > g.tick;
