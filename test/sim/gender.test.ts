import { expect, it } from "vitest";
import { GENDER } from "../../src/content/gender";
import { fight, shotOdds } from "../../src/sim/battle";
import { type Game, obey } from "../../src/sim/game";
import { claimsHere } from "../../src/sim/holdings";
import { hex, meetAtSea, setBattle } from "../helpers/battle";
import { gameInPort } from "../helpers/ports";

it("offers the same claims, charges the same prices and fights the same turn for all three genders", () => {
  function play(gender: Game["gender"]) {
    const { game } = gameInPort();
    game.gender = gender;
    const claims = claimsHere(game);
    expect(claims.length).toBeGreaterThan(0);
    const bought = obey(game, { type: "buy", good: "provisions", amount: 1 });
    expect(bought[0]?.type).toBe("bought");
    const sold = obey(game, { type: "sell", good: "provisions", amount: 1 });
    expect(sold[0]?.type).toBe("sold");

    const duel = meetAtSea();
    duel.gender = gender;
    setBattle(duel, { at: hex(0, 0), facing: 1 }, { at: hex(2, 0), facing: 1 });
    const odds = shotOdds(duel, 0, 1, "crew");
    expect(odds).not.toBeNull();
    const turn = fight(duel, { do: "fire", at: 1, aim: "crew" });
    expect(turn[0]?.type).toBe("battle");
    return {
      claims,
      bought,
      sold,
      coin: game.coin,
      odds,
      turn,
      battle: duel.battle,
      rng: duel.rng,
    };
  }
  const neither = play("neither");
  expect(play("man")).toEqual(neither);
  expect(play("woman")).toEqual(neither);
});

it("uses they for a player who chooses neither", () => {
  expect(GENDER.pronouns.neither).toBe("they");
});
