import { describe, expect, it } from "vitest";
import { POWER_IDS, POWERS, REALM } from "../../src/content/powers";
import { newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { domainOn } from "../../src/sim/holdings";
import { powerOf, seatPowers } from "../../src/sim/powers";
import { islandById } from "../../src/sim/world";
import { hold } from "../helpers/holdings";

const SEEDS = Array.from({ length: 40 }, (_, i) => `powers-${i}`);

describe("the other powers, to begin with", () => {
  it("each have a seat in their own waters, and the islands around it", () => {
    for (const seed of SEEDS) {
      const game = newGame(seed);
      const home = islandById(game.world, game.home);
      expect(game.powers.map((p) => p.id)).toEqual(POWER_IDS);
      for (const { id, seat } of game.powers) {
        if (seat === null) throw new Error(`${id} has no seat`);
        const mine = game.domains.filter((d) => d.by === id);
        expect(mine).toHaveLength(POWERS[id].islands);
        const at = islandById(game.world, seat);
        expect(domainOn(game, seat)?.by).toBe(id);
        expect(game.world.regions[at.region]?.ring).toBe(POWERS[id].ring);
        // It is the strongest of them.
        expect(Math.max(...mine.map((d) => d.strength))).toBe(domainOn(game, seat)?.strength);
        for (const { island } of mine) {
          const place = islandById(game.world, island);
          expect(dist(place, home)).toBeGreaterThanOrEqual(REALM.clear);
          expect(dist(place, at)).toBeLessThan(6000);
        }
      }
      expect(new Set(game.domains.map((d) => d.island)).size).toBe(game.domains.length);
    }
  });

  it("aren't on top of each other, nor in the same places on every planet", () => {
    const seats = SEEDS.map((seed) => newGame(seed)).map((game) => {
      const at = game.powers.map((p) => islandById(game.world, p.seat ?? -1));
      for (const [i, one] of at.entries())
        for (const other of at.slice(i + 1)) expect(dist(one, other)).toBeGreaterThan(4000);
      return Math.round((Math.atan2(at[1]?.y ?? 0, at[1]?.x ?? 0) * 180) / Math.PI);
    });
    expect(new Set(seats).size).toBeGreaterThan(30);
  });

  it("have nowhere to be on a planet with no room, which is not the end of the world", () => {
    const game = newGame("small");
    game.world.islands = game.world.islands.filter((i) => i.id === game.home);
    const { powers, domains } = seatPowers(game);
    expect(powers.map((p) => p.seat)).toEqual([null, null, null, null]);
    expect(domains).toEqual([]);
  });

  it("think the same of each other both ways, and are at peace", () => {
    const { powers } = newGame("views");
    for (const one of powers) {
      expect(one).toMatchObject({ wars: [], wants: null, terms: { kind: "peace", tribute: null } });
      expect(one.toward[one.id]).toBe(0);
      for (const other of powers) expect(one.toward[other.id]).toBe(other.toward[one.id]);
    }
    expect(powers.some((p) => Object.values(p.toward).some((v) => v !== 0))).toBe(true);
  });

  it("leave alone what the player has, and use up none of the game's own chance", () => {
    const game = newGame("late");
    const { seat } = powerOf(game, "salvage");
    if (seat === null) throw new Error("no seat");
    hold(game, seat);
    const rng = { ...game.rng };
    const { domains, powers } = seatPowers(game);
    expect(domains.some((d) => d.island === seat)).toBe(false);
    expect(powers.find((p) => p.id === "salvage")?.seat).not.toBe(seat);
    expect(game.rng).toEqual(rng);
    expect(seatPowers(game)).toEqual({ domains, powers });
  });
});
