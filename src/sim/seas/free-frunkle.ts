import { FRUNKLE } from "../../content/seas/free-frunkle";
import { TOWN } from "../../content/seas/mai-tai-words";
import type { Game } from "../state";

export function graffiti(g: Game, first = FRUNKLE.first): [string] | [string, string] {
  return g.seas[TOWN]?.facts.free ? [first, FRUNKLE.after] : [first];
}
export function inscription(g: Game, island: string, opening?: string) {
  // Some seas already put the first line in their own sign or scenery.
  if (opening?.includes(FRUNKLE.first))
    return opening.includes(FRUNKLE.after) ? undefined : graffiti(g)[1];
  const where = FRUNKLE.spots[island];
  if (where) return [where, ...graffiti(g)].join(" · ");
}
