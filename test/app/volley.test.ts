import { describe, expect, it } from "vitest";
import { balanceOf } from "../../src/app/balance";
import { flashOf } from "../../src/app/log";
import { endingFor, ordersFor } from "../../src/app/orders";
import { sceneOf, volleyAt } from "../../src/app/replay";
import { Session } from "../../src/app/session";
import { BATTLE } from "../../src/content/fight-words";
import { fight } from "../../src/sim/battle";
import { strengthNow, strengthOf } from "../../src/sim/strength";
import { effectsOf } from "../../src/sim/trades";
import { crowd } from "../helpers/company";

const gameOf = () =>
  crowd([{ fighter: { at: { q: -1, r: 2 } } }], [], {
    ship: { gear: ["muskets", "guns"] },
    fighter: { at: { q: 0, r: 0 } },
  });
describe("ending a turn", () => {
  it("shows a new aim immediately, even when there is nothing to replay", () => {
    const game = gameOf();
    const session = new Session(game);
    session.order({ type: "battle", act: { do: "aim", target: "hold" } });
    expect(session.scene?.fighters[0]?.target).toBe("hold");
    session.order({ type: "battle", act: { do: "aim", target: "rig" } });
    const scene = session.scene;
    if (!scene) throw new Error("missing fight");
    expect(endingFor(scene, ordersFor(game, scene)).name).toBe(
      "Fire at the sails and end the turn",
    );
    session.order({ type: "battle", act: { do: "end" } });
    expect(session.scene?.log.filter((n) => n.what === "fired")).toMatchObject([
      { aim: "rig", who: 0 },
      { aim: "rig", who: 0, by: "guns" },
    ]);
  });
  it("quotes the same shots, hit chances and damage as firing now", () => {
    const game = gameOf();
    for (const target of ["ship", "rig"] as const) {
      fight(game, { do: "aim", target });
      const scene = sceneOf(game);
      const orders = ordersFor(game, scene);
      const order = orders.find((o) => o.id === target);
      const end = endingFor(scene, orders);
      expect(end.name).toBe(
        target === "ship"
          ? "Fire at the ship and end the turn"
          : "Fire at the sails and end the turn",
      );
      expect(end.says).toBe(order?.says);
      expect(end.says).toMatch(/8 muskets at \d+%.*2 guns at \d+%/);
      expect(end.says).toContain(target === "ship" ? "off the hull" : "torn");
    }
  });
  it("names the one weapon that bears on a ship with several", () => {
    const game = gameOf();
    game.ship.hands = 1;
    const scene = sceneOf(game);
    expect(endingFor(scene, ordersFor(game, scene)).says).toMatch(/^1 musket at /);
  });
  it("gives the reason for passing", () => {
    const game = gameOf();
    const end = () => {
      const scene = sceneOf(game);
      return endingFor(scene, ordersFor(game, scene));
    };
    game.ship.gear = ["chaser"];
    expect(end()).toEqual({ name: BATTLE.end, says: BATTLE.why.askew });
    fight(game, { do: "aim", target: "hold" });
    expect(end()).toEqual({ name: BATTLE.end, says: "Hold fire" });
    fight(game, { do: "brace" });
    expect(end()).toEqual({ name: BATTLE.end, says: BATTLE.why.acted });
  });
});
describe("the balance", () => {
  it("uses the same strength as a meeting and counts only ships still fighting", () => {
    const game = crowd([{}, {}], [{ ship: { gear: ["muskets"], hands: 8, kind: "cutter" } }]);
    game.people = [{ name: "Ada Pell", role: "surgeon", trait: "noble", owed: 0 }];
    const scene = sceneOf(game);
    const first = balanceOf(scene, effectsOf(game));
    expect(first.you).toBeCloseTo(strengthNow(game) + 8);
    const [boat] = game.boats;
    const [flagship, , foe, captain] = scene.fighters;
    if (!boat || !flagship || !foe || !captain) throw new Error("missing fighters");
    expect(first.them).toBeCloseTo(strengthOf(boat.ship) + 8);
    expect(first.words).toBe("Even");
    foe.out = "struck";
    expect(balanceOf(scene, effectsOf(game)).words).toBe("You're ahead");
    captain.out = "fled";
    flagship.hands = 2;
    expect(balanceOf(scene, effectsOf(game)).words).toBe("You're losing");
  });
  it("keeps both sides' last losses through a round heading, grouping the shots of one volley", () => {
    const game = gameOf();
    const scene = sceneOf(game);
    const shot = { what: "fired", who: 0, at: 1, shots: 2, hits: 1, lost: 1, aim: "crew" } as const;
    scene.log.push(shot, { ...shot, by: "guns", aim: "hull", lost: 9, felled: 1 });
    const lastGun = scene.log.at(-1);
    expect(flashOf(scene, lastGun)).toEqual({ over: 1, text: "hull −9%, −2 hands" });
    scene.log.push({ ...shot, who: 1, at: 0, aim: "rig", lost: 12 }, { what: "round", round: 2 });
    expect(volleyAt(scene.log, scene.log.length - 3)).toMatchObject({
      shots: 4,
      hits: 2,
      hull: 9,
      hands: 2,
    });
    expect(volleyAt(scene.log, scene.log.length - 2)).toMatchObject({
      shots: 2,
      hits: 1,
      rig: 12,
      hands: 0,
    });
    expect(balanceOf(scene, effectsOf(game)).losses).toEqual({
      you: "sails −12%",
      them: "hull −9%, −2 hands",
    });
  });
});
