import { MATCH } from "../content/boats";
import { BATTLE } from "../content/fight-words";
import { AT_WORKS } from "../content/hub-words";
import type { Effects } from "../content/trades";
import type { Side } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { nextPush } from "../sim/works";
import { lossFrom } from "./log";
import { type Scene, volleyAt } from "./replay";

/** Count the ships still fighting, as in the warning at sea, at the point shown in the replay. */
export function balanceOf(scene: Scene, flagship: Effects) {
  const strength = { you: 0, them: 0 };
  for (const ship of scene.fighters) {
    if (ship.out === null)
      strength[ship.side] += strengthOf(ship, ship.boat === null ? flagship : undefined, "warning");
  }
  const rounds = nextPush(scene);
  const ratio = strength.them / strength.you;
  const verdict =
    ratio >= MATCH.stronger
      ? BATTLE.losing
      : ratio >= MATCH.even
        ? BATTLE.even
        : BATTLE.aheadInFight;
  return {
    ...strength,
    words:
      scene.works && rounds !== null
        ? AT_WORKS.warning(scene.works.needs - scene.works.done, rounds, strength.them > 0)
        : verdict,
    losses: { you: lastLoss(scene, "you"), them: lastLoss(scene, "them") },
  };
}

/** Keep each side's most recent incoming volley, even after the other side replies. */
function lastLoss(scene: Scene, side: Side): string {
  const { log, fighters } = scene;
  const last = log.findLastIndex((n) => n.what === "fired" && fighters[n.at]?.side === side);
  const shot = volleyAt(log, last);
  return shot ? lossFrom(scene, shot) || BATTLE.noLoss : "";
}
