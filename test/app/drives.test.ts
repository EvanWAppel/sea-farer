import { describe, expect, it, vi } from "vitest";
import { gaugeOf, goesBy, helmWords, rigWords } from "../../src/app/drives";
import { Session } from "../../src/app/session";
import { DRIVE_IDS } from "../../src/content/drives";
import { GOODS } from "../../src/content/goods";
import { GAUGE, HUD, NOTICE, SHIP } from "../../src/content/text";
import type { Game } from "../../src/sim/game";
import type { Ship } from "../../src/sim/sailing";
import { regionAt } from "../../src/sim/world";
import { gameAt } from "../helpers/game";

function under(more: Partial<Ship>, hold: Partial<Ship["hold"]> = {}): Game {
  const game = gameAt({ x: 0, y: 1500 });
  Object.assign(game.ship, { fire: 0, charge: 0, sail: 2, anchored: false }, more);
  Object.assign(game.ship.hold, hold);
  return game;
}
const gauge = (more: Partial<Ship>, hold?: Partial<Ship["hold"]>) =>
  gaugeOf(under(more, hold).ship);

describe("the gauge", () => {
  it("is only for what can run out", () => {
    const has = DRIVE_IDS.filter((drive) => gauge({ drive }) !== null);
    expect(has).toEqual(["steam", "solar", "diesel", "horse"]);
  });

  it("says how long the fuel aboard will last, of all of it, and what is burned last", () => {
    // Forty seconds to each of coal, and twenty to timber.
    expect(gauge({ drive: "steam" }, { coal: 9 })).toMatchObject({
      name: GAUGE.fuel,
      says: "Coal for about 6 minutes",
      alarm: false,
    });
    expect(gauge({ drive: "steam" }, { coal: 6, timber: 6 })?.says).toBe(
      "Coal, then timber, for about 6 minutes",
    );
    expect(gauge({ drive: "steam" }, { timber: 9 })?.says).toBe("Timber for about 3 minutes");
    expect(gauge({ drive: "diesel" }, { oil: 1 })?.says).toBe("Oil for about a minute");
    const low = gauge({ drive: "steam" }, { coal: 1 });
    expect(low).toMatchObject({ says: "Coal for under a minute", alarm: true });
    expect(gauge({ drive: "diesel" }, { coal: 9 })).toMatchObject({
      says: GAUGE.none,
      share: 0,
      alarm: true,
    });
  });

  it("says how full the battery is, and is an alarm below a fifth", () => {
    expect(gauge({ drive: "solar", charge: 1 })).toMatchObject({
      name: GAUGE.battery,
      says: "Full",
      share: 1,
      alarm: false,
    });
    expect(gauge({ drive: "solar", charge: 0.5 })?.says).toBe("About half");
    expect(gauge({ drive: "solar", charge: 0.19 })?.alarm).toBe(true);
    expect(gauge({ drive: "solar", charge: 0 })?.says).toMatch(/^Flat/);
  });
});

describe("the helm and the works", () => {
  it("say the same settings in an engine's words, and rowing once it is out", () => {
    const says = (more: Partial<Ship>, hold = {}) => helmWords(under(more, hold).ship);
    expect(([0, 1, 2] as const).map((sail) => says({ sail }))).toEqual([...HUD.sails]);
    const steam = ([0, 1, 2] as const).map((sail) => says({ drive: "steam", sail }, { coal: 5 }));
    expect(steam).toEqual([...HUD.engine]);
    expect(says({ drive: "steam" })).toBe(HUD.rowing);
    expect(says({ drive: "steam", sail: 0 })).toBe(HUD.engine[0]);
    // The last of it goes as well as the first.
    expect(gauge({ drive: "steam", fire: 0.1 })?.alarm).toBe(true);
    expect(says({ drive: "steam", fire: 0.1 })).toBe(HUD.engine[2]);
  });

  it("are called sails only where there are some", () => {
    for (const drive of DRIVE_IDS) {
      const isSail = drive === "sail";
      expect(goesBy({ drive })).toBe(isSail ? SHIP.sails : SHIP.works);
      const words = isSail ? SHIP.rigWords : SHIP.worksWords;
      expect(rigWords({ drive, rig: 60 })).toBe(words[2][1]);
    }
  });
});

describe("a warning", () => {
  it("slows the clock, unless it is only that the next thing is on the fire", () => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    const played = (game: Game) => {
      game.region = regionAt(game.world, game.ship).id;
      const s = new Session(game);
      s.setSpeed(4);
      for (let i = 0; i < 30; i++) s.frame(1000 / 30);
      return { speed: s.speed, said: s.notices.map((n) => n.text) };
    };
    const low = played(under({ drive: "steam", fire: 0.51 }, { coal: 1 }));
    expect(low).toEqual({ speed: 1, said: expect.arrayContaining([NOTICE.supply.low.fuel]) });
    const out = played(under({ drive: "steam", fire: 0.01 }));
    expect(out).toEqual({ speed: 1, said: expect.arrayContaining([NOTICE.supply.out.fuel]) });
    const timber = played(under({ drive: "steam" }, { coal: 1, timber: 9 }));
    const burning = NOTICE.burning(GOODS.timber.name);
    expect(timber).toEqual({ speed: 4, said: expect.arrayContaining([burning]) });
  });

  it("comes once when it runs low and once when it is out, about fuel or the battery", () => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    const told = (game: Game, ticks: number) => {
      const s = new Session(game);
      for (let i = 0; i < ticks; i++) s.frame(1000 / 30);
      return s.notices.map((n) => n.text);
    };
    const flat = told(under({ drive: "solar", charge: 0.0001 }), 60);
    expect(flat).toContain(NOTICE.supply.out.charge);
    const low = told(under({ drive: "steam", fire: 0.5 }, { coal: 1 }), 60);
    expect(low.filter((text) => text === NOTICE.supply.low.fuel)).toHaveLength(1);
    const out = told(under({ drive: "steam", fire: 0.01 }), 90);
    expect(out.filter((text) => text === NOTICE.supply.out.fuel)).toHaveLength(1);
  });
});
