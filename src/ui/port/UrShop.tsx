import { listGoods } from "../../app/words";
import { needsLevel } from "../../content/levels";
import { REFUSED } from "../../content/text";
import { TAR, UR_PRICES, UR_SHOP as W } from "../../content/ur-goods";
import { isBurned } from "../../sim/temples";
import { barToDrive, barToPurchase, drivesOn, offersOn, purchaseLevel } from "../../sim/ur-goods";
import { heronHere } from "../../sim/ur-people";
import { Choice } from "../Choice";
import { Offers } from "../Conversation";
import type { Section } from "./section";

export function UrShop({ game, order, island }: Section & { island: number }) {
  const offers = offersOn(game, island);
  const pit = isBurned(game, island);
  const drives = drivesOn(game, island);
  if (!pit && !offers.length && !drives.length) return <Offers game={game} order={order} />;
  return (
    <section>
      <Offers game={game} order={order} />
      {(pit || offers.includes("bitumen")) && <p>{W.aboard(game.ship.hold.bitumen, game.coin)}</p>}
      {drives.map((w) => {
        const why = barToDrive(game, w);
        return (
          <Choice
            key={"drive" in w ? w.drive : w.item}
            name={w.name}
            says={[W.costs(W.coin(w.coin)), w.about, why && REFUSED[why]].filter(Boolean).join(" ")}
            can={!why}
            onChoose={() =>
              order(
                "drive" in w
                  ? { type: "sea-buy", drive: w.drive }
                  : { type: "sea-buy", item: w.item },
              )
            }
          />
        );
      })}
      {pit && <p>{W.dug}</p>}
      <div class="choices one">
        {offers.map((what) => {
          const level = purchaseLevel(game, island, what);
          const why = barToPurchase(game, island, what);
          const cost = what === "tar" ? listGoods(TAR) : W.coin(UR_PRICES[what]);
          const about =
            what === "sloop" && heronHere(game, island)
              ? W.sloop
              : what === "frigate" && game.claims.forced.includes(island)
                ? W.about.brig
                : W.about[what];
          return (
            <Choice
              key={what}
              name={W.names[what]}
              says={[
                W.costs(cost),
                level && needsLevel(level),
                about,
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
