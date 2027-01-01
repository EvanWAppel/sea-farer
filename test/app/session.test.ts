import { describe, expect, it } from "vitest";
import { crewName, officialName } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { FIELD } from "../../src/content/battle";
import { CROSSINGS } from "../../src/content/crossings";
import { POINTS_FOR } from "../../src/content/empire-words";
import { ASSAULT, CLAIM, SUPPLY } from "../../src/content/holdings";
import { SITE_KINDS } from "../../src/content/sites";
import { NOTICE, REFUSED, STOW_BARS } from "../../src/content/text";
import { TRADES } from "../../src/content/trades";
import { DISC, HULL, TICKS_PER_SECOND, UNEASE } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { type Game, newGame } from "../../src/sim/game";
import { sailToward } from "../../src/sim/pilot";
import { canAnchor } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Island } from "../../src/sim/world";
import { pastEdge } from "../helpers/deeps";
import { anchorAt, anchorBy, freshGame, gameAt, noPowers, openSea, siteOf } from "../helpers/game";
import { gameAtHolding, gameByEmptyIsland } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const FRAME = 1000 / 60;
const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(FRAME);
};

describe("Session", () => {
  it("answers what the player just tried, however much bad news there is", () => {
    const s = new Session(newGame("reply"));
    s.notices = [];
    for (const n of [1, 2, 3]) s.notify(`trouble ${n}`, 9000, { urgent: true });
    s.order({ type: "sell", good: "ore", amount: 1 });
    const texts = () => s.notices.map((n) => n.text);
    expect(texts()).toEqual(["trouble 1", "trouble 2", "trouble 3", REFUSED["not-in-port"]]);
    // One answer at a time, and it doesn't cost any of the rest its place.
    s.reply("no");
    expect(texts()).toEqual(["trouble 1", "trouble 2", "trouble 3", "no"]);
    s.notify("trouble 4", 9000, { urgent: true });
    expect(texts()).toEqual(["trouble 2", "trouble 3", "no", "trouble 4"]);
  });

  it("doesn't go on about somebody who has just been paid off", () => {
    const { game, port } = gameInPort();
    const ada = { name: "Ada Quill", role: "gunner", trait: "tidy", owed: 0 } as const;
    Object.assign(game, { coin: 100 });
    port.berth = { person: { ...ada }, until: 1e6 };
    const s = new Session(game);
    s.held = true;
    const signOn = () => s.order({ type: "sign-on" });
    signOn();
    expect(s.aside).toContain("Ada Quill is aboard");
    s.order({ type: "dismiss", role: "gunner" });
    expect([game.people, s.aside]).toEqual([[], null]);
    port.berth.person = { ...ada };
    signOn();
    expect(s.aside).toContain("Ada Quill is aboard");
    const { hands } = game.ship;
    s.order({ type: "hire" });
    expect([game.ship.hands, s.aside]).toEqual([hands + 1, null]);
    // What is said of this one stays.
    s.order({ type: "hire" });
    expect(s.aside).toBe(REFUSED["crew-full"]);
  });

  it("says that an island is claimed, and let go, over any bad news, and keeps word of raiders", () => {
    const { game, island } = gameByEmptyIsland();
    Object.assign(game.ship.hold, CLAIM.outpost);
    const s = new Session(game);
    s.notices = [];
    s.notify("Raiders are coming.", 9000, { urgent: true, show: [1] });
    for (const n of [1, 2]) s.notify(`trouble ${n}`, 9000, { urgent: true });
    const texts = () => s.notices.map((n) => n.text);
    s.order({ type: "claim", how: "outpost" });
    expect(texts()).toHaveLength(4);
    expect(texts()[3]).toContain(crewName(game, island.id));
    const claimed = texts()[3];
    s.order({ type: "abandon", island: island.id });
    expect(texts()).toHaveLength(4);
    expect(texts()[3]).not.toBe(claimed);
    for (const n of [3, 4]) s.notify(`trouble ${n}`, 9000, { urgent: true });
    expect(texts()).toContain("Raiders are coming.");
  });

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
    // With no land there are no depths, only the rim.
    const s = new Session(openSea(newGame("warn")));
    const told = (text: string) => s.notices.filter((n) => n.text === text).length;
    // Wind blowing straight out: far enough that it can't be fought, near enough to anchor.
    Object.assign(s.game.ship, { x: DISC.radius - 2016, y: 0, anchored: true });
    Object.assign(s.game.world.wind, { heading: 0, phases: [0, 0, 0, 0] });
    s.game.world.wind.heading = -windAt(s.game.world.wind, s.game.ship, 0).to;
    play(s, 1);
    expect([s.adrift, told(NOTICE.rim.stuck)]).toEqual([NOTICE.rim.stuck, 1]);
    s.notices = [];
    play(s, 1);
    expect(s.notices).toEqual([]);

    // Farther out the anchor has nothing to hold, so it must not be the advice.
    Object.assign(s.game.ship, { x: DISC.radius - 840, y: 0 });
    play(s, 1);
    expect([s.adrift, told(NOTICE.rim.lost)]).toEqual([NOTICE.rim.lost, 1]);
    Object.assign(s.game.ship, { x: 2500, y: 0 });
    play(s, 1);
    expect(s.adrift).toBeNull();
  });

  it("warns of water too deep for the ship, for as long as it is, and slows down for it", () => {
    const s = new Session(pastEdge(-900));
    s.setSpeed(4);
    const { left } = NOTICE.deep;
    const told = (text: string) => s.notices.filter((n) => n.text === text).length;
    for (let i = 0; i < 60 && s.adrift === null; i++) play(s, 0.25);
    expect([s.adrift, told(CROSSINGS.rough("ahead", 1, 1)), s.speed]).toEqual([
      CROSSINGS.rough("ahead", 1, 1),
      1,
      1,
    ]);
    // The warning changes in the same moment as the news, or the two would contradict each other.
    for (let i = 0; i < 600 && told(CROSSINGS.rough("in", 1, 1)) === 0; i++) play(s, 0.034);
    expect([s.adrift, told(CROSSINGS.rough("in", 1, 1))]).toEqual([CROSSINGS.rough("in", 1, 1), 1]);
    const home = s.game.world.islands[s.game.home] as Island;
    Object.assign(s.game.ship, { x: home.x + home.reach + 80, y: home.y, speed: 0 });
    play(s, 1);
    expect(s.adrift).toBeNull();
    expect(NOTICE.deep.foundered("home")).toContain("home");
    expect(left).toBeTruthy();
  });

  describe("a hull that is letting in water", () => {
    /** Out at sea with a hull like this, going as fast as time does, with nothing else to happen. */
    const leaky = (hull: number) => {
      const game = openSea(gameAt({ x: 0, y: 2000 }));
      Object.assign(game.ship, { hull, sail: 0 });
      Object.assign(game, { nextEvent: 1e9, quiet: 1e9 });
      const s = new Session(game);
      s.setSpeed(4);
      return s;
    };
    const told = (s: Session, text: string) => s.notices.filter((n) => n.text === text).length;

    it("slows the clock once, whatever holed it", () => {
      const s = leaky(HULL.holed + 1);
      play(s, 0.5);
      expect([s.speed, told(s, NOTICE.holed)]).toEqual([4, 0]);
      s.game.ship.hull = HULL.holed - 1;
      play(s, 0.1);
      expect([s.speed, told(s, NOTICE.holed)]).toEqual([1, 1]);
      s.setSpeed(4);
      play(s, 1);
      expect(s.speed).toBe(4);
    });

    it("does so on leaving port, where nothing came in", () => {
      const s = new Session(freshGame("told"));
      Object.assign(s.game.ship, { hull: HULL.holed - 1 });
      s.setSpeed(4);
      play(s, 0.5);
      expect(s.speed).toBe(4);
      s.game.ship.anchored = false;
      play(s, 0.1);
      expect([s.speed, told(s, NOTICE.holed)]).toEqual([1, 1]);
    });

    it("slows it again before the ship goes down", () => {
      const s = leaky(HULL.sinking + 1);
      play(s, 0.1);
      // It has said that there's a hole, and been told to hurry on.
      s.setSpeed(4);
      play(s, 0.1);
      expect([s.speed, told(s, NOTICE.sinking)]).toEqual([4, 0]);
      play(s, 2);
      expect([s.speed, told(s, NOTICE.sinking), s.game.losses]).toEqual([1, 1, 0]);
    });
  });

  it("tells you what happened, in the words for it", () => {
    const told = (change: (g: Game) => void, seconds = 0.2) => {
      const s = new Session(freshGame("told"));
      s.setSpeed(2);
      change(s.game);
      play(s, seconds);
      return { said: s.notices.map((n) => n.text).join("\n"), speed: s.speed };
    };
    const atTimber = (g: Game, unease: number) => {
      const site = siteOf(g, "timber");
      anchorAt(g, site);
      g.work = { site: site.id, progress: 0.999 };
      site.unease = unease;
    };
    const { noticed, uneasy, closed } = SITE_KINDS.timber;
    expect(told((g) => atTimber(g, UNEASE.noticed - 0.01))).toEqual({
      said: expect.stringContaining(noticed),
      speed: 2,
    });
    expect(told((g) => atTimber(g, UNEASE.uneasy - 0.01))).toEqual({
      said: expect.stringContaining(uneasy),
      speed: 1,
    });

    // A strange trade says what it is, what it does, and how to be rid of it.
    const struck = told((g) => atTimber(g, 0.99));
    const trade = Object.values(TRADES).find((t) => struck.said.includes(t.story));
    if (!trade) throw new Error(`no trade in: ${struck.said}`);
    expect(trade.band).toBe("easy");
    for (const words of [trade.gift, trade.cost, closed]) expect(struck.said).toContain(words);
    expect(struck.said).toMatch(/Anchor beside it|Pay it off in any port|Will pass/);
    expect(struck.speed).toBe(1);

    const s = new Session(newGame("refused"));
    s.order({ type: "patch" });
    expect(s.notices.at(-1)?.text).toBe(REFUSED["sound-enough"]);

    const collision = (hull: number) =>
      told((g) => {
        const island = g.world.islands.find((i) => i.region === 1) as Island;
        anchorBy(g, island);
        Object.assign(g.ship, { anchored: false, heading: Math.PI, speed: 120, hull });
      }, 1);
    expect(collision(60).said).not.toContain(NOTICE.holed);
    expect(collision(45)).toEqual({ said: expect.stringContaining(NOTICE.holed), speed: 1 });
  });

  it("introduces the game to anyone who hasn't gathered anything, even after saving", () => {
    const saved = writeSave(newGame("ungathered"));
    const first = (game: Game) => new Session(game).notices[0]?.text;
    expect(first(newGame("new"))).toBe(NOTICE.start);
    expect(first(parseSave(saved))).toBe(NOTICE.start);
    const begun = newGame("begun");
    begun.stores.timber = 1;
    expect(first(begun)).toBeUndefined();
  });
});

describe("storing the hold from the deck", () => {
  const said = (s: Session) => s.notices.filter((n) => n.reply).map((n) => n.text);

  it("says what went in, and what there was no room for", () => {
    const { game, holding } = gameAtHolding({ buildings: ["storehouse"] });
    const s = new Session(game);
    Object.assign(game.ship.hold, { ore: 3, fibre: 12, provisions: 9 });
    holding.stores.fibre = SUPPLY.storehouse - 10;
    s.order({ type: "stow" });
    expect(said(s)).toEqual([NOTICE.stowed("10 fibre and 3 ore", "2 fibre")]);
    holding.stores.fibre = 0;
    s.order({ type: "stow" });
    expect(said(s)).toEqual([NOTICE.stowed("2 fibre", "")]);
    expect(said(s)[0]).toContain("2 fibre");
  });

  it("says plainly why it can't, each time in its own words", () => {
    const { game, holding } = gameAtHolding();
    const s = new Session(game);
    game.ship.hold.ore = 3;
    game.ship.anchored = false;
    s.order({ type: "stow" });
    expect(said(s)).toEqual([STOW_BARS.stow["not-in-port"]]);
    game.ship.anchored = true;
    holding.buildings = ["storehouse"];
    holding.stores.ore = SUPPLY.storehouse;
    s.order({ type: "stow" });
    expect(said(s)).toEqual([STOW_BARS.stow["no-room"]]);
    game.ship.hold.ore = 0;
    s.order({ type: "stow" });
    expect(said(s)).toEqual([STOW_BARS.stow.short]);
  });
});

describe("pointing out islands on the chart", () => {
  /** A session with two raids to point out, and something else to say. */
  const pointing = () => {
    const s = new Session(newGame("point"));
    s.notices = [];
    s.notify("Raiders are making for one.", 30_000, { show: [1] });
    s.notify("Raiders are making for one and two.", 30_000, { show: [1, 2] });
    s.notify("The kettle is on.", 30_000);
    return s;
  };
  const shown = (s: Session) => s.shown.map((n) => n.text);

  it("are the ones to act on first, and then the newest, as the last of them may have to scroll", () => {
    const s = new Session(newGame("order"));
    s.notices = [];
    s.notify("old");
    s.notify("trouble", 9000, { urgent: true });
    s.notify("new");
    expect(shown(s)).toEqual(["trouble", "new", "old"]);
    s.reply("you can't");
    expect(shown(s)).toEqual(["you can't", "trouble", "new", "old"]);
    s.notify("more trouble", 9000, { urgent: true });
    expect(shown(s)).toEqual(["more trouble", "you can't", "trouble", "new"]);
  });

  it("takes down the notices that are only about those islands", () => {
    const s = pointing();
    s.pointOut([1]);
    expect(s.notices.map((n) => n.text)).toEqual([
      "Raiders are making for one and two.",
      "The kettle is on.",
    ]);
    s.pointOut([2, 1]);
    expect(s.notices.map((n) => n.text)).toEqual(["The kettle is on."]);
  });

  it("hides what is left for as long as it lasts, even when paused", () => {
    const s = pointing();
    s.togglePause();
    s.pointOut([1]);
    expect(s.point?.islands).toEqual([1]);
    expect(shown(s)).toEqual([]);
    play(s, POINTS_FOR - 1);
    expect(shown(s)).toEqual([]);
    play(s, 1.1);
    expect(s.point).toBeNull();
    expect(shown(s)).toHaveLength(2);
  });

  it("doesn't hide an answer, and what it does hide keeps its time", () => {
    const s = pointing();
    s.pointOut([]);
    s.reply("Nothing to claim here.");
    expect(shown(s)).toEqual(["Nothing to claim here."]);
    const left = () => s.notices.map((n) => Math.round(n.left / 1000));
    play(s, 5);
    expect(left()).toEqual([30, 30, 30, 4]);
    play(s, POINTS_FOR);
    expect(left()[0]).toBeLessThan(28);
  });

  it("ends when a fight begins", () => {
    const { game } = gameInPort("Trivet Major");
    game.ship.gear = ["muskets"];
    const s = new Session(game);
    s.pointOut([1]);
    s.order({ type: "assault" });
    expect(s.scene).not.toBeNull();
    expect(s.point).toBeNull();
  });

  it("never hides an alarm about the ship, and ends when there is a new one", () => {
    const s = pointing();
    noPowers(s.game);
    Object.assign(s.game.world, { sites: [], ports: [], landmarks: [], hazards: [], relics: [] });
    s.game.world.islands = s.game.world.islands.filter((i) => i.id === s.game.home);
    Object.assign(s.game.ship, { x: DISC.radius - 2016, y: 0, anchored: true });
    Object.assign(s.game.world.wind, { heading: 0, phases: [0, 0, 0, 0] });
    s.game.world.wind.heading = -windAt(s.game.world.wind, s.game.ship, 0).to;
    s.pointOut([1]);
    play(s, 1);
    expect(s.point).toBeNull();
    expect(shown(s)).toContain(NOTICE.rim.stuck);

    // Pointing again hides the rest, but not that.
    s.pointOut([1]);
    expect(shown(s)).toEqual([NOTICE.rim.stuck]);
    expect(s.alarm).toBeNull();
    // Nor what stays up in its place once it has been read.
    s.notices = s.notices.filter((n) => !n.ship);
    expect([shown(s), s.alarm]).toEqual([[], NOTICE.rim.stuck]);
    play(s, 1);
    expect(s.point).not.toBeNull();
  });
});

describe("after losing the fight for a port", () => {
  const beaten = (reload: boolean) => {
    const { game, port } = gameInPort("Trivet Major");
    Object.assign(game.ship, { hull: 3, hands: 1, gear: ["muskets"] });
    let s = new Session(game);
    s.order({ type: "assault" });
    if (reload) s = new Session(parseSave(writeSave(game)));
    for (let i = 0; i < 60 && !s.ended; i++) s.order({ type: "battle", act: { do: "end" } });
    s.showRest();
    expect(s.ended).toBe("lost");
    s.leaveFight();
    return { s, name: officialName(game, port.island), said: s.notices.map((n) => n.text) };
  };

  it("says so to somebody who fled as well, however much else is wrong", () => {
    const { game, port } = gameInPort("Trivet Major");
    game.ship.gear = ["muskets"];
    const s = new Session(game);
    s.order({ type: "assault" });
    const fighter = s.game.battle?.fighters.find((f) => f.boat === null);
    Object.assign(fighter ?? {}, { at: { q: -FIELD.radius, r: 0 }, facing: 3 });
    s.order({ type: "battle", act: { do: "flee" } });
    s.showRest();
    expect(s.ended).toBe("fled");
    s.leaveFight();
    const held = s.notices.find((n) =>
      n.text.startsWith(`${officialName(game, port.island)} held.`),
    );
    expect(held).toMatchObject({ urgent: true });
  });

  it("isn't said of a port that was taken", () => {
    const { game } = gameInPort("Trivet Major");
    game.ship.gear = ["muskets"];
    const s = new Session(game);
    s.order({ type: "assault" });
    for (const f of s.game.battle?.fighters ?? []) if (f.boat !== null) f.out = "struck";
    s.order({ type: "battle", act: { do: "brace" } });
    s.showRest();
    s.order({ type: "spoils", choose: "sink", take: {} });
    expect(s.game.holdings).toHaveLength(1);
    expect(s.scene).toBeNull();
    expect(s.notices.map((n) => n.text).join()).not.toContain("held.");
  });

  it.each([false, true])("says that it held, and for how long it will (reloaded: %s)", (reload) => {
    const { s, name, said } = beaten(reload);
    expect(said).toHaveLength(2);
    expect(said[0]).toContain("You wash up");
    expect(said[1]).toMatch(new RegExp(`^${name} held\\..*for ${ASSAULT.wary} days`));
    // Once.
    s.notices = [];
    s.leaveFight();
    expect(s.notices).toEqual([]);
  });
});

describe("the rim warning", () => {
  // Head outward with the wind at each angle, and do as the warnings say a moment later. "anchor"
  // drops it if it holds. "turn" makes for home, and anchors only when a warning says to do nothing
  // else.
  const heed = (seed: string, windOff: number, first: "anchor" | "turn", speed = 100) => {
    const s = new Session(freshGame(seed));
    const { ship, world } = s.game;
    const out = (windOff * 1.7) % 6.28;
    const at = { x: Math.cos(out) * (DISC.radius - 5040), y: Math.sin(out) * (DISC.radius - 5040) };
    Object.assign(ship, at, {
      heading: out,
      anchored: false,
      sail: speed > 0 ? 2 : 0,
      speed,
    });
    world.islands = world.islands.filter((i) => i.id === s.game.home);
    noPowers(s.game);
    world.ports = [];
    world.sites = [];
    Object.assign(world.wind, { heading: 0, phases: [0, 0, 0, 0] });
    world.wind.heading = out + (windOff * Math.PI) / 180 - windAt(world.wind, ship, 0).to;

    let warned: number | null = null;
    const only = [NOTICE.rim.stuck, NOTICE.rim.last] as (string | null)[];
    for (let t = 0; t < 120 * TICKS_PER_SECOND; t += 5) {
      for (let i = 0; i < 5; i++) s.frame(1000 / TICKS_PER_SECOND);
      if (s.game.losses > 0) return { lost: true, warned };
      if (warned === null) {
        s.game.ship.heading = out;
        if (s.adrift) warned = t;
      } else if (t - warned >= (first === "turn" ? 3 : 1) * TICKS_PER_SECOND) {
        s.speed = 1;
        const drop = first === "anchor" || only.includes(s.adrift);
        if (!s.game.ship.anchored && drop && canAnchor(s.game.world, s.game.ship)) s.toggleAnchor();
        else if (!s.game.ship.anchored)
          for (const order of sailToward(s.game, { x: 0, y: 0 })) s.order(order);
      }
      // Sailing off at an angle to the wind may simply never reach the rim.
      if (warned !== null && t - warned > 30 * TICKS_PER_SECOND) break;
    }
    return { lost: false, warned };
  };

  it.each([0, 45, 90, 120, 150])("comes in time to act on, with the wind %d degrees off", (off) => {
    for (let i = 0; i < 4; i++) {
      const { lost, warned } = heed(`rim-${i}`, off, "anchor");
      expect(lost, `rim-${i}`).toBe(false);
      if (off < 130) expect(warned, `rim-${i}`).not.toBeNull();
    }
  });

  it.each([0, 45, 90, 150])("can be answered by turning back, wind %d degrees off", (off) => {
    // Drifting with sails furled is the hard case: the crew has to row the bow round first.
    for (const speed of [0, 100])
      for (let i = 0; i < 3; i++) {
        const seed = `back-${i}`;
        expect(heed(seed, off, "turn", speed).lost, `${seed} at ${speed}`).toBe(false);
      }
  });

  it("gets louder as it gets worse, and not again as it gets better", () => {
    const s = new Session(newGame("louder"));
    s.game.world.sites = [];
    s.game.world.ports = [];
    s.game.world.islands = s.game.world.islands.filter((i) => i.id === s.game.home);
    noPowers(s.game);
    Object.assign(s.game.world.wind, { heading: 0, phases: [0, 0, 0, 0] });
    const put = (share: number, inward: boolean) => {
      const at = { x: DISC.radius - 16800 * (1 - share), y: 0 };
      Object.assign(s.game.ship, at, { anchored: false, sail: 2, speed: 100 });
      s.game.ship.heading = inward ? Math.PI : 0;
      // The wind that helps, whichever way it is going.
      s.game.world.wind.heading += s.game.ship.heading - windAt(s.game.world.wind, at, 0).to;
      s.notices = [];
      play(s, 0.6);
      return s.notices.map((n) => n.text).filter((n) => rim.includes(n));
    };
    const rim = Object.values(NOTICE.rim) as (string | null)[] as string[];
    expect(put(0.5, true)).toEqual([]);
    expect(put(0.89, false)).toEqual([NOTICE.rim.last]);
    expect(put(0.8, true)).toEqual([]);
    expect(s.adrift).toBeNull();
    // Getting better: still in danger, so it stays on screen, but it isn't news.
    expect(put(0.89, false)).toEqual([NOTICE.rim.last]);
    expect(put(0.85, false)).toEqual([]);
    expect(s.adrift).not.toBeNull();
  });
});
