import { Fragment } from "preact";
import { GOODS, type Good, type Goods } from "../../content/goods";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { toHand } from "../../sim/port";

/** What something takes, next to how much of it is to hand. */
export function Needs({ game, needs }: { game: Game; needs: Partial<Goods> }) {
  return (
    <p class="needs">
      {PORT.needs}{" "}
      {(Object.entries(needs) as [Good, number][]).map(([good, n]) => (
        <Fragment key={good}>
          <span class={toHand(game, good) < n ? "alarm" : ""}>
            {GOODS[good].name} {toHand(game, good)}/{n}
          </span>{" "}
        </Fragment>
      ))}
    </p>
  );
}
