import { describe, expect, it } from "vitest";
import { edgeHere, stretch } from "../../src/app/edge";
import { edgeLine } from "../../src/app/edge-news";
import { Session } from "../../src/app/session";
import { EDGE_BARS, EDGE_CARD, EDGE_WORDS } from "../../src/content/edge-words";
import { FOLLOWER, HAZARD_KINDS, RELIC_KINDS } from "../../src/content/rim";
import type { Game } from "../../src/sim/game";
import { obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { ticksIn } from "../../src/sim/state";
import { addBeast, addHazard, addRelic, outThere, siteBy } from "../helpers/edge";

describe("the card for what is close by", () => {
  it("is about nothing, where there is nothing", () => {
    const game = outThere();
    expect(edgeHere(game)).toBeNull();
    addRelic(game, "ear", { x: game.ship.x + 400 });
    addBeast(game, "hush", 200, { known: false });
    expect(edgeHere(game)).toBeNull();
  });

  it("asks for an anchor first, and then offers to feed a relic what it eats", () => {
    const game = outThere();
    addRelic(game, "stiller");
    expect(edgeHere(game)).toMatchObject({ kind: "relic", name: "The stiller", anchor: true });
    game.ship.anchored = true;
    expect(edgeHere(game)?.anchor).toBe(false);
    expect(edgeHere(game)?.give?.bar).toBe(EDGE_BARS.feed.short);
    game.ship.hold.metal = 4;
    const give = edgeHere(game)?.give;
    expect(give).toMatchObject({ says: "Feed it 4 metal", bar: null });
    if (give) obey(game, give.order);
    expect(edgeHere(game)?.now).toBe("Going, for 4 days more.");
    expect(game.ship.hold.metal).toBe(0);
  });

  it("offers a follower what it still wants, or whatever there is", () => {
    const game = outThere();
    const beast = addBeast(game, "follower", 230);
    game.ship.hold.provisions = 20;
    expect(edgeHere(game)?.now).toBe(
      "It would like 4 more provisions. It's good to people who feed it.",
    );
    expect(edgeHere(game)?.give?.order).toEqual({
      ...{ type: "jettison", good: "provisions" },
      amount: FOLLOWER.fill,
    });
    game.ship.hold.provisions = 2;
    expect(edgeHere(game)?.give?.order).toMatchObject({ amount: 2 });
    game.ship.hold.provisions = 20;
    beast.had = 3;
    expect(edgeHere(game)?.give).toMatchObject({
      says: "Throw it one provision",
      order: { amount: 1 },
    });
    expect(edgeHere(game)?.now).toBe(
      "It would like one more provision. It's good to people who feed it.",
    );
    game.ship.hold.provisions = 0;
    expect(edgeHere(game)?.give?.bar).toBe(EDGE_CARD.noFood);
    beast.had = 4;
    expect(edgeHere(game)).toMatchObject({ now: EDGE_CARD.fond, give: null });
    beast.until = game.tick;
    expect(edgeHere(game)?.now).toBe(EDGE_CARD.bored);
  });

  it("says which way the hush is going, or that the ship is in it, and when the island leaves", () => {
    const game = outThere();
    const hush = addBeast(game, "hush", 900);
    expect(edgeHere(game)?.now).toContain("drifting east");
    hush.x = game.ship.x;
    expect(edgeHere(game)?.now).toBe(EDGE_CARD.inside);
    game.beasts = [];
    addBeast(game, "visitor", 900, { until: game.tick + ticksIn(0.25) });
    expect(edgeHere(game)?.now).toBe("It leaves at dusk, in 6 hours.");
  });

  it("puts lengths of time in words", () => {
    expect([0.01, 0.5, 1, 2.6].map(stretch)).toEqual(["an hour", "12 hours", "a day", "2.5 days"]);
  });
});

describe("news from the edge", () => {
  const busy = (): Game => {
    const game = outThere();
    for (const kind of HAZARD_KINDS) addHazard(game, kind, 3000);
    for (const kind of RELIC_KINDS) addRelic(game, kind, { x: 0, y: 0 });
    return game;
  };

  it("has words for whatever a hazard did, by how much it was", () => {
    const game = busy();
    const says = (hazard: number, harm: number) =>
      edgeLine(game, { type: "hazard", hazard, hull: 0, rig: harm }).text;
    expect(says(1, 3)).not.toBe(says(1, 12));
    expect(says(0, 3)).not.toBe(says(0, 20));
    expect(says(2, 0)).toBe(EDGE_WORDS.hazard.engine[0]?.[1]);
  });

  it("has the old light burn an engine where there are no sails", () => {
    const game = busy();
    const light = game.world.hazards.findIndex((h) => h.kind === "light");
    const burned = () => edgeLine(game, { type: "hazard", hazard: light, hull: 0, rig: 12 }).text;
    expect(burned()).toContain("your sails");
    game.ship.drive = "steam";
    expect(burned()).toContain("your engine");
  });

  it("is worth slowing down for when the ship is in the middle of it", () => {
    const game = busy();
    const stopped = (relic: number) => edgeLine(game, { type: "relic-stopped", relic }).urgent;
    expect(stopped(0)).toBe(true);
    game.region++;
    expect(stopped(0)).toBe(false);
    expect(edgeLine(game, { type: "hazard-seen", hazard: 0 }).urgent).toBe(true);
    expect(edgeLine(game, { type: "beast-leaving", beast: "visitor" }).urgent).toBe(true);
    expect(edgeLine(game, { type: "carried-off", x: 0, y: 0 } as never).urgent).toBe(true);
    // The sea is no different without an ear.
    game.region--;
    const ear = game.world.relics.findIndex((r) => r.kind === "ear");
    expect(stopped(ear)).toBe(false);
  });

  it("reaches the player, in normal time", () => {
    const game = outThere();
    addHazard(game, "light", 1500, 0, { known: false });
    const s = new Session(game);
    s.speed = 4;
    for (let i = 0; i < 30; i++) s.frame(1000 / 60);
    expect(s.notices.map((n) => n.text)).toContain(EDGE_WORDS.hazardSeen("light"));
    expect(s.speed).toBe(1);
  });

  it("draws no wake to wherever the visitor has carried the ship off to", () => {
    const game = outThere();
    const s = new Session(game);
    Object.assign(game.ship, { anchored: false, sail: 1 });
    for (let i = 0; i < 300; i++) s.frame(1000 / 60);
    expect(s.wake.length).toBeGreaterThan(1);
    const { x, y } = game.ship;
    game.world.sites = [siteBy(game)];
    addBeast(game, "visitor", 0, { x, y, site: 0, until: game.tick + 2 });
    Object.assign(game.ship, { anchored: true, sail: 0, speed: 0 });
    for (let i = 0; i < 120; i++) s.frame(1000 / 60);
    expect(s.notices.map((n) => n.text)).toContain(EDGE_WORDS.carriedOff);
    expect(dist(game.ship, { x, y })).toBeGreaterThan(1000);
    for (const at of s.wake) expect(dist(at, game.ship)).toBeLessThan(500);
  });

  it("answers the key with a reason, when something can't be fed", () => {
    const game = outThere();
    addRelic(game, "ear");
    const s = new Session(game);
    s.order({ type: "feed", relic: 0 });
    expect(s.notices.at(-1)?.text).toBe(EDGE_BARS.feed["not-stopped"]);
  });
});
