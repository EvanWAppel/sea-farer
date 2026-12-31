import { expect, it } from "vitest";
import { compassTrouble } from "../../src/app/compass";
import { FOLLOWER } from "../../src/content/rim";
import { UNEASE } from "../../src/content/tuning";
import { embark } from "../../src/sim/game";

it("reacts to the final harvest warning until the crew stops, sparing safe harvests", () => {
  const game = embark("clamour");
  const site = game.world.sites.find((s) => !s.home);
  if (!site) throw Error("Need a harvest site");
  game.work = { site: site.id, progress: 0 };
  site.unease = UNEASE.noticed;
  expect(compassTrouble(game)).toBe(false);
  site.unease = UNEASE.uneasy;
  expect(compassTrouble(game)).toBe(true);
  game.work = null;
  expect(compassTrouble(game)).toBe(false);
  game.work = { site: site.id, progress: 0 };
  site.shutUntil = game.tick + 100;
  expect(compassTrouble(game)).toBe(false);
  site.shutUntil = null;
  site.home = true;
  expect(compassTrouble(game)).toBe(false);
});

it("also signals active strange waters and settles once clear", () => {
  const game = embark("unsteady");
  const hazard = game.world.hazards[0];
  if (!hazard) throw Error("Need a hazard");
  hazard.held = 0;
  expect(compassTrouble(game)).toBe(true);
  hazard.held = null;
  expect(compassTrouble(game)).toBe(false);
});

it("only spins for a follower when it can eat from the ship", () => {
  const game = embark("hungry");
  const { ship } = game;
  ship.anchored = false;
  const beast = {
    kind: "follower" as const,
    id: 1,
    x: ship.x,
    y: ship.y,
    heading: 0,
    known: true,
    had: 0,
    site: null,
    until: game.tick + 100,
    next: 0,
  };
  game.beasts.push(beast);
  ship.hold.provisions = FOLLOWER.likes;
  expect(compassTrouble(game)).toBe(false);
  game.region = game.world.regions.findIndex(
    (region) => region.ring === "rim" && region.difficulty >= 5,
  );
  expect(compassTrouble(game)).toBe(true);
  beast.had = FOLLOWER.fill;
  expect(compassTrouble(game)).toBe(false);
  beast.had = 0;
  ship.hold.provisions = 0;
  expect(compassTrouble(game)).toBe(false);
});
