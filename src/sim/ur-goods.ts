import type { Ware } from "../content/claiming";
import type { DriveId } from "../content/drives";
import { HULLS } from "../content/hulls";
import { TAR, UR_PRICES, type UrPurchase } from "../content/ur-goods";
import { newShip } from "./berth";
import { newName } from "./boats";
import { capacity, cargoWeight, roomFor } from "./cargo";
import { levelAtSea, levelOf } from "./experience";
import { barToFit } from "./fittings";
import { AT_REST, hasBerth, moveOver, sailTicks } from "./fleet";
import { canAfford, pay } from "./port";
import { fitDrive } from "./refits";
import { written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { type Game, type GameEvent, type Refusal, refuse, secondsOf } from "./state";
import { hasTemple, templeStands } from "./temples";
import { effectsWith } from "./trades";
import { atCoast, islandById } from "./world";

function waresOn(game: Game, island: number) {
  const land = islandById(game.world, island);
  return written(game.world, land.region)?.wares?.[land.name] ?? [];
}
export function offersOn(game: Game, island: number): UrPurchase[] {
  const offers = waresOn(game, island).filter((w): w is UrPurchase => typeof w === "string");
  if (hasTemple(game.world, island) && templeStands(game, island)) offers.unshift("bitumen");
  return offers;
}
type DriveOffer = Exclude<Ware, UrPurchase>;
export function drivesOn(game: Game, island: number) {
  return waresOn(game, island).filter(
    (w): w is DriveOffer => typeof w !== "string" && (!w.available || w.available(game)),
  );
}
export function barToDrive(game: Game, offer: DriveOffer): Refusal | null {
  const { coin, level, goods } = offer;
  if ("drive" in offer ? game.ship.drive === offer.drive : offer.fitted(game)) return "fitted";
  if (levelOf(game) < level) return "level";
  if (goods && !canAfford(game, goods)) return "short";
  if ("drive" in offer && cargoWeight({ ...game.ship, drive: offer.drive }) > capacity(game))
    return "too-heavy";
  return game.coin < coin ? "no-coin" : null;
}
export function buyDrive(game: Game, wanted: DriveId | { item: string }): GameEvent[] {
  const here = game.ship.anchored && game.world.islands.find((i) => atCoast(i, game.ship));
  if (!here) return refuse("not-now");
  const offer = drivesOn(game, here.id).find((w) =>
    typeof wanted === "string"
      ? "drive" in w && w.drive === wanted
      : "item" in w && w.item === wanted.item,
  );
  if (!offer) return refuse("not-now");
  const why = barToDrive(game, offer);
  if (why) return refuse(why);
  game.coin -= offer.coin;
  if (offer.goods) pay(game, offer.goods);
  if ("item" in offer) return offer.fit(game, seaTools());
  const { drive } = offer;
  return [...fitDrive(game, drive), { type: "refitted", called: game.called, drive }];
}

const wares = {
  bitumen: { good: "bitumen" },
  steam: { drive: "steam" },
  strakes: { gear: "strakes" },
  brig: { hull: "brig" },
  frigate: { hull: "frigate" },
  sloop: { hull: "sloop" },
  tar: { gear: "tar" },
} as const;
export function purchaseLevel(game: Game, island: number, what: UrPurchase) {
  const sea = game.world.regions[islandById(game.world, island).region];
  if (!sea) throw Error("missing sea");
  return levelAtSea(wares[what], sea.difficulty);
}

export function barToPurchase(game: Game, island: number, what: UrPurchase): Refusal | null {
  const level = purchaseLevel(game, island, what);
  if (level && levelOf(game) < level) return "level";
  const { ship } = game;
  if (what === "bitumen" && roomFor(game, what) < 1) return "hold-full";
  if (what === "tar") {
    if (ship.tarred) return "fitted";
    if (!canAfford(game, TAR)) return "short";
  }
  if (what === "steam") {
    if (ship.drive === "steam") return "fitted";
    if (cargoWeight({ ...ship, drive: "steam" }) > capacity(game)) return "too-heavy";
  }
  if (what === "strakes") {
    const bar = barToFit(ship, what);
    if (bar) return bar;
  }
  if (what === "sloop" || what === "brig" || what === "frigate") {
    if (!hasBerth(game, game.home)) return "no-room";
    if (game.people.length > HULLS[what].maxHands) return "crew-full";
  }
  return game.coin < UR_PRICES[what] ? "no-coin" : null;
}

export function buyOnShore(game: Game, what: UrPurchase): GameEvent[] {
  const { world, ship } = game;
  const here =
    ship.anchored &&
    world.islands.find((i) => atCoast(i, ship) && offersOn(game, i.id).includes(what));
  if (!here) return refuse("not-now");
  const why = barToPurchase(game, here.id, what);
  if (why) return refuse(why);
  const coin = UR_PRICES[what];
  game.coin -= coin;
  switch (what) {
    case "bitumen":
      ship.hold.bitumen++;
      return [{ type: "bought", good: what, amount: 1, coin }];
    case "tar":
      pay(game, TAR);
      ship.tarred = true;
      return [];
    case "steam":
      return [...fitDrive(game, what), { type: "refitted", called: game.called, drive: what }];
    case "strakes":
      ship.gear.push(what);
      return [];
    case "brig":
    case "frigate":
    case "sloop": {
      const next = newShip(world, here, secondsOf(game), 0, what);
      next.hands = Math.max(0, HULLS[what].minHands - ship.hands);
      moveOver(ship, next, HULLS[what].hold + effectsWith(game, next).hold);
      const called = newName(game, game.rng);
      const ready = game.tick + sailTicks(ship.kind, ship, islandById(world, game.home));
      Object.assign(ship, AT_REST);
      game.laidUp.push({ ship, called: game.called, island: game.home, how: "coming", ready });
      game.ship = next;
      game.called = called;
      game.work = null;
      delete game.course;
      return [{ type: "launched", called, hull: what, island: here.id }];
    }
  }
}
