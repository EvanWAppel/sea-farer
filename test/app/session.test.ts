import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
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
    play(s, 15);
    expect(s.notices).toEqual([]);
  });
});
