import { describe, expect, it } from "vitest";
import { OPINION } from "../../src/content/powers";
import { HULL } from "../../src/content/tuning";
import { type Command, type Game, obey, step } from "../../src/sim/game";
import { loseShip } from "../../src/sim/loss";
import type { Port } from "../../src/sim/market";
import { openPortHere, portHere } from "../../src/sim/port";
import { landOf } from "../../src/sim/regions";
import { refuse, ticksIn } from "../../src/sim/state";
import { atCoast } from "../../src/sim/world";
import { agreed, atWar, neighbours, viewOf } from "../helpers/dealings";
import { anchorBy } from "../helpers/game";
import { bringAlongside, hold } from "../helpers/holdings";

/** At anchor in a port of the bureau's, with something to do there of every kind. */
function inTheirPort(): { game: Game; port: Port } {
  const game = neighbours();
  // One a skiff could get home from, since that is where one washes up.
  const { region } = landOf(game, game.home);
  const port = game.world.ports.find((p) => landOf(game, p.island).region === region) as Port;
  game.holdings = game.holdings.filter((h) => h.island !== port.island);
  game.domains = game.domains.filter((d) => d.island !== port.island);
  game.domains.push({ island: port.island, by: "bureau", strength: 5, since: 0 });
  anchorBy(game, landOf(game, port.island));
  Object.assign(game.ship, { hull: 60, hands: 5 });
  Object.assign(game.ship.hold, { timber: 5, planks: 5 });
  const person = { name: "Kit Vane", role: "pilot", trait: "tidy", owed: 0 } as const;
  port.berth = { person, until: game.tick + ticksIn(1) };
  game.trades = [{ id: "debt", until: null, to: null }];
  return { game, port };
}

const ORDERS: Command[] = [
  { type: "buy", good: "provisions", amount: 1 },
  { type: "sell", good: "timber", amount: 1 },
  { type: "repair" },
  { type: "hire" },
  { type: "sign-on" },
  { type: "dismiss", role: null },
  { type: "settle", trade: "debt" },
];

describe("a port of somebody you are at war with", () => {
  it("does nothing for you, and says why", () => {
    const { game } = inTheirPort();
    atWar(game, "bureau");
    const before = structuredClone(game);
    for (const order of ORDERS) expect(obey(game, order), order.type).toEqual(refuse("at-war"));
    expect(game).toEqual(before);
    // It is no harbour either: nobody's aunt feeds the crew.
    game.ship.meal = 0.5;
    for (let i = 0; i < 15; i++) step(game, []);
    expect(game.ship.meal).toBeGreaterThan(0.5);
  });

  it("does all of it in peace, a truce or a pact, or if somebody else is the enemy", () => {
    const terms: ((game: Game) => void)[] = [
      (g) => agreed(g, "bureau", {}),
      (g) => agreed(g, "bureau", { kind: "truce", until: g.tick + 9 }),
      (g) => agreed(g, "bureau", { kind: "pact" }),
      (g) => atWar(g, "salvage"),
    ];
    for (const change of terms) {
      const { game } = inTheirPort();
      change(game);
      for (const order of ORDERS)
        expect(obey(game, order), order.type).not.toContainEqual(refuse("at-war")[0]);
    }
  });

  it("doesn't get in the way of one beside it that is open", () => {
    const { game, port } = inTheirPort();
    atWar(game, "bureau");
    const other = game.world.ports[1] as Port;
    game.domains = game.domains.filter((d) => d.island !== other.island);
    bringAlongside(game, other.island, 180);
    expect(atCoast(landOf(game, other.island), game.ship)).toBe(true);
    expect(portHere(game)).toBe(other);
    expect(openPortHere(game)).toBe(other);
    game.domains.push({ island: other.island, by: "bureau", strength: 1, since: 0 });
    expect(portHere(game)).toBe(port);
    expect(openPortHere(game)).toBeNull();
  });

  it("isn't one of your own, nor home", () => {
    const { game, port } = inTheirPort();
    for (const { id } of game.powers) atWar(game, id);
    game.domains = game.domains.filter((d) => d.island !== port.island);
    hold(game, port.island);
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(obey(game, { type: "sell", good: "timber", amount: 1 })).toHaveLength(1);
    anchorBy(game, landOf(game, game.home));
    Object.assign(game.ship, { hull: 60 });
    game.ship.hold.timber = 9;
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game.ship.hull).toBe(HULL.max);
  });

  it("is never where you wash up", () => {
    const { game, port } = inTheirPort();
    for (const { island } of game.world.ports) landOf(game, island).seen = true;
    const washesUp = () => {
      const copy = structuredClone(game);
      loseShip(copy, "lost-over-rim");
      return atCoast(landOf(copy, port.island), copy.ship);
    };
    expect(washesUp()).toBe(true);
    atWar(game, "bureau");
    expect(washesUp()).toBe(false);
  });
});

describe("trading at a port that belongs to a power", () => {
  it("pleases them a little, by the coin, if it is a trade the port is glad of", () => {
    const { game, port } = inTheirPort();
    const [makes] = port.makes;
    if (!makes) throw new Error("it makes nothing");
    const [bought] = obey(game, { type: "buy", good: makes, amount: 3 });
    if (bought?.type !== "bought") throw new Error("nothing bought");
    expect(viewOf(game, "bureau")).toBeCloseTo(bought.coin * OPINION.trade);
    expect(viewOf(game, "salvage")).toBe(0);
  });

  it("isn't a way to win anybody over with one crate", () => {
    const { game, port } = inTheirPort();
    const good = port.makes[0] ?? "timber";
    for (let i = 0; i < 50; i++) {
      obey(game, { type: "buy", good, amount: 3 });
      obey(game, { type: "sell", good, amount: 3 });
    }
    // Only the port's share of each trade counts, and that has cost real coin.
    const spent = 1000 - game.coin;
    expect(viewOf(game, "bureau")).toBeLessThanOrEqual(spent * OPINION.trade + 1e-6);
  });

  it("is nobody's business in a free one", () => {
    const { game, port } = inTheirPort();
    game.domains = game.domains.filter((d) => d.island !== port.island);
    obey(game, { type: "sell", good: "timber", amount: 3 });
    expect(game.powers.map((p) => p.view)).toEqual([0, 0, 0, 0]);
  });
});
