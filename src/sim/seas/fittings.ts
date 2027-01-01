import type { SeaClaims } from "../../content/claiming";
import { SEA as porch } from "../../content/seas/fixing-to-words";
import { SEA as nobles } from "../../content/seas/much-obliged-words";
import type { Game, GameEvent } from "../state";

/** A fitting stays on its ship when the player changes command. */
function fitting(sea: string, fact: string) {
  const key = (g: Game) => `${fact}:${g.called}`;
  const fitted = (g: Game) => g.seas[sea]?.facts[key(g)] === true;
  function remove(g: Game) {
    const f = g.seas[sea]?.facts;
    if (f) delete f[key(g)];
  }
  const onLoss: SeaClaims["onLoss"] = (g, cargo) => {
    if (!cargo) remove(g);
  };
  function sale(line: string) {
    return {
      fitted,
      fit(g: Game): GameEvent[] {
        const m = g.seas[sea];
        if (!m) throw Error(sea);
        m.facts[key(g)] = true;
        return [{ type: "claim-log", text: line }];
      },
    };
  }
  // Older saves recorded the purchase without the ship's name.
  function restore(g: Game) {
    const f = g.seas[sea]?.facts;
    if (f?.[fact] === true) {
      f[key(g)] = true;
      delete f[fact];
    }
  }
  return { fitted, remove, onLoss, sale, restore };
}
export const patch = fitting(porch, "patch");
export const lance = fitting(nobles, "lance");
