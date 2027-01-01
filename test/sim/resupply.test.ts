import { expect, it } from "vitest";
import { GOOD_IDS, GOODS } from "../../src/content/goods";
import { LOCAL } from "../../src/content/reasonable";
import {
  addedWeight,
  bunker,
  capacity,
  cargoWeight,
  freight,
  noGoods,
  roomFor,
} from "../../src/sim/cargo";
import { embark, obey } from "../../src/sim/game";
import { depotHere } from "../../src/sim/holdings";
import { gameAtHolding } from "../helpers/holdings";

it("packs eighteen provisions and eight fuel without using ordinary cargo room", () => {
  const g = embark("full", "steam");
  g.ship.hold = noGoods();
  const cap = capacity(g);
  expect(roomFor(g, "provisions")).toBe(18 + Math.floor(cap / GOODS.provisions.weight));
  const load = { provisions: 19, coal: 6, timber: 4 };
  expect(addedWeight(load, g.ship)).toBe(GOODS.provisions.weight + 2 * GOODS.timber.weight);
  Object.assign(g.ship.hold, load);
  expect(freight(g.ship)).toEqual(noGoods({ provisions: 1, timber: 2 }));
  expect(cargoWeight(g.ship)).toBe(GOODS.provisions.weight + 2 * GOODS.timber.weight);
});

it("stows excess, upgrades timber to coal and draws food only from this settlement", () => {
  const { game, holding } = gameAtHolding();
  game.ship.drive = "steam";
  game.ship.hold = noGoods({ timber: 10, provisions: 3, ore: 6 });
  game.ship.bunkeredTimber = 8;
  holding.stores = noGoods({ provisions: 25, coal: 7 });
  const home = structuredClone(game.stores);
  const coin = game.coin;
  expect(obey(game, { type: "stow" })).toContainEqual({
    type: "stowed",
    stored: { ore: 6, timber: 9 },
    loaded: { coal: 7, provisions: 15 },
    left: {},
  });
  expect(game.ship.hold).toEqual(noGoods({ timber: 1, coal: 7, provisions: 18 }));
  expect(bunker(game.ship)).toEqual({ timber: 1, coal: 7, bitumen: 0 });
  expect(holding.stores).toEqual(noGoods({ provisions: 10, timber: 9, ore: 6 }));
  expect(game.stores).toEqual(home);
  expect(game.coin).toBe(coin);
});

it("refills empty holds and uses the best available compatible fuel", () => {
  for (const drive of ["steam", "diesel", "solar", "sail", "nuclear"] as const) {
    const g = embark("fuel");
    g.ship.drive = drive;
    g.ship.hold = noGoods();
    g.stores = noGoods({ oil: 12, coal: 2, timber: 10, provisions: 7 });
    expect(obey(g, { type: "stow" })[0]?.type).toBe("stowed");
    const fuel = drive === "steam" ? { coal: 2, timber: 6 } : drive === "diesel" ? { oil: 8 } : {};
    expect(g.ship.hold).toEqual(noGoods({ ...fuel, provisions: 7 }));
    expect(cargoWeight(g.ship)).toBe(0);
    expect(obey(g, { type: "stow" })[0]?.type).toBe("refused");
  }
});

it("never loses goods or overloads the ship when timber shelves and freight are full", () => {
  const g = embark("swap", "steam");
  const depot = depotHere(g);
  if (!depot) throw Error("missing home");
  g.stores = noGoods({ timber: depot.room, coal: 8, provisions: 8 });
  g.ship.hold = noGoods({ timber: 8 + capacity(g) / GOODS.timber.weight });
  g.ship.bunkeredTimber = 8;
  const totals = () => GOOD_IDS.map((k) => g.ship.hold[k] + g.stores[k]);
  const before = totals();
  obey(g, { type: "stow" });
  expect(totals()).toEqual(before);
  expect(g.ship.hold.provisions).toBe(8);
  expect(g.stores.timber).toBe(depot.room);
  expect(cargoWeight(g.ship)).toBeLessThanOrEqual(capacity(g));
});

it("keeps timber in the bunker if both shelves are full and exchanging it for freight coal would overload the ship", () => {
  const g = embark("packed", "steam");
  const depot = depotHere(g);
  if (!depot) throw Error("missing home");
  g.stores = noGoods({ timber: depot.room, coal: depot.room, provisions: 18 });
  g.ship.hold = noGoods({ timber: 8, coal: capacity(g) });
  g.ship.bunkeredTimber = 8;
  expect(obey(g, { type: "stow" })[0]?.type).toBe("stowed");
  expect(cargoWeight(g.ship)).toBe(capacity(g));
  expect(bunker(g.ship)).toEqual({ timber: 8, coal: 0, bitumen: 0 });
  expect(g.ship.hold.provisions).toBe(18);
});

it("trims bitumen to the timber that can move from bunker to freight", () => {
  const g = embark("tar", "steam");
  const depot = depotHere(g);
  if (!depot) throw Error("missing home");
  g.stores = noGoods({ timber: depot.room, bitumen: LOCAL.fuel });
  g.ship.hold = noGoods({ timber: LOCAL.fuel + capacity(g) / GOODS.timber.weight - 1 });
  expect(obey(g, { type: "stow" })).toMatchObject([{ type: "stowed", loaded: { bitumen: 1 } }]);
  expect(cargoWeight(g.ship)).toBe(capacity(g));
});
