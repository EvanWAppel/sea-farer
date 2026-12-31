import { describe, expect, it } from "vitest";
import { GOOD_IDS, STAYS_ABOARD } from "../../src/content/goods";
import { SUPPLY } from "../../src/content/holdings";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame, obey } from "../../src/sim/game";
import { storesInReach } from "../../src/sim/port";
import { addBoat, joinBattle } from "../helpers/fight";
import { bringAlongside, gameAtHolding } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const stow = (game: Game) => obey(game, { type: "stow" });
const refused = (why: string) => [{ type: "refused", why }];

/** At anchor at home, with something of everything aboard and nothing ashore. */
function laden(): Game {
  const game = newGame("stow");
  GOOD_IDS.forEach((good, i) => {
    game.ship.hold[good] = i + 1;
  });
  game.stores = noGoods();
  return game;
}

describe("storing the whole hold from the deck", () => {
  it("puts everything in the stores at home but what the ship runs on, and says how much", () => {
    const game = laden();
    const had = { ...game.ship.hold };
    const [event] = stow(game);
    for (const good of GOOD_IDS) {
      const stays = STAYS_ABOARD.includes(good);
      expect(game.ship.hold[good], good).toBe(stays ? had[good] : 0);
      expect(game.stores[good], good).toBe(stays ? 0 : had[good]);
    }
    const { provisions: _, ...stored } = had;
    expect(event).toEqual({ type: "stowed", stored, left: {} });
    expect(STAYS_ABOARD).toEqual(["provisions"]);
  });

  it.each([
    ["steam", { coal: 5, timber: 6, oil: 7 }, ["coal", "timber"]],
    ["steam", { timber: 6, oil: 7 }, ["timber"]],
    ["diesel", { coal: 5, timber: 6, oil: 7 }, ["oil"]],
    ["solar", { coal: 5, timber: 6, oil: 7 }, []],
  ] as const)("keeps the best a %s ship has to burn aboard: %o", (drive, hold, stays) => {
    const game = laden();
    Object.assign(game.ship, { drive, hold: noGoods({ provisions: 3, ...hold }) });
    stow(game);
    if (drive === "steam" && "coal" in hold) expect(game.ship.hold.timber).toBe(3);
    const left = GOOD_IDS.filter((good) => game.ship.hold[good] > 0);
    expect(new Set(left)).toEqual(new Set(["provisions", ...stays]));
    // With nothing else aboard, there is nothing to store.
    if (stays.length > 0) expect(stow(game)).toEqual(refused("short"));
  });

  it("does nothing under way, or beside somebody else's port", () => {
    const passing = laden();
    passing.ship.anchored = false;
    const { game: away } = gameInPort();
    away.ship.hold.ore = 5;
    for (const game of [passing, away]) {
      const before = structuredClone(game);
      expect(stow(game)).toEqual(refused("not-in-port"));
      expect(game).toEqual(before);
    }
  });

  it("does the same at an island of yours, with or without a storehouse", () => {
    const { game, holding } = gameAtHolding();
    Object.assign(game.ship.hold, { ore: 5, provisions: 9 });
    const without = structuredClone(game);
    expect(stow(without)).toEqual([{ type: "stowed", stored: { ore: 5 }, left: {} }]);
    expect(without.ship.hold.ore).toBe(0);
    holding.buildings = ["storehouse"];
    expect(stow(game)).toEqual([{ type: "stowed", stored: { ore: 5 }, left: {} }]);
    expect([game.ship.hold.ore, holding.stores.ore, game.stores.ore]).toEqual([0, 5, 0]);
    // An island eats, but what it gets of the food is for the player to say ashore.
    expect([game.ship.hold.provisions, holding.stores.provisions]).toEqual([9, 0]);
  });

  it("takes home's stores first where an island of yours is in reach as well", () => {
    const { game, holding } = gameAtHolding({ buildings: ["storehouse"] });
    expect(storesInReach(game)?.island).toBe(holding.island);
    bringAlongside(game, game.home, 40);
    expect(storesInReach(game)?.island).toBe(game.home);
  });

  it("stores what fits, and says what is left", () => {
    const { game, holding } = gameAtHolding({ buildings: ["storehouse"] });
    Object.assign(game.ship.hold, { fibre: 12, timber: 3, ore: 2 });
    Object.assign(holding.stores, { fibre: SUPPLY.storehouse - 5, ore: SUPPLY.storehouse });
    expect(stow(game)).toEqual([
      { type: "stowed", stored: { timber: 3, fibre: 5 }, left: { fibre: 7, ore: 2 } },
    ]);
    expect(game.ship.hold).toMatchObject({ fibre: 7, timber: 0, ore: 2 });
    expect(holding.stores.fibre).toBe(SUPPLY.storehouse);
    game.ship.hold.fibre = 7;
    expect(stow(game)).toEqual(refused("no-room"));
    expect(game.ship.hold).toMatchObject({ fibre: 7, ore: 2 });
  });

  it("stores only food above the dedicated reserve", () => {
    const game = laden();
    game.ship.hold = noGoods({ provisions: 20 });
    expect(stow(game)).toEqual([{ type: "stowed", stored: { provisions: 2 }, left: {} }]);
    expect(game.ship.hold.provisions).toBe(18);
    expect(stow(game)).toEqual(refused("short"));
    expect(game.stores.provisions).toBe(2);
  });

  it("isn't done in the middle of a fight", () => {
    const game = laden();
    joinBattle(game, addBoat(game, "trader"));
    expect(stow(game)).toEqual(refused("engaged"));
  });
});
