import { listGoods } from "../../app/words";
import { needsLevel } from "../../content/levels";
import { REFUSED } from "../../content/text";
import { TAR, UR_PRICES, UR_SHOP as W } from "../../content/ur-goods";
import { isBurned } from "../../sim/temples";
import { barToPurchase, offersOn, purchaseLevel } from "../../sim/ur-goods";
import { Choice } from "../Choice";
import { Offers } from "../Conversation";
import type { Section } from "./section";

export function UrShop({ game, order, island }: Section & { island: number }) {
  const offers = offersOn(game, island);
  const pit = isBurned(game, island);
  if (!pit && !offers.length) return <Offers game={game} order={order} />;
  return (
    <section>
      <Offers game={game} order={order} />
      <p>{W.aboard(game.ship.hold.bitumen, game.coin)}</p>
      {pit && <p>{W.dug}</p>}
      <div class="choices one">
        {offers.map((what) => {
          const level = purchaseLevel(game, island, what);
          const why = barToPurchase(game, island, what);
          const cost = what === "tar" ? listGoods(TAR) : W.coin(UR_PRICES[what]);
          return (
            <Choice
              key={what}
              name={W.names[what]}
              says={[
                W.costs(cost),
                level && needsLevel(level),
                W.about[what],
                why && why !== "level" && REFUSED[why],
              ]
                .filter(Boolean)
                .join(" ")}
              can={!why}
              onChoose={() => order({ type: "ur-buy", what })}
            />
          );
        })}
      </div>
    </section>
  );
}
