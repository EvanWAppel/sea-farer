import { TOWN } from "../../content/seas/mai-tai-words";
import type { Game } from "../state";

/** Loosi counts each reason. The other warlords need only one. Plongar likes the rail. */
export function warlordWariness(g: Game, perks: readonly string[], likesRail = false) {
  const admiral = g.seas[TOWN]?.facts;
  return (
    Number(perks.includes("Devout")) +
    Number(perks.includes("Bureaucrat")) +
    Number(!likesRail && perks.includes("Handrail")) +
    Number(admiral?.ending === "poured" && !admiral.done)
  );
}
