import { type Game, obey } from "../../src/sim/game";
import { banks } from "../../src/sim/seas/the-united";

export function required<T>(value: T | null | undefined): T {
  if (value == null) throw Error("missing fixture for The United");
  return value;
}

/** At Datum with the other nine islands held, return to the girl's question. */
export function waitAtDatum(game: Game, island: number) {
  const facts = required(game.seas["The United"]).facts;
  const shoals = banks(required(game.world.regions[game.region])).filter((b) => b.feet === 11);
  for (const b of shoals) facts[b.stuck] = true;
  facts.grounded = shoals.length;
  facts.won = true;
  obey(game, { type: "respond", island, step: "conflict", choice: 0 });
  facts.waiting = true;
}
