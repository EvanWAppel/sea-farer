import { FRUNKLE } from "../../content/seas/free-frunkle";
import { TOWN } from "../../content/seas/mai-tai-words";
import type { Game } from "../state";

export function graffiti(g: Game) {
  return g.seas[TOWN]?.facts.free ? [FRUNKLE.first, FRUNKLE.after] : [FRUNKLE.first];
}
export function inscription(g: Game, island: string) {
  const where = FRUNKLE.spots[island];
  if (where) return [where, ...graffiti(g)].join(" · ");
}
