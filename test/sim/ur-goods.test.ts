import { expect, it } from "vitest";
import { fleetLine } from "../../src/app/fleet-news";
import { fleetOf, ownFigures } from "../../src/app/ships";
import { copyOf } from "../../src/app/trial";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { LOCAL } from "../../src/content/reasonable";
import { FLEET } from "../../src/content/tuning";
import { UR_GAMESH } from "../../src/content/ur-gamesh";
import { TAR, UR_PRICES } from "../../src/content/ur-goods";
import { moor } from "../../src/sim/berth";
import { addedWeight, bunker, capacity, cargoWeight, freight, noGoods } from "../../src/sim/cargo";
import { passDrive, secondsLeft } from "../../src/sim/drives";
import { levelAtSea, xpFor } from "../../src/sim/experience";
import { embark, embarkInSea, type Game, obey } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { written } from "../../src/sim/sea-memory";
import { work } from "../../src/sim/sites";
import { burnTemple } from "../../src/sim/temples";
import { barToPurchase, offersOn } from "../../src/sim/ur-goods";
import { fitness } from "../../src/sim/waterway";
import { alongside, command } from "../helpers/captains";
import { layUp } from "../helpers/fleet";
import { expectRefusal } from "../helpers/harbour";
import { hold } from "../helpers/upkeep";

function land(g: Game, name: string) {
  const island = g.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  g.region = island.region;
  Object.assign(g.ship, moor(island, 0, g.ship.kind), { anchored: true });
  return island.id;
}

/** The same, with the priests already seen elsewhere. */
function visit(g: Game, name: string) {
  const id = land(g, name);
  const zamug = g.world.islands.find((i) => i.name === "Zamug");
  if (!zamug) throw Error("no Zamug");
  burnTemple(g, zamug.id);
  return id;
}

it("only the nine standing temples sell bitumen and each fire opens one ordinary dig", () => {
  const g = embark("dig");
  g.coin = 1000;
  const buy = () => obey(g, { type: "ur-buy", what: "bitumen" });
  expect(buy()[0]?.type).toBe("refused");
  const islands = g.world.islands.filter((i) => g.world.regions[i.region]?.name === UR_GAMESH);
  expect(islands).toHaveLength(9);
  for (const i of islands) {
    land(g, i.name);
    const before = g.ship.hold.bitumen;
    // At the first one they'll sell nothing until they've had their say.
    const sold = g.claims.burned.length ? 1 : 0;
    expect(buy()[0]?.type).toBe(sold ? "bought" : "refused");
    expect(g.ship.hold.bitumen).toBe(before + sold);
    const preview = copyOf(g);
    burnTemple(preview, i.id);
    expect(g.world.sites.some((s) => s.kind === "bitumen" && s.island === i.id)).toBe(false);
    burnTemple(g, i.id);
    burnTemple(g, i.id);
    expect(buy()[0]?.type).toBe("refused");
    const pits = g.world.sites.filter((s) => s.kind === "bitumen" && s.island === i.id);
    expect(pits).toHaveLength(1);
    const pit = pits[0];
    if (!pit) throw Error(i.name);
    Object.assign(g.ship, moor(i, Math.atan2(pit.y - i.y, pit.x - i.x)));
    obey(g, { type: "work", on: true });
    expect(g.work?.site).toBe(pit.id);
    for (let tick = 0; tick < 120 && g.ship.hold.bitumen === before + sold; tick++) work(g, 1);
    expect(g.ship.hold.bitumen).toBe(before + sold + 1);
    // Only one temple can be down before the priests have asked.
    if (g.claims.burned.length > 1) continue;
    expect(parseSave(writeSave(g)).ship.hold.bitumen).toBe(1);
    expect(() => parseSave(writeSave({ ...g, claims: { ...g.claims, burned: [] } }))).toThrow(
      /bitumen/,
    );
  }
  expect(g.ship.hold.bitumen).toBe(17);
});

it("counts both fuels once and burns coal then bitumen before wood", () => {
  const g = embark("steam", "steam");
  const ship = g.ship;
  ship.hold = noGoods({ coal: 1, bitumen: LOCAL.fuel - 1, timber: 1 });
  expect(bunker(ship)).toEqual({ coal: 1, bitumen: LOCAL.fuel - 1, timber: 0 });
  expect(ownFigures(g)).toContainEqual({
    name: "Fuel hold",
    says: `Coal 1 · Bitumen ${LOCAL.fuel - 1} · Timber 0`,
  });
  expect(freight(ship).bitumen).toBe(0);
  expect(cargoWeight(ship)).toBe(2);
  expect(addedWeight(ship.hold, { ...ship, hold: noGoods() })).toBe(2);
  expect(secondsLeft(ship)).toBe(
    secondsLeft({ ...ship, hold: noGoods({ coal: LOCAL.fuel, timber: 1 }) }),
  );
  Object.assign(ship, { anchored: false, sail: 2 });
  passDrive(g);
  expect(ship.hold.coal).toBe(0);
  ship.fire = 0;
  passDrive(g);
  expect(ship.hold.bitumen).toBe(LOCAL.fuel - 2);
  expect(ship.hold.timber).toBe(1);
});

it("tar travels with the hull and only counts once with strakes", () => {
  const g = embark("tar");
  g.xp = xpFor(3);
  const tar = () => obey(g, { type: "ur-buy", what: "tar" });
  visit(g, "Qarit");
  expect(tar()[0]?.type).toBe("refused");
  g.ship.hold.bitumen = 4;
  tar();
  expect(g.ship.hold.bitumen).toBeLessThan(4);
  expect(fitness(g.ship)).toBe(1);
  expect(fitness({ ...g.ship, gear: ["strakes"] })).toBe(1);
  expect(tar()[0]?.type).toBe("refused");
  g.coin = 1000;
  expect(ownFigures(g).some((f) => f.says.includes("Tarred"))).toBe(true);
  const old = g.called;
  const [launch] = obey(g, { type: "ur-buy", what: "sloop" });
  if (launch?.type !== "launched") throw Error("missing sloop");
  expect(fleetLine(g, launch)).toContain("in command");
  expect(g.ship.hands).toBeGreaterThanOrEqual(6);
  expect(g.ship.kind).toBe("sloop");
  expect(g.ship.tarred).toBeUndefined();
  expect(g.coin).toBe(1000 - UR_PRICES.sloop);
  expect(fleetOf(g)[0]?.condition).toContain("Tarred");
  expect(parseSave(writeSave(g)).laidUp.find((s) => s.called === old)?.ship.tarred).toBe(true);
  const engine = () => obey(g, { type: "ur-buy", what: "steam" });
  expect(engine()[0]?.type).toBe("refused");
  visit(g, "Erubat");
  engine();
  expect(g.ship.drive).toBe("steam");
  expect(engine()[0]?.type).toBe("refused");
  expect(parseSave(writeSave(g)).ship.drive).toBe("steam");
});

it("provides the test game's tar without requiring a load", () => {
  const g = embark("tar", "sail", true);
  g.xp = xpFor(3);
  visit(g, "Qarit");
  obey(g, { type: "ur-buy", what: "tar" });
  expect(g.ship.tarred).toBe(true);
  expect(g.ship.hold.bitumen).toBe(0);
});

it("migrates old inventories empty and checks the new values in format 25", () => {
  const g = embark("old");
  layUp(g, "cutter");
  const c = command(g);
  alongside(g, c);
  // D-167 filled the last unwritten rim sea. Model its earlier chart for this save.
  const oldSea = g.world.regions.find((r) => r.name === "Blue Murder");
  if (!oldSea) throw Error("missing rim sea");
  oldSea.name = "Unwritten";
  // Nobody has written anything about this one, so holding it says nothing of a story.
  const plain = g.world.islands.find((i) => {
    const sea = g.world.regions[i.region];
    return sea?.ring === "rim" && !written(g.world, i.region) && i.region !== g.region;
  });
  if (!plain) throw Error("no plain island");
  hold(g, land(g, plain.name));
  obey(g, { type: "rudder", to: 0 });
  const old = JSON.parse(
    JSON.stringify(JSON.parse(writeSave(g)), (key, value) =>
      key === "bitumen" ? undefined : value,
    ),
  );
  // The trade network gives every island already claimed its boat (D-153).
  const opened = { ...g, claimedSkiffs: [plain.id] };
  expect(parseSave(JSON.stringify({ ...old, version: 24 }))).toEqual(opened);
  expect(() => parseSave(JSON.stringify(old))).toThrow(/damaged/);
  const port = g.world.ports[0];
  if (!port) throw Error("no port");
  port.stock.bitumen = 1;
  expect(() => parseSave(writeSave(g))).toThrow(/ports/);
  port.stock.bitumen = 0;
  Object.assign(g.ship, { tarred: "yes" });
  expect(() => parseSave(writeSave(g))).toThrow(/damaged/);
});

it("shows the tar and clay on the captain's ship at sea", () => {
  const g = embark("escort");
  const c = command(g, { tarred: true, clay: 30 });
  const b = alongside(g, c);
  expect(fitness(b.ship)).toBe(2);
  expect(b.ship.clay).toBe(30);
});

it("resupplies from a mixed shelf and leaves overflow as freight", () => {
  const g = embark("fuel", "steam");
  g.stores = noGoods({ coal: 2, bitumen: 4, timber: 6 });
  g.ship.hold = noGoods();
  obey(g, { type: "stow" });
  expect(bunker(g.ship)).toEqual({ coal: 2, bitumen: 4, timber: 2 });
  obey(g, { type: "load", good: "timber", amount: 4 });
  expect(freight(g.ship).timber).toBe(4);
});

it("Ennan replaces the test brig's diesel immediately and the shop reports it fitted", () => {
  const sea = embark("Erubat").world.regions.find((r) => r.name === UR_GAMESH);
  if (!sea) throw Error("no Ur-Gamesh");
  const g = embarkInSea("altar", sea.id);
  const id = visit(g, "Erubat");
  g.xp = xpFor(2);
  expect(g.ship.drive).toBe("diesel");
  expect(obey(g, { type: "ur-buy", what: "steam" })).toContainEqual({
    type: "refitted",
    called: g.called,
    drive: "steam",
  });
  expect(barToPurchase(g, id, "steam")).toBe("fitted");
  expect(parseSave(writeSave(g), true).ship.drive).toBe("steam");
});

it.each(HULL_IDS)("Ennan fits %s, charges once at level two", (kind) => {
  const g = embark("copper");
  g.xp = xpFor(3);
  const id = visit(g, "Erubat");
  expect(offersOn(g, id)).toContain("steam");
  g.ship.kind = kind;
  const buy = () => obey(g, { type: "ur-buy", what: "steam" });
  g.coin = UR_PRICES.steam - 1;
  expect(buy()[0]?.type).toBe("refused");
  g.coin++;
  buy();
  expect(g.ship.drive).toBe("steam");
  expect(g.coin).toBe(0);
});

it.each([
  ["bitumen", "hold-full"],
  ["steam", "too-heavy"],
] as const)("refuses %s when it would overfill the hold", (what, why) => {
  const g = embark("laden");
  g.xp = xpFor(3);
  visit(g, "Erubat");
  g.coin = UR_PRICES[what];
  // The oil fits only while the diesel engine has its own fuel hold.
  g.ship.drive = "diesel";
  g.ship.hold = noGoods({ fibre: capacity(g), oil: 1 });
  expectRefusal(g, { type: "ur-buy", what }, why);
});

it.each(["no-room", "crew-full"] as const)("refuses the sloop for lack of berths (%s)", (why) => {
  const g = embark("berths");
  g.xp = xpFor(3);
  visit(g, "Qarit");
  g.coin = UR_PRICES.sloop;
  if (why === "no-room") {
    for (let i = 0; i < FLEET.home; i++) layUp(g, "cutter");
  } else {
    // More specialists than there are roles today, to exercise the named-crew limit.
    g.ship.kind = "brig";
    g.ship.hands = HULLS.sloop.maxHands + 1;
    g.people = Array.from({ length: g.ship.hands }, (_, i) => ({
      name: `Ada ${i}`,
      role: "pilot",
      trait: "hums",
      owed: 0,
    }));
  }
  expectRefusal(g, { type: "ur-buy", what: "sloop" }, why);
});

it.each(["bitumen", "tar", "sloop", "steam"] as const)("won't sell %s under way", (what) => {
  const g = embark("passing");
  visit(g, what === "steam" ? "Erubat" : "Qarit");
  g.coin = UR_PRICES[what];
  g.ship.hold.bitumen = TAR.bitumen;
  obey(g, { type: "anchor", down: false });
  expectRefusal(g, { type: "ur-buy", what }, "not-now");
});

it("clears the old course on buying a sloop", () => {
  const g = embark("course");
  g.xp = xpFor(3);
  visit(g, "Qarit");
  g.coin = UR_PRICES.sloop;
  g.course = { x: 0, y: 0, speed: 2 };
  expect(obey(g, { type: "ur-buy", what: "sloop" })[0]?.type).toBe("launched");
  expect(g.course).toBeUndefined();
});

it("removes clay when Ennan fits the engine", () => {
  const g = embark("clay");
  g.xp = xpFor(3);
  visit(g, "Erubat");
  g.coin = UR_PRICES.steam;
  g.ship.clay = 1;
  obey(g, { type: "ur-buy", what: "steam" });
  expect(g.ship.drive).toBe("steam");
  expect(g.ship.clay).toBeUndefined();
});

it.each([
  ["tar", 2],
  ["sloop", 3],
  ["steam", 2],
] as const)("checks %s at the counter before taking payment", (what, level) => {
  const g = embark("level");
  visit(g, what === "steam" ? "Erubat" : "Qarit");
  g.coin = UR_PRICES[what];
  g.ship.hold.bitumen = TAR.bitumen;
  g.xp = xpFor(level) - 1;
  expectRefusal(g, { type: "ur-buy", what }, "level");
  g.xp++;
  expect(obey(g, { type: "ur-buy", what }).some((e) => e.type === "refused")).toBe(false);
  expect(g.coin).toBe(0);
  if (what === "tar") expect(g.ship.tarred).toBe(true);
  if (what === "sloop") expect(g.ship.kind).toBe("sloop");
  if (what === "steam") expect(g.ship.drive).toBe("steam");
});

it("uses the workshop level at every seller except nuclear, and the rim table for seller-only fittings", () => {
  for (const [i, level] of [2, 3, 5, 5, 6, 7].entries()) {
    expect(levelAtSea({ gear: "tar" }, i + 1)).toBe(level);
    expect(levelAtSea({ gear: "strakes" }, i + 1)).toBe(3);
    expect(levelAtSea({ hull: "brig" }, i + 1)).toBe(5);
    expect(levelAtSea({ drive: "diesel" }, i + 1)).toBe(5);
    expect(levelAtSea({ drive: "nuclear" }, i + 1)).toBeNull();
    expect(levelAtSea({ good: "coal" }, i + 1)).toBeNull();
  }
});
