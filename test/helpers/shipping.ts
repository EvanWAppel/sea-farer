import { noGoods } from "../../src/sim/cargo";
import { boatOfCaptain } from "../../src/sim/convoy";
import { embark, obey } from "../../src/sim/game";
import { land } from "../../src/sim/routes";
import type { Captain, Game } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { emptyIslands, hold } from "./holdings";

export function shipping() {
  const game = embark("Sounding");
  game.coin = 500;
  game.firstDrive = false;
  const home = islandById(game.world, game.home);
  const ports = emptyIslands(game)
    .filter((i) => i.region === home.region)
    .slice(0, 2);
  const [a, b] = ports.map((i) => {
    i.seen = true;
    return hold(game, i.id);
  });
  if (!a || !b) throw Error("Need two outposts");
  Object.assign(game.stores, { provisions: 80, planks: 30, metal: 20, timber: 20 });
  const ship = { ...structuredClone(game.ship), hold: noGoods(), hands: 0 };
  game.laidUp.push({ ship, called: "Tea Clipper", how: "kept", island: game.home, ready: 0 });
  return { game, a, b, ship };
}

/** A selling voyage from a local depot to a visited market. */
export function sale(game: Game, from = game.home) {
  const home = islandById(game.world, game.home);
  const port = game.world.ports.find(
    (p) =>
      islandById(game.world, p.island).region === home.region &&
      !game.holdings.some((h) => h.island === p.island),
  );
  if (!port) throw Error("Missing market");
  islandById(game.world, port.island).seen = true;
  if (!game.visitedMarkets.includes(port.island)) game.visitedMarkets.push(port.island);
  return { kind: "supply", from, to: port.island, market: { sell: "timber", budget: 0 } } as const;
}

/** Resume from near home after serving the first outward stop. */
export function divertAtStop(game: Game, c: Captain) {
  if (game.tick >= c.ready) throw Error("Expected a turnround");
  const { x, y } = game.ship;
  obey(game, { type: "course", id: c.id, speed: 1, to: { x, y } });
  const boat = boatOfCaptain(game, c);
  if (!boat || !c.course) throw Error("Expected a diversion");
  Object.assign(boat.ship, { x, y });
  obey(game, { type: "resume", id: c.id });
  if (!c.leg) throw Error("Expected to rejoin the route");
  game.tick = c.leg.lands;
  return land(game, c);
}
