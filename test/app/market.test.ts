import { describe, expect, it } from "vitest";
import { marketRows } from "../../src/app/dealing";
import { hirePrice, repairPrice } from "../../src/app/prices";
import { GOOD_IDS } from "../../src/content/goods";
import { type Game, newGame, obey } from "../../src/sim/game";
import { anchorHome } from "../helpers/game";
import { gameInPort } from "../helpers/ports";

const rowOf = ({ game, port }: ReturnType<typeof gameInPort>, good: string) => {
  const row = marketRows(game, port).find((r) => r.good === good);
  if (!row) throw new Error(`no row for ${good}`);
  return row;
};
const paid = (game: Game, command: Parameters<typeof obey>[1]) => {
  const { coin } = game;
  obey(game, command);
  return coin - game.coin;
};

describe("what the market page promises", () => {
  it.each(GOOD_IDS)("is what buying and selling as much %s as possible comes to", (good) => {
    const at = gameInPort();
    at.game.coin = 90;
    const buy = rowOf(at, good);
    expect(buy.mostToBuy).toBeGreaterThan(0);
    expect(paid(at.game, { type: "buy", good, amount: buy.mostToBuy })).toBe(buy.buyAll);
    expect(at.game.ship.hold[good]).toBe(buy.mostToBuy);
    // Not one more would have gone through.
    expect(paid(at.game, { type: "buy", good, amount: 1 })).toBe(0);

    const sell = rowOf(at, good);
    // Some ports give nothing for what they make themselves.
    expect(sell.mostToSell > 0).toBe(sell.sells > 0);
    expect(paid(at.game, { type: "sell", good, amount: sell.yours })).toBe(0 - sell.sellAll);
  });

  it("offers nothing for a good they won't pay for", () => {
    const at = gameInPort();
    at.game.ship.hold.provisions = 5;
    at.port.stock.provisions = 100_000;
    expect(rowOf(at, "provisions")).toMatchObject({
      sells: 0,
      mostToSell: 0,
      wont: "unwanted",
    });
  });

  it("sells nothing they haven't got", () => {
    const at = gameInPort();
    at.game.coin = 100;
    at.port.stock.ore = 0;
    expect(rowOf(at, "ore")).toMatchObject({ buys: 0, mostToBuy: 0 });
  });

  it("charges what it says for mending and for hands", () => {
    const { game } = gameInPort();
    game.coin = 500;
    expect(repairPrice(game)).toBeNull();
    Object.assign(game.ship, { hull: 61, rig: 44 });
    const mending = repairPrice(game);
    expect(mending).toBeGreaterThan(0);
    expect(paid(game, { type: "repair" })).toBe(mending);
    expect(repairPrice(game)).toBeNull();
    expect(paid(game, { type: "hire" })).toBe(hirePrice(game));
  });

  it("is only for ports that charge coin", () => {
    const game = newGame("home");
    anchorHome(game);
    expect(() => repairPrice(game)).toThrow();
    expect(() => hirePrice(game)).toThrow();
  });
});
