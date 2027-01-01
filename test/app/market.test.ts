import { describe, expect, it } from "vitest";
import { marketNews, marketRows } from "../../src/app/dealing";
import { hiring, mending } from "../../src/app/prices";
import { GOOD_IDS } from "../../src/content/goods";
import { HARBOUR_MARKET } from "../../src/content/harbour";
import { HULLS } from "../../src/content/hulls";
import { PORT_WORDS, PORTS } from "../../src/content/ports";
import { NEWS } from "../../src/content/powers";
import { type Game, newGame, obey } from "../../src/sim/game";
import { homeMarket } from "../../src/sim/market";
import { ticksIn } from "../../src/sim/state";
import { anchorHome } from "../helpers/game";
import { setHome } from "../helpers/harbour";
import { gameInPort } from "../helpers/ports";
import { hold } from "../helpers/upkeep";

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
  const traded = GOOD_IDS.filter((g) => g !== "bitumen" && g !== "longBox");
  it.each(traded)("is what buying and selling as much %s as possible comes to", (good) => {
    const at = gameInPort();
    // Not every port has any oil. Those that do have this much.
    if (good === "oil") at.port.usual.oil = at.port.stock.oil = PORTS.keeps.oil;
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

  it("lists what home's market deals in, which is none of salvage, glow, oil, bitumen and long boxes", () => {
    const game = newGame("home");
    anchorHome(game);
    setHome(game, 3);
    Object.assign(game, { coin: 90 });
    Object.assign(game.ship.hold, { salvage: 3, glow: 2, ore: 1 });
    const market = homeMarket(game);
    if (!market) throw new Error("no market at home");
    const rows = marketRows(game, market);
    expect(HARBOUR_MARKET.without).toEqual(["salvage", "glow", "oil", "bitumen", "longBox"]);
    // Even with some aboard to sell: there is no row to sell it on.
    expect(rows.map((r) => r.good)).toEqual(
      GOOD_IDS.filter(
        (good) =>
          good !== "salvage" &&
          good !== "glow" &&
          good !== "oil" &&
          good !== "bitumen" &&
          good !== "longBox",
      ),
    );
    for (const row of rows) {
      expect(row.theirs, row.good).toBe(PORTS.keeps[row.good]);
      expect(row.buys, row.good).toBeGreaterThan(0);
      expect(Number.isFinite(row.buys + row.sells + row.buyAll + row.sellAll), row.good).toBe(true);
      expect(row.mostToBuy, row.good).toBeGreaterThan(0);
      // What the row promises is what the order comes to.
      expect(paid(game, { type: "buy", good: row.good, amount: 1 })).toBe(row.buys);
      game.coin = 90;
    }
    // A free port lists everything, and oil only if it deals in it.
    const at = gameInPort();
    for (const usual of [0, 12]) {
      at.port.usual.oil = usual;
      const listed = marketRows(at.game, at.port).map((r) => r.good);
      expect(listed).toEqual(
        GOOD_IDS.filter(
          (good) => good !== "bitumen" && good !== "longBox" && (good !== "oil" || usual > 0),
        ),
      );
    }
  });

  it("charges what it says for mending and for hands", () => {
    const { game } = gameInPort();
    game.coin = 500;
    expect(mending(game).can).toBe(false);
    Object.assign(game.ship, { hull: 61, rig: 44 });
    const { says, can } = mending(game);
    expect(can).toBe(true);
    expect(says).toContain(`${paid(game, { type: "repair" })} coin`);
    expect(mending(game).can).toBe(false);
    const hire = hiring(game);
    expect(hire.says).toContain(`${paid(game, { type: "hire" })} coin`);
  });

  it("says it is the engine that they mend, on a ship that has one", () => {
    const { game } = gameInPort();
    Object.assign(game, { coin: 500 });
    Object.assign(game.ship, { hull: 61, rig: 44 });
    expect(mending(game).says).toContain("the hull and sails good");
    game.ship.drive = "steam";
    expect(mending(game).says).toContain("the hull and engine good");
  });

  it("won't sign on a hand for too little coin, or with no room for one", () => {
    const { game } = gameInPort();
    game.coin = 11;
    expect(hiring(game)).toMatchObject({ can: false, says: expect.stringContaining("12 coin") });
    game.coin = 500;
    expect(hiring(game).can).toBe(true);
    game.ship.hands = HULLS[game.ship.kind].maxHands;
    expect(hiring(game)).toEqual({ can: false, says: PORT_WORDS.crewFull });
  });

  it("asks for goods at home, and says when there is only enough for some of it", () => {
    const game = newGame("home");
    anchorHome(game);
    Object.assign(game.ship, { hull: 60, rig: 100 });
    Object.assign(game.stores, { timber: 0, provisions: 0 });
    Object.assign(game.ship.hold, { timber: 0, provisions: 0 });
    expect(mending(game)).toEqual({ says: "Takes 5 timber. There isn't enough here.", can: false });
    expect(hiring(game).can).toBe(false);
    game.stores.timber = 2;
    expect(mending(game)).toMatchObject({ can: true, says: expect.stringContaining("All of it") });
    game.stores.timber = 5;
    expect(mending(game).says).toMatch(/^5 timber to make/);
    game.stores.provisions = 9;
    expect(hiring(game)).toMatchObject({ can: true, says: expect.stringContaining("provisions") });
  });

  it("takes goods for one thing and coin for the other in a port that is yours", () => {
    const { game, port } = gameInPort();
    hold(game, port.island);
    Object.assign(game.ship, { hull: 60, rig: 100 });
    game.coin = 100;
    game.ship.hold.timber = 5;
    expect(mending(game).says).toContain("5 timber");
    expect(hiring(game).says).toContain("12 coin");
  });
});

describe("news in a port", () => {
  const withNews = (times: number, days: number) => {
    const at = gameInPort();
    at.port.news = { what: "blight", good: "fibre", times, until: at.game.tick + ticksIn(days) };
    return at;
  };

  it("says what is going on, which good it moves, which way, and until about when", () => {
    const { game, port } = withNews(1.8, 3.2);
    const news = marketNews(game, port);
    for (const part of [NEWS.blight.about, "Fibre", "dearer", "about 3 days"])
      expect(news).toContain(part);
    const cheap = withNews(0.5, 1.1);
    expect(marketNews(cheap.game, cheap.port)).toMatch(/cheaper.*about 1 day more/);
    const nearly = withNews(0.5, 0.3);
    expect(marketNews(nearly.game, nearly.port)).toContain("less than a day");
  });

  it("marks that good's row, whatever else there is to say of it, and no other", () => {
    const at = withNews(1.8, 3);
    at.port.makes = ["fibre"];
    expect(rowOf(at, "fibre")).toMatchObject({ mark: "cheap", news: "up" });
    if (at.port.news) at.port.news.times = 0.6;
    expect(rowOf(at, "fibre").news).toBe("down");
    expect(marketRows(at.game, at.port).filter((r) => r.news)).toHaveLength(1);
  });

  it("is nothing where there isn't any", () => {
    const at = gameInPort();
    delete at.port.news;
    expect(marketNews(at.game, at.port)).toBeNull();
    expect(marketRows(at.game, at.port).filter((r) => r.news)).toEqual([]);
  });
});
