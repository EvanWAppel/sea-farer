import { describe, expect, it } from "vitest";
import { patrolsFor, raidsFor, runWords } from "../../src/app/captains";
import { toPatrol, toRaid } from "../../src/app/passage";
import { officialName } from "../../src/app/places";
import { RAIDING } from "../../src/content/captains";
import { FORAY } from "../../src/content/company";
import { days as inDays, inside } from "../../src/content/empire-words";
import { captainStrength } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { passCompany } from "../../src/sim/forays";
import { type Game, obey } from "../../src/sim/game";
import { raidOdds } from "../../src/sim/raids";
import { regionOf } from "../../src/sim/regions";
import { isWatching, mealsFor } from "../../src/sim/routes";
import { type Captain, type Order, ticksIn } from "../../src/sim/state";
import { atWar, neighbours } from "../helpers/dealings";
import { another, commission, passFor } from "../helpers/routes";
import { hold } from "../helpers/upkeep";

/** Islands of the player's near home and in one region far from it, and one that is nobody's. */
function realm() {
  const game = neighbours(3);
  const { islands, regions, ports } = game.world;
  const taken = [...game.domains, ...ports, ...game.holdings].map((d) => d.island);
  const near = regionOf(game, game.home);
  const free = islands.filter((i) => regions[i.region]?.ring === "rim" && !taken.includes(i.id));
  const other = free.find((i) => i.region !== near);
  const nobodys = free.find((i) => i !== other && i.id !== game.home);
  if (!other || !nobodys) throw new Error("not enough islands");
  hold(game, other.id, { garrison: 3 });
  const [first] = game.holdings;
  const base = first?.island as number;
  return { game, near, far: other.region, other: other.id, base, nobodys: nobodys.id };
}

/** Days until something is so, by the game's own rules. */
function takes(game: Game, test: () => boolean): number {
  const from = game.tick;
  let days = -1;
  passFor(game, 40, () => {
    passCompany(game);
    if (days < 0 && test()) days = (game.tick - from) / ticksIn(1);
    if (days >= 0) game.tick = from + ticksIn(40);
  });
  return days;
}

type Ship = Partial<Captain["ship"]>;
/** With enough to eat: a hungry crew is slower, and is told so elsewhere. */
const armed = () => ({
  kind: "sloop" as const,
  hands: 9,
  gear: ["muskets" as const],
  hold: noGoods({ provisions: 20 }),
});

describe("what a captain sees to before going where they are told", () => {
  // Each promise is copied before time passes, or it would change along with the captain.
  /** Everywhere somebody could be told from: in port, or at sea on the way there. */
  const places = ["home", "base", "nobodys"] as const;
  const states: [string, Ship][] = [
    ["sound", {}],
    ["worn", { hull: 60, rig: 70 }],
    ["badly holed", { hull: RAIDING.mend - 15 }],
  ];

  it("is counted in when they get to a patrol, and what they are like by then", () => {
    const all = realm();
    let waits = 0;
    for (const region of [all.near, all.far])
      for (const place of places)
        for (const sails of [false, true])
          for (const [what, state] of states) {
            const game = another(all.game, "patrol");
            const island = place === "home" ? game.home : all[place];
            const leg = { from: all.other, left: game.tick, lands: game.tick + ticksIn(0.4) };
            const ship = { ...armed(), ...state };
            const captain = commission(game, island, sails ? { leg } : {}, ship);
            const { days, later, mends } = structuredClone(toPatrol(game, captain, region));
            const { hull } = captain.ship;
            obey(game, {
              type: "order-captain",
              id: captain.id,
              order: { kind: "patrol", region },
            });
            const took = takes(game, () => isWatching(game, captain, region));
            const about = `${what}, ${place}, ${sails}, ${region}`;
            expect(Math.abs(days - took), about).toBeLessThan(0.06);
            expect(
              Math.abs(captainStrength(later) / captainStrength(captain) - 1),
              about,
            ).toBeLessThan(0.015);
            expect(mends, about).toBe(captain.ship.hull > hull + 1);
            if (mends) waits++;
          }
    expect(waits).toBeGreaterThan(5);
  });

  it("is in what is said of a patrol, and of the raid it is for", () => {
    const { game, far, other } = realm();
    const holding = game.holdings.find((h) => h.island === other);
    if (!holding) throw new Error("no island");
    const leg = { from: other, left: game.tick, lands: game.tick + ticksIn(0.4) };
    const worn = { ...armed(), hull: 60 };
    const captain = commission(game, game.home, { leg }, worn);
    const { days, later } = toPatrol(game, captain, far);
    expect(days).toBeGreaterThan(40 / RAIDING.mends);
    const said = () => patrolsFor(game, captain).find((p) => p.region === far);
    holding.raid = { lands: game.tick + ticksIn(days - 0.1), strength: 8 };
    expect(said()?.raids).toEqual([
      `Too far to be in time for the raid on ${inside(officialName(game, other))}.`,
    ]);
    expect(said()?.says).toContain(`There in ${inDays(days)}`);
    expect(said()?.says).toContain("mended first");
    holding.raid.lands = game.tick + ticksIn(days + 0.1);
    const [raid] = said()?.raids ?? [];
    game.captains = [
      { ...later, leg: null, island: other, order: { kind: "patrol", region: far } },
    ];
    const odds = Math.round(raidOdds(game, holding, holding.raid) * 100);
    expect(raid).toContain(`${odds}% of the time`);
  });

  it("is counted in when they get to where a supply run begins", () => {
    const all = realm();
    for (const place of places)
      for (const from of ["home", "base", "other"] as const)
        for (const sails of [false, true]) {
          const game = another(all.game, "run");
          const [island, load] = [place, from].map((p) => (p === "home" ? game.home : all[p]));
          const leg = { from: all.other, left: game.tick, lands: game.tick + ticksIn(0.4) };
          const busy = { ready: game.tick + ticksIn(0.2) };
          const captain = commission(game, island as number, sails ? { leg } : busy, {
            hold: noGoods({ provisions: 20 }),
          });
          const to = game.holdings[1]?.island as number;
          const order: Order = { kind: "supply", from: load as number, to };
          const { says } = runWords(game, captain, order);
          obey(game, { type: "order-captain", id: captain.id, order });
          const took = takes(game, () => !captain.leg && captain.island === load);
          const about = `${place}, ${from}, ${sails}`;
          if (island === load && !sails) expect(says, about).not.toContain("first");
          else {
            const [, n] = / way\. ([\d.]+) days? to get to .* first/.exec(says) ?? [];
            expect(Math.abs(Number(n) - took), about).toBeLessThan(0.15);
          }
        }
  });

  it("is only mending before a raid where they can be mended, or have to be", () => {
    const all = realm();
    atWar(all.game, "salvage");
    for (const place of places)
      for (const sails of [false, true])
        for (const hull of [FORAY.sound, 60, 30])
          for (const food of ["plenty", "just enough", "none"] as const) {
            const game = another(all.game, "raid");
            const island = place === "home" ? game.home : all[place];
            const leg = { from: all.other, left: game.tick, lands: game.tick + ticksIn(0.4) };
            const ship = { ...armed(), hull };
            const captain = commission(game, island, sails ? { leg } : {}, ship);
            // Just enough to go now, and not after eating some on the way.
            const least = Math.ceil(mealsFor(captain.ship, FORAY.food));
            captain.ship.hold.provisions = { plenty: 40, "just enough": least, none: 0 }[food];
            game.stores.provisions = 100;
            const { later, mends } = structuredClone(toRaid(game, captain));
            const [report] = raidsFor(game, captain);
            expect(report?.says.includes("mended first")).toBe(mends);
            obey(game, {
              type: "order-captain",
              id: captain.id,
              order: { kind: "raid", on: "salvage" },
            });
            const off = () => captain.leg && game.domains.some((d) => d.island === captain.island);
            expect(takes(game, () => Boolean(off()))).toBeGreaterThanOrEqual(0);
            const about = `${place}, ${sails}, ${hull}, ${food}`;
            expect(Math.abs(later.ship.hull - captain.ship.hull), about).toBeLessThan(2);
          }
  });
});
