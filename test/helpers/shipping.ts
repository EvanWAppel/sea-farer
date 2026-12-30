import { noGoods } from "../../src/sim/cargo";
import { embark } from "../../src/sim/game";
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
