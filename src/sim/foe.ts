import type { BattleAct, Game } from "./state";

/** The next thing this fighter should do. Ask again after each act until it says to end the turn. */
export function chooseAct(_game: Game, _who: number): BattleAct {
  return { do: "end" }; // T-306
}
