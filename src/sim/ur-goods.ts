import { type Sale, SEA_CLAIMS } from "../content/claiming";
import { HULLS, type HullId } from "../content/hulls";
import { needsLevel } from "../content/levels";
import { TAR, UR_PRICES, type UrPurchase } from "../content/ur-goods";
import { newShip } from "./berth";
import { newName } from "./boats";
import { capacity, cargoWeight, roomFor } from "./cargo";
import { levelAtSea, levelOf } from "./experience";
import { barToFit } from "./fittings";
import { AT_REST, hasBerth, moveOver, sailTicks } from "./fleet";
import { sold } from "./launch";
import { canAfford, isShut, pay } from "./port";
import { fitDrive } from "./refits";
import { remember, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { closed } from "./seas/blue-effects";
import { available, receive } from "./seas/things";
import { type Command, type Game, type GameEvent, type Refusal, refuse, secondsOf } from "./state";
import { hasTemple, templeStands } from "./temples";
import { effectsWith } from "./trades";
import { atCoast, type Island, islandById } from "./world";

function waresOn(game: Game, island: number) {
  const land = islandById(game.world, island);
  const local = written(game.world, land.region)?.wares?.[land.name] ?? [];
  return (game.home === island && game.harbour.market) ||
    (game.world.ports.some((p) => p.island === island) && !isShut(game, island))
    ? [...local, ...SEA_CLAIMS.flatMap((s) => s.marketWare ?? [])]
    : local;
}
export function offersOn(game: Game, island: number): UrPurchase[] {
  if (closed(game, island)) return [];
  const offers = waresOn(game, island).filter((w): w is UrPurchase => typeof w === "string");
  if (hasTemple(game.world, island) && templeStands(game, island)) offers.unshift("bitumen");
  return offers;
}
export function salesOn(game: Game, island: number) {
  if (closed(game, island)) return [];
  return waresOn(game, island)
    .filter((w): w is Sale => typeof w !== "string" && (!w.available || w.available(game)))
    .map((w) => ({
      ...w,
      about: [
        w.showLevel !== false && w.level > 1 && needsLevel(w.level),
        game.claims.forced.includes(island) && w.short ? w.short : w.about,
      ]
        .filter(Boolean)
        .join(" "),
      command:
        "drive" in w
          ? { type: "sea-buy" as const, drive: w.drive }
          : { type: "sea-buy" as const, item: w.item },
    }));
}
function shipBar(game: Game, hull: HullId): Refusal | null {
  if (!hasBerth(game, game.home)) return "no-room";
  return game.people.length > HULLS[hull].maxHands ? "crew-full" : null;
}
export function barToSale(game: Game, island: number, sale: Sale): Refusal | null {
  if ("drive" in sale && sale.fittedFirst && game.ship.drive === sale.drive) return "fitted";
  if ("fitted" in sale && sale.fitted(game)) return "fitted";
  if (levelOf(game) < sale.level) return "level";
  if (sale.goods && !canAfford(game, sale.goods)) return "short";
  if ("drive" in sale) {
    const { drive } = sale;
    if (game.ship.drive === drive) return "fitted";
    if (cargoWeight({ ...game.ship, drive }) > capacity(game)) return "too-heavy";
  } else if ("gives" in sale) {
    const { gives } = sale;
    if ("good" in gives) {
      if (!roomFor(game, gives.good)) return "hold-full";
    } else if ("thing" in gives) {
      if (!available(game, gives.thing)) return "fitted";
    } else if ("fact" in gives) {
      const sea = written(game.world, islandById(game.world, island).region);
      if (sea && game.seas[sea.sea]?.facts[gives.fact]) return "fitted";
    } else {
      const bar = "hull" in gives ? shipBar(game, gives.hull) : barToFit(game.ship, gives.gear);
      if (bar) return bar;
    }
  }
  return game.coin < sale.coin ? "no-coin" : null;
}
export function buyAtSea(game: Game, command: Extract<Command, { type: "sea-buy" }>): GameEvent[] {
  const here = game.ship.anchored && game.world.islands.find((i) => atCoast(i, game.ship));
  if (!here) return refuse("not-now");
  const sea = written(game.world, here.region);
  const sale = salesOn(game, here.id).find((w) =>
    "drive" in w
      ? "drive" in command && w.drive === command.drive
      : "item" in command && w.item === command.item,
  );
  if (!sale || (!sea && !("fit" in sale))) return refuse("not-now");
  const why = barToSale(game, here.id, sale);
  if (why) return refuse(why);
  game.coin -= sale.coin;
  if (sale.goods) pay(game, sale.goods);
  if ("fit" in sale) return sale.fit(game, seaTools());
  sold(game, here, "drive" in sale ? sale.drive : sale.item);
  if ("drive" in sale)
    return [
      ...fitDrive(game, sale.drive),
      { type: "refitted", called: game.called, drive: sale.drive },
    ];
  const { gives } = sale;
  if ("hull" in gives) return launch(game, here, gives.hull);
  if ("gear" in gives) {
    game.ship.gear.push(gives.gear);
    return [];
  }
  if (!sea) throw Error("missing sea");
  const m = remember(game, sea);
  if ("good" in gives) game.ship.hold[gives.good]++;
  else if ("thing" in gives) receive(game, gives.thing);
  else m.facts[gives.fact] = true;
  return [{ type: "claim-log", text: gives.line }];
}
function launch(game: Game, here: Island, what: HullId): GameEvent[] {
  const { world, ship } = game;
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

const wares = {
  lamp: { gear: "bigLamp" },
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
  if (what === "lamp") {
    const why = barToFit(ship, "bigLamp");
    if (why) return why;
  }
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
    const bar = shipBar(game, what);
    if (bar) return bar;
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
  sold(game, here, what);
  switch (what) {
    case "lamp":
      ship.gear.push("bigLamp");
      return [];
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
    case "sloop":
      return launch(game, here, what);
  }
}
