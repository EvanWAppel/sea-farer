import type { FittingId } from "../content/fittings";
import { GOODS, type Good } from "../content/goods";
import type { HullId } from "../content/hulls";
import { TICKS_PER_SECOND } from "../content/tuning";
import { givePassage } from "../sim/deep-passage";
import { newGame, step } from "../sim/game";
import { sailToward } from "../sim/pilot";
import { repairBill } from "../sim/port";
import { outerBand } from "../sim/regions";
import { isRich, moodOf, type Site, siteInReach } from "../sim/sites";
import { isHeld } from "../sim/state";
import { atCoast, islandById } from "../sim/world";
import { anchorage, offCoast, walkOn, wayRound } from "./bot";
import { deal, flee } from "./hunt";
import { shelter } from "./shelter";

/** A ship to send out, with its crew and what is fitted. */
export interface Outfit {
  kind: HullId;
  hands: number;
  gear: FittingId[];
}

/** How one trip from home to a site and back went. */
export interface Trip {
  /** What came back is worth, less what was eaten and what mending the ship takes. */
  coin: number;
  minutes: number;
  hull: number;
  rig: number;
  lost: boolean;
}

/** Provisions packed for each hand. */
const PACKED = 4;
const LIMIT = 25 * 60 * TICKS_PER_SECOND;

/** Sail from home to a site everybody knows about, work it until it minds or the hold is full, and go home. */
export function trip(seed: string, { kind, hands, gear }: Outfit, site: number): Trip {
  const game = newGame(seed);
  givePassage(game);
  const { ship, world } = game;
  Object.assign(ship, { kind, hands, gear: [...gear] });
  const packed = hands * PACKED;
  ship.hold.provisions = packed;
  for (const h of world.hazards) h.known = true;
  const goal = world.sites[site] as Site;
  const home = islandById(world, game.home);
  let isDone = false;
  while (game.tick < LIMIT && game.losses === 0) {
    const card = game.tale && [walkOn(game.tale.id)];
    const urgent = card ?? deal(game, false) ?? flee(game, false);
    if (urgent) step(game, urgent);
    else if (!isDone && ship.anchored && siteInReach(game)?.id === site) {
      const events = step(game, game.work ? [] : [{ type: "work", on: true }]);
      isDone = events.some((e) =>
        ["hold-full", "site-empty", "site-shut", "refused"].includes(e.type),
      );
      if (moodOf(goal) === 2) isDone = true;
    } else if (isDone && atCoast(home, ship)) break;
    else {
      const at = isDone
        ? offCoast(game, home.id, Math.atan2(ship.y - home.y, ship.x - home.x))
        : anchorage(game, goal);
      const isThere = !isDone && siteInReach(game)?.id === site;
      step(
        game,
        isThere
          ? [{ type: "anchor", down: true }]
          : shelter(game, sailToward(game, wayRound(game, at))),
      );
    }
    for (let i = 1; i < 5 && !isHeld(game); i++) step(game, []);
  }
  const worth = (Object.keys(ship.hold) as Good[]).reduce(
    (sum, good) => sum + ship.hold[good] * GOODS[good].value,
    0,
  );
  const bill = repairBill(game);
  const mending =
    "coin" in bill
      ? bill.coin
      : (Object.entries(bill) as [Good, number][]).reduce(
          (sum, [good, n]) => sum + n * GOODS[good].value,
          0,
        );
  const isLost = game.losses > 0 || game.tick >= LIMIT;
  return {
    coin: isLost ? 0 : worth - packed * GOODS.provisions.value - mending,
    minutes: game.tick / TICKS_PER_SECOND / 60,
    hull: 100 - ship.hull,
    rig: 100 - ship.rig,
    lost: isLost,
  };
}

/** The sites worth comparing on a planet: easy rim sites and rich ones on the hard rim. */
export function sitesToTry(seed: string): { easy: Site[]; hard: Site[] } {
  const { world } = newGame(seed);
  const rim = world.sites.filter((s) => world.regions[s.region]?.ring === "rim");
  return {
    easy: rim.filter((s) => outerBand({ world }, s.region) === "easy"),
    hard: rim.filter((s) => outerBand({ world }, s.region) === "hard" && isRich(s)),
  };
}
