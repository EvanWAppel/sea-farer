import { HULLS } from "../content/hulls";
import { UR_CONTACTS } from "../content/ur-gamesh";
import { TAR, UR_PRICES, type UrPurchase } from "../content/ur-goods";
import { newShip } from "./berth";
import { newName } from "./boats";
import { capacity, cargoWeight, roomFor } from "./cargo";
import { AT_REST, hasBerth, moveOver, sailTicks } from "./fleet";
import { canAfford, pay } from "./port";
import { fitDrive } from "./refits";
import { type Game, type GameEvent, type Refusal, refuse, secondsOf } from "./state";
import { hasTemple, templeStands } from "./temples";
import { effectsWith } from "./trades";
import { atCoast, islandById } from "./world";

export function offersOn(game: Game, island: number): UrPurchase[] {
  if (!hasTemple(game.world, island)) return [];
  const { name } = islandById(game.world, island);
  const offers: UrPurchase[] = templeStands(game, island) ? ["bitumen"] : [];
  if (name === UR_CONTACTS[2].island) offers.push("tar", "sloop");
  if (name === UR_CONTACTS[6].island) offers.push("steam");
  return offers;
}

export function barToPurchase(game: Game, what: UrPurchase): Refusal | null {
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
  if (what === "sloop") {
    if (!hasBerth(game, game.home)) return "no-room";
    if (game.people.length > HULLS.sloop.maxHands) return "crew-full";
  }
  return game.coin < UR_PRICES[what] ? "no-coin" : null;
}

export function buyOnShore(game: Game, what: UrPurchase): GameEvent[] {
  const { world, ship } = game;
  const here =
    ship.anchored &&
    world.islands.find((i) => atCoast(i, ship) && offersOn(game, i.id).includes(what));
  if (!here) return refuse("not-now");
  const why = barToPurchase(game, what);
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
    case "sloop": {
      const next = newShip(world, here, secondsOf(game), 0, what);
      next.hands = Math.max(0, HULLS.sloop.minHands - ship.hands);
      moveOver(ship, next, HULLS.sloop.hold + effectsWith(game, next).hold);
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
