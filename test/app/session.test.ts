import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { NOTICE } from "../../src/content/text";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { newGame } from "../../src/sim/game";

const FRAME = 1000 / 60;
const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(FRAME);
};

describe("Session", () => {
  it("runs one game second per real second, whatever the frame rate", () => {
    const smooth = new Session(newGame("clock"));
    play(smooth, 10);
    const choppy = new Session(newGame("clock"));
    for (let i = 0; i < 200; i++) choppy.frame(50);
    expect(Math.abs(smooth.game.tick - 10 * TICKS_PER_SECOND)).toBeLessThanOrEqual(1);
    expect(Math.abs(choppy.game.tick - smooth.game.tick)).toBeLessThanOrEqual(1);
  });

  it("goes faster at 4x and not at all when paused", () => {
    const s = new Session(newGame("fast"));
    s.setSpeed(4);
    play(s, 5);
    expect(Math.abs(s.game.tick - 20 * TICKS_PER_SECOND)).toBeLessThanOrEqual(4);
    s.togglePause();
    const { tick } = s.game;
    play(s, 5);
    expect(s.game.tick).toBe(tick);
    s.togglePause();
    expect(s.speed).toBe(4);
  });

  it("doesn't leap ahead after the tab has been asleep", () => {
    const s = new Session(newGame("asleep"));
    s.frame(60_000);
    expect(s.game.tick).toBeLessThan(TICKS_PER_SECOND);
  });

  it("takes orders while paused, but nothing moves until the pause ends", () => {
    const s = new Session(newGame("orders"));
    const { x, y } = s.game.ship;
    s.togglePause();
    s.order({ type: "sail", set: 2 });
    play(s, 1);
    expect(s.game.ship).toMatchObject({ sail: 2, x, y, speed: 0 });
    s.togglePause();
    play(s, 1);
    expect(s.game.ship.speed).toBeGreaterThan(0);
  });

  it("raises and lowers sail one step at a time", () => {
    const s = new Session(newGame("steps"));
    s.trimSail(1);
    s.trimSail(1);
    s.trimSail(1);
    play(s, 0.1);
    expect(s.game.ship.sail).toBe(2);
    s.trimSail(-1);
    play(s, 0.1);
    expect(s.game.ship.sail).toBe(1);
  });

  it("draws the ship between its last two positions, but not across a jump home", () => {
    const s = new Session(newGame("between"));
    s.trimSail(1);
    play(s, 5);
    const drawn = s.shipNow();
    expect(Math.hypot(drawn.x - s.game.ship.x, drawn.y - s.game.ship.y)).toBeLessThan(8);
    Object.assign(s.game.ship, { x: DISC.radius + 50, y: 0 });
    s.frame(40);
    expect(s.game.losses).toBe(1);
    expect(s.shipNow().x).toBeCloseTo(s.game.ship.x);
  });

  it("keeps the player's own pause when the menu opens and closes", () => {
    const s = new Session(newGame("menu"));
    s.togglePause();
    s.held = true;
    s.held = false;
    play(s, 1);
    expect(s.game.tick).toBe(0);
    s.togglePause();
    s.held = true;
    play(s, 1);
    expect(s.game.tick).toBe(0);
  });

  it("starts with the rudder amidships, whatever the save says", () => {
    const game = newGame("circling");
    game.ship.rudder = 1;
    const s = new Session(game);
    play(s, 0.1);
    expect(s.game.ship.rudder).toBe(0);
  });

  it("reports events as notices that expire", () => {
    const s = new Session(newGame("notices"));
    Object.assign(s.game.ship, { x: DISC.radius + 50, y: 0 });
    s.frame(40);
    expect(s.notices.length).toBeGreaterThan(0);
    play(s, 20);
    expect(s.notices).toEqual([]);
  });

  it("stops hurrying when something needs you", () => {
    const s = new Session(newGame("hurry"));
    s.setSpeed(4);
    s.game.ship.anchored = false;
    Object.assign(s.game.ship.hold, { provisions: 0 });
    s.game.ship.meal = 0.999;
    Object.assign(s.game.ship, { x: 0, y: 2500 });
    play(s, 2);
    expect(s.game.ship.hungry).toBe(true);
    expect(s.speed).toBe(1);
  });

  it("warns once when the rim has you, and stops saying so when it doesn't", () => {
    const s = new Session(newGame("warn"));
    const told = (text: string) => s.notices.filter((n) => n.text === text).length;
    // Wind blowing straight out: far enough that it can't be fought, near enough to anchor.
    Object.assign(s.game.ship, { x: DISC.radius * 0.88, y: 0, anchored: true });
    Object.assign(s.game.world.wind, { heading: 0, phases: [0, 0, 0, 0] });
    s.game.world.wind.heading = -windAt(s.game.world.wind, s.game.ship, 0).to;
    play(s, 1);
    expect([s.adrift, told(NOTICE.edge)]).toEqual([NOTICE.edge, 1]);
    s.notices = [];
    play(s, 1);
    expect(s.notices).toEqual([]);

    // Farther out the anchor has nothing to hold, so it must not be the advice.
    Object.assign(s.game.ship, { x: DISC.radius * 0.95, y: 0 });
    play(s, 1);
    expect([s.adrift, told(NOTICE.tooLate)]).toEqual([NOTICE.tooLate, 1]);
    Object.assign(s.game.ship, { x: 2500, y: 0 });
    play(s, 1);
    expect(s.adrift).toBeNull();
  });
});
