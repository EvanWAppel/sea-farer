import { describe, expect, it } from "vitest";
import { WANT } from "../../src/bot/campaign";
import { newLandlord, rule } from "../../src/bot/empire";
import { isFitFor, settle } from "../../src/bot/middle";
import type { Landlord } from "../../src/bot/outlook";
import { CONTEST } from "../../src/content/hub";
import { type Game, type GameEvent, step } from "../../src/sim/game";
import { hubIsland } from "../../src/sim/hub";
import { type Hub, ticksIn } from "../../src/sim/state";
import { layUp } from "../helpers/fleet";
import { anchorBy } from "../helpers/game";
import { hubGame, settleBy, withMiddle } from "../helpers/hub";
import { realm } from "../helpers/offices";

/** Well off, in a sloop that is fit for anything, with the way down open. */
function open(hub: Partial<Hub> = {}): { game: Game; me: Landlord } {
  const game = withMiddle(realm(2));
  Object.assign(game.ship, { kind: "sloop", hands: 14, gear: ["muskets", "sails", "hold"] });
  game.ship.hold.provisions = 60;
  layUp(game, "sloop");
  Object.assign(game.hub, { stage: "open", ready: 0, ...hub });
  for (const land of game.world.islands) land.seen = true;
  return { game, me: newLandlord(WANT) };
}

/** Where it means to go next, once its letters are written. */
function goes(game: Game, me: Landlord): number | null | undefined {
  for (let i = 0; i < 30 && !me.errand; i++) step(game, rule(game, me));
  return me.errand?.island;
}

describe("a campaign with regions enough", () => {
  it("goes to the middle as soon as the way down is open, and not before", () => {
    const middle = (hub: Partial<Hub>) => {
      const { game, me } = open(hub);
      return goes(game, me) === hubIsland(game).id;
    };
    expect(middle({})).toBe(true);
    expect(middle({ stage: "sealed" })).toBe(false);
    expect(middle({ ready: ticksIn(CONTEST.reseals) })).toBe(false);
    expect(middle({ stage: "settled", answer: "keep", settled: 0 })).toBe(false);
  });

  it("sees to the ship before that", () => {
    const { game, me } = open();
    game.ship.hull = 70;
    expect(isFitFor(game)).toBe(false);
    expect(goes(game, me)).not.toBe(hubIsland(game).id);
  });

  it("goes down twice, and gives its answer, wherever it is by then", () => {
    const game = hubGame();
    const me = newLandlord(WANT);
    const next = () => settle(game);
    const give = (): GameEvent[] => step(game, [next() as NonNullable<ReturnType<typeof next>>]);
    expect(next()).toEqual({ type: "go-down" });
    give();
    settleBy(game, "won");
    expect(next()).toBeNull();
    Object.assign(game.ship, { hull: 100, rig: 100, hands: 10 });
    anchorBy(game, hubIsland(game));
    expect(game.hub.cleared).toBe(true);
    give();
    settleBy(game, "tended");
    expect(game.hub.stage).toBe("asking");
    expect(rule(game, me)).toMatchObject([{ type: "answer-machine" }]);
    expect(give()).toContainEqual(expect.objectContaining({ type: "won" }));
    expect(next()).toBeNull();
  });
});
