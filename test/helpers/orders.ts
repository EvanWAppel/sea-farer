import { expect, it } from "vitest";
import { GOOD_IDS } from "../../src/content/goods";
import { POWER_IDS } from "../../src/content/powers";
import { boatInReach } from "../../src/sim/boats";
import { noGoods } from "../../src/sim/cargo";
import { findFault } from "../../src/sim/faults";
import { chooseAct } from "../../src/sim/foe";
import { type Command, type Game, type GameEvent, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { sailToward } from "../../src/sim/pilot";
import { landOf } from "../../src/sim/regions";
import { next, pick, type Rng, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Order } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { command } from "./captains";
import { atWar, neighbours } from "./dealings";
import { anchorHome } from "./game";

const ORDERS = [
  "rudder",
  "sail",
  "anchor",
  "hail",
  "attack",
  "attack",
  "battle",
  "leave",
  "order",
] as const;

/** Something to do, possible or not. */
function anyOrder(game: Game, rng: Rng): Command[] {
  const some = <T>(all: readonly T[]) => pick(rng, all);
  const n = () => Math.floor(next(rng) * 6);
  // Mostly somebody who could hear it.
  const anybody = game.boats.length > 0 ? some(game.boats).id : null;
  const boat = next(rng) < 0.8 ? (boatInReach(game)?.id ?? anybody) : anybody;
  if (game.battle?.stage === "spoils") {
    const choose = some(["sink", "loot", "release", "commandeer", "send"] as const);
    return [{ type: "spoils", choose, take: {} }];
  }
  if (game.battle) {
    const turn = chooseAct(game, game.battle.turn);
    const acts: Extract<Command, { type: "battle" }>["act"][] = [
      turn,
      turn,
      { do: "leave-to-them" },
      { do: "leave-to-them", always: true },
      { do: "fire", at: n(), aim: some(["crew", "rig"] as const) },
      { do: "board", at: n() },
      { do: "flee" },
      { do: "end" },
    ];
    return [{ type: "battle", act: some(acts) }];
  }
  if (game.meeting)
    return [
      some<Command>([
        { type: "talk" },
        { type: "demand" },
        { type: "pay-toll" },
        { type: "attack" },
        { type: "attack" },
        { type: "part" },
        { type: "barter", way: "buy", good: some(GOOD_IDS), amount: n() },
      ]),
    ];
  switch (some(ORDERS)) {
    case "rudder":
      return [{ type: "rudder", to: some([-1, 0, 1] as const) }];
    case "sail":
      return [
        { type: "anchor", down: false },
        { type: "sail", set: some([0, 1, 2] as const) },
      ];
    case "anchor":
      return [{ type: "anchor", down: next(rng) < 0.5 }];
    case "hail":
      return boat === null ? [] : [{ type: "hail", boat }];
    case "attack":
      return boat === null ? [] : [{ type: "hail", boat }, { type: "attack" }];
    case "battle":
      return [{ type: "battle", act: { do: "leave-to-them" } }];
    case "leave":
      return sailToward(game, some(game.world.islands));
    case "order":
      return [
        some<Command>([
          { type: "assault" },
          { type: "fit", gear: some(["muskets", "guns", "sails", "grapnels"] as const) },
          { type: "declare", on: some(POWER_IDS) },
          { type: "order-captain", id: n(), order: { kind: "escort" } },
          { type: "patch" },
        ]),
      ];
  }
}

/** Until orders can be given in the game, change them here, as they would be. */
function reorder(game: Game, rng: Rng): void {
  if (game.battle || game.meeting || game.captains.length === 0 || next(rng) > 0.02) return;
  const captain = pick(rng, game.captains);
  // Raiders are mostly let alone, or none of them would ever get there.
  if (captain.order?.kind === "raid" && next(rng) < 0.95) return;
  const orders: (Order | null)[] = [
    { kind: "escort" },
    { kind: "escort" },
    { kind: "raid", on: pick(rng, POWER_IDS) },
    { kind: "patrol", region: landOf(game, game.home).region },
    null,
  ];
  captain.order = pick(rng, orders);
  // Some of them have had enough.
  if (next(rng) < 0.1) captain.loyalty = 0;
}

/** Every day somebody sets off to raid whoever has an island nearest to them. */
function sendRaiding(game: Game): void {
  const [captain] = game.captains;
  if (!captain || game.battle || game.meeting) return;
  const at = game.boats.find((b) => b.captain === captain.id)?.ship ?? game.ship;
  const far = ({ island }: { island: number }) => dist(landOf(game, island), at);
  const [near] = [...game.domains].sort((a, b) => far(a) - far(b));
  if (!near) return;
  atWar(game, near.by);
  captain.order = { kind: "raid", on: near.by };
}

/** Somebody comes within hail, who would have taken their time about it. */
function bringNear(game: Game, rng: Rng): void {
  const others = game.boats.filter((b) => b.captain === undefined && b.fleet === undefined);
  if (others.length === 0 || game.ship.anchored) return;
  const { ship } = pick(rng, others);
  const at = { x: game.ship.x + 150, y: game.ship.y + 60 };
  Object.assign(ship, { ...at, aground: null, anchored: false });
}

/** Take away everything that is far from home. */
function nearHome(game: Game): void {
  const { world } = game;
  const home = landOf(game, game.home);
  world.islands = world.islands.filter((i) => dist(i, home) < 3500);
  const isLeft = ({ island }: { island: number }) => world.islands.some((i) => i.id === island);
  game.neon.islands = game.neon.islands.filter((island) => isLeft({ island }));
  game.domains = game.domains.filter(isLeft);
  game.holdings = game.holdings.filter(isLeft);
  world.ports = world.ports.filter(isLeft);
  world.landmarks = world.landmarks.filter(isLeft);
  // A site's id is its place in the list.
  world.sites = world.sites
    .filter((s) => dist(s, home) < 3500 && (s.island === null || isLeft({ island: s.island })))
    .map((s, id) => ({ ...s, id }));
  for (const power of game.powers)
    power.seat = game.domains.find((d) => d.by === power.id)?.island ?? null;
}

/** A ship to fight with, somewhere to fight, and company, whatever became of the last ones. */
function refit(game: Game, captains: number): void {
  if (game.battle || game.meeting) return;
  if (!game.ship.gear.includes("muskets") || game.ship.hands < 5) {
    Object.assign(game.ship, { kind: "sloop", hands: 12, gear: ["muskets"], hull: 100, rig: 100 });
    game.ship.hold = noGoods({ provisions: 60 });
    game.people = [];
  }
  game.stores = noGoods({ provisions: 200 });
  for (const power of game.powers) power.coin = Math.max(power.coin, 100);
  for (const domain of game.domains) domain.strength = Math.max(domain.strength, 2);
  while (game.captains.length < captains) command(game);
  if (game.ship.anchored) step(game, [{ type: "anchor", down: false }]);
}

const DAYS = 20;

/** One game, played by somebody with no sense at all. A file to a seed, so that they run side by side. */
export function daysOfOrders(seed: string, captains = 2): void {
  let game = neighbours(3, `fuzz ${seed}`);
  // Only the islands nearby, to keep copies of the game small.
  nearHome(game);
  // Cards have tests of their own, and a landmark's would stop the clock until it was answered.
  for (const landmark of game.world.landmarks) landmark.told = true;
  anchorHome(game);
  const rng = seedRng(`orders ${seed}`);
  const met = { fights: 0, company: 0, raids: 0, lost: 0 };
  const count = (events: GameEvent[]) => {
    for (const e of events) {
      if (e.type === "battle-joined") met.fights++;
      if (e.type === "battle-joined" && e.ships.length > 2) met.company++;
      if (e.type === "captain-raid") met.raids++;
      if (e.type === "captain-sunk" || e.type === "captain-gone") met.lost++;
    }
  };

  // One game, a day to a test, each going on from the last.
  it.each(Array.from({ length: DAYS }, (_, i) => i + 1))("are all in order on day %i", () => {
    for (const power of POWER_IDS) if (next(rng) < 0.2) atWar(game, power);
    sendRaiding(game);
    for (const end = game.tick + ticksIn(1); game.tick < end; ) {
      // Cards have tests of their own, for every choice on them.
      game.nextEvent = game.tick + ticksIn(1);
      if (next(rng) < 0.1) refit(game, captains);
      if (!game.battle && !game.meeting && next(rng) < 0.3) bringNear(game, rng);
      count(step(game, anyOrder(game, rng)));
      reorder(game, rng);
      expect(findFault(game)).toBeNull();
      const saved = writeSave(game);
      game = parseSave(saved);
      expect(writeSave(game)).toBe(saved);
      for (let i = 0; i < 180 && !game.battle && !game.meeting; i++) count(step(game, []));
      expect(findFault(game)).toBeNull();
    }
  });

  it("and had everything in them", () => {
    expect(met.fights).toBeGreaterThan(20);
    expect(met.company).toBeGreaterThan(10);
    expect(met.raids).toBeGreaterThan(0);
    expect(met.lost).toBeGreaterThan(0);
  });
}
