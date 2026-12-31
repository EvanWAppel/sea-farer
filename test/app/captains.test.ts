import { describe, expect, it } from "vitest";
import { callersAt } from "../../src/app/callers";
import {
  captainReport,
  captainsAllowed,
  escortWords,
  hiringHere,
  idlers,
  knowsCaptains,
  offerFrom,
  orderBar,
  orderWords,
  patrolsFor,
  payOffWords,
  placesFor,
  raidsFor,
  runWords,
  shipsFor,
  suggested,
} from "../../src/app/captains";
import { empireReport, standingOf } from "../../src/app/empire";
import { noteFor } from "../../src/app/pages";
import { officialName } from "../../src/app/places";
import { barWords, whyNot } from "../../src/app/trial";
import { CAPTAIN_BARS, habitWords } from "../../src/content/captain-words";
import { CAPTAINS, HABIT_IDS, HABITS, LOYALTY, RAIDING } from "../../src/content/captains";
import { FORAY } from "../../src/content/company";
import { REFUSED } from "../../src/content/text";
import {
  barToOrder,
  captainStrength,
  captainWage,
  driftOf,
  hireFee,
  missingHands,
  moodOf,
  promoteFee,
} from "../../src/sim/captains";
import { sailDays } from "../../src/sim/convoy";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { quarryFor } from "../../src/sim/forays";
import { type Game, obey } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { defenceOf, raidOdds } from "../../src/sim/raids";
import { landOf, regionOf } from "../../src/sim/regions";
import { type Applicant, type Captain, type LaidUp, ticksIn } from "../../src/sim/state";
import { alongside } from "../helpers/captains";
import { atWar, neighbours } from "../helpers/dealings";
import { gameAtHome, layUp } from "../helpers/fleet";
import { anchorHome } from "../helpers/game";
import { gameInPort } from "../helpers/ports";
import { archipelago, commission, HOUR, passFor } from "../helpers/routes";
import { hold, islandsIn, islandsOut } from "../helpers/upkeep";

const ada: Applicant = { name: "Ada Quill", habit: "grand" };

/** In somebody else's port, with a ship laid up at home and somebody who wants it. */
function applying() {
  const { game, port } = gameInPort();
  port.bridge = { captain: ada, until: ticksIn(99) };
  game.coin = 500;
  layUp(game, "brig", { hands: 20 }, { called: "Late Ledger" });
  return { game, port };
}

describe("somebody looking for a ship", () => {
  it("is described, the bad with the good, from the numbers", () => {
    for (const id of HABIT_IDS) {
      const { good, bad } = habitWords(HABITS[id]);
      expect(good.length).toBeGreaterThan(0);
      expect(bad.length).toBeGreaterThan(0);
    }
    expect(habitWords(HABITS.grand)).toEqual({
      good: ["20% stronger in raids and on patrol"],
      bad: ["35% more pay"],
    });
    expect(habitWords(HABITS.loyal).good).toEqual(["50% slower to take offence"]);
  });

  it("says their wage by ship, and what each ship laid up would cost now", () => {
    const { game } = applying();
    const hiring = hiringHere(game);
    expect(hiring?.who).toMatchObject({ name: "Ada Quill", habit: HABITS.grand.name });
    expect(hiring?.who?.wages).toContain("5.4 for a sloop");
    const [ship] = hiring?.ships ?? [];
    const [laid] = game.laidUp;
    if (!laid || !ship) throw new Error("no ship");
    expect(ship).toMatchObject({ which: 0, bar: null });
    expect(ship.says).toContain(`${hireFee(ada, laid)} coin now`);
    expect(ship.says).toContain("at home");
  });

  it("charges for the hands a ship is short of as well", () => {
    const { game } = applying();
    layUp(game, "brig", { hands: 0 }, { called: "Empty Threat" });
    const [full, empty] = game.laidUp;
    if (!full || !empty) throw new Error("no ships");
    expect(hireFee(ada, empty)).toBeGreaterThan(hireFee(ada, full));
    const [whole, short] = hiringHere(game)?.ships ?? [];
    const missing = missingHands(empty.ship);
    expect(missing).toBeGreaterThan(1);
    expect(short?.says).toContain(
      `${hireFee(ada, empty)} coin now, the ${missing} hands it is short of included, then`,
    );
    expect(whole?.says).toContain(`${hireFee(ada, full)} coin now, then`);
  });

  it("says what is in the way: coin, a ship that isn't ready, or too many captains", () => {
    const { game } = applying();
    layUp(game, "sloop", {}, { how: "coming", ready: ticksIn(40) });
    const bars = () => hiringHere(game)?.ships.map((s) => s.bar);
    expect(bars()).toEqual([null, CAPTAIN_BARS["hire-captain"]["not-now"]]);
    game.coin = 3;
    expect(bars()?.[0]).toBe(CAPTAIN_BARS["hire-captain"]["no-coin"]);
    for (let i = 0; i < CAPTAINS.most; i++) commission(game, game.home);
    expect(bars()?.[0]).toBe(CAPTAIN_BARS["hire-captain"]["crew-full"]);
    game.captains.pop();
    expect(bars()?.[0]).toBe(CAPTAIN_BARS["hire-captain"].level);
  });

  it("is on the tab, but not before pay that is owed", () => {
    const { game, port } = applying();
    game.ship.hands = 4;
    expect(noteFor(game, "crew")).toBe("a captain is looking");
    const cook = { name: "Bo", role: "cook", trait: "tidy", owed: 0 } as const;
    port.berth = { person: cook, until: ticksIn(99) };
    expect(noteFor(game, "crew")).toBe("two people are looking");
    game.people = [{ ...cook, owed: 99 }];
    expect(noteFor(game, "crew")).toBe("owed pay");
  });

  it("isn't mentioned before there could be one, and is once there could", () => {
    const { game } = gameInPort();
    expect(knowsCaptains(game)).toBe(false);
    expect(hiringHere(game)).toBeNull();
    for (const { id } of game.world.islands.slice(5, 5 + CAPTAINS.islands)) hold(game, id);
    expect(knowsCaptains(game)).toBe(true);
    expect(hiringHere(game)).toMatchObject({ who: null });
    expect(hiringHere(gameAtHome())).toBeNull();
  });
});

describe("what is said about a captain", () => {
  it("says who, what, where and when", () => {
    const { game, islands } = archipelago();
    const [a = 0] = islands;
    const supply = { kind: "supply", from: game.home, to: a } as const;
    const captain = commission(game, game.home, { order: supply, called: "Late Ledger" });
    const name = officialName(game, a).replace(/^The /, "the ");
    expect(captainReport(game, captain)).toMatchObject({
      ship: "Late Ledger, a sloop",
      where: "At home",
      order: `Supply run, home to ${name}`,
    });
    const leg = { from: game.home, left: game.tick, lands: game.tick + ticksIn(2) };
    Object.assign(captain, { island: a, leg });
    expect(captainReport(game, captain).where).toBe(`On the way to ${name}, there in 2 days`);
    Object.assign(captain, { island: game.home, leg: null, order: { kind: "escort" } });
    captain.ship.hull = 50;
    expect(captainReport(game, captain).where).toBe("At home, being mended");
  });

  it("says how good the crew is, what that does, and how far it is to being better", () => {
    const { game } = archipelago();
    const { ship } = commission(game, game.home, { called: "Late Ledger" });
    const crew = () => captainReport(game, game.captains[0] as Captain).crew;
    expect(crew()).toBe("Green. No help to anybody yet. 0% of the way to able.");
    ship.xp = 200;
    expect(crew()).toMatch(/^Able\. 2% faster, .*\. 50% of the way to seasoned\.$/);
    ship.xp = 9000;
    expect(crew()).toMatch(/^Old hands\. 6% faster, .*\. There is nothing left to teach them\.$/);
  });

  it("says how many there can be, and which level brings another", () => {
    const { game } = archipelago();
    const hire = (n: number) => {
      while (game.captains.length < n) commission(game, game.home);
    };
    expect(captainsAllowed(game)).toBe(
      "0 of the 2 captains your level allows. Level 3 brings room for another.",
    );
    hire(4);
    expect(captainsAllowed(game)).toBe(
      "4 captains, and your level allows 2. They all stay, but nobody else will sign on.",
    );
    game.xp = xpFor(5);
    expect(captainsAllowed(game)).toBe(
      "4 of the 5 captains your level allows. Level 7 brings room for another.",
    );
    game.xp = xpFor(TOP_LEVEL);
    expect(captainsAllowed(game)).toBe("4 of the 8 captains your level allows.");
  });

  it("says each order in words", () => {
    const game = neighbours();
    const region = regionOf(game, game.home);
    // In a sentence it doesn't begin.
    const name = game.world.regions[region]?.name.replace(/^The /, "the ");
    expect(orderWords(game, { kind: "patrol", region })).toBe(`Patrol, ${name}`);
    expect(orderWords(game, { kind: "raid", on: "salvage" })).toBe("Raiding the Company");
    expect(orderWords(game, { kind: "escort" })).toBe("Escort, with you");
    expect(orderWords(game, null)).toBe("Waiting to be told");
  });

  it("gives every reason their mood moves, which add up to how fast it does", () => {
    const { game } = archipelago();
    for (const habit of ["early", "duels"] as const)
      for (const order of [null, { kind: "escort" } as const])
        for (const owed of [0, 0.9, 7]) {
          const captain = commission(game, game.home, { habit, order, owed });
          const { reasons } = captainReport(game, captain).mood;
          const sum = reasons.reduce((n, r) => n + r.by, 0);
          expect(sum).toBeCloseTo(driftOf(captain));
          expect(reasons.length).toBe(Math.max(1, Number(order === null) + Number(owed >= 1)));
        }
  });

  it("says when the next bad thing comes of it, and nothing while it is going well", () => {
    const { game } = archipelago();
    const at = (loyalty: number, order: null | { kind: "escort" } = null) =>
      captainReport(game, commission(game, game.home, { loyalty, order })).mood.until;
    expect(at(LOYALTY.sour + 4)).toMatch(/^Unhappy in 4 days/);
    expect(at(LOYALTY.forSale + 3)).toMatch(/^Open to offers in 3 days/);
    expect(at(5)).toMatch(/^Gone in 5 days/);
    expect(at(5, { kind: "escort" })).toBeNull();
  });

  it("counts debt that grows, when there isn't the coin to pay anybody", () => {
    const escort = { kind: "escort" } as const;
    const starts = [
      { loyalty: 60, owed: 0, order: null },
      { loyalty: 60, owed: 0, order: escort },
      { loyalty: 60, owed: 3, order: escort },
      { loyalty: 34, owed: 3, order: escort, habit: "duels" },
      { loyalty: 19, owed: 6, order: escort },
    ] as const;
    for (const some of starts) {
      const { game } = archipelago(1);
      const captain = commission(game, game.home, some);
      expect(captainReport(game, captain).mood.until ?? "").not.toContain("no pay");
      game.coin = 0;
      const { until } = captainReport(game, captain).mood;
      expect(until).toContain("if there is no pay");
      const [, n] = / in ([\d.]+) days?/.exec(until ?? "") ?? [];
      const [was, from] = [moodOf(captain), game.tick];
      const isSame = () => game.captains.includes(captain) && moodOf(captain) === was;
      while (isSame()) passFor(game, HOUR);
      expect(Math.abs(Number(n) - (game.tick - from) / ticksIn(1))).toBeLessThan(0.15);
    }
  });

  it("gives no reasons for somebody who is leaving whatever happens", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { loyalty: 0, owed: 9 });
    const { reasons, until } = captainReport(game, captain).mood;
    expect(reasons).toEqual([]);
    expect(until).toMatch(/^Has had enough/);
  });

  it("minds pay that is a coin late, and not a part of one", () => {
    const { game } = archipelago(1);
    const late = (owed: number) => captainReport(game, commission(game, game.home, { owed })).late;
    expect([late(0.9), late(1)]).toEqual([false, true]);
  });

  it("says where an escort is by whether the player can see them", () => {
    const { game } = archipelago(1);
    anchorHome(game);
    const [island = 0] = islandsIn(game, regionOf(game, game.home));
    const leg = { from: game.home, left: game.tick, lands: game.tick + ticksIn(1) };
    const captain = commission(game, island, { order: { kind: "escort" }, leg });
    expect(captainReport(game, captain).where).toBe(
      `Catching you up, by way of ${officialName(game, island)}`,
    );
    alongside(game, captain);
    expect(captainReport(game, captain).where).toBe("With you");
  });

  it("has names that fit in a sentence", () => {
    const { game, islands } = archipelago(1);
    const [island = 0] = islands;
    const region = regionOf(game, island);
    landOf(game, island).name = "The Hollow Tooth";
    Object.assign(game.world.regions[region] ?? {}, { name: "The Sea, Remembering" });
    const run = { kind: "supply", from: island, to: game.home } as const;
    expect(orderWords(game, run)).toBe("Supply run, the Hollow Tooth to home");
    expect(orderWords(game, { kind: "patrol", region })).toBe("Patrol, the Sea, Remembering");
    const captain = commission(game, game.home, { name: "Ada Quill", order: run });
    expect(patrolsFor(game, captain)[0]?.name).toBe("the Sea, Remembering");
    const { from } = placesFor(game, captain, run);
    expect(from.map((p) => p.name)).toEqual(["Home", "The Hollow Tooth"]);
    expect(callersAt(game, game.home)).toEqual(["Ada Quill brings supplies from the Hollow Tooth"]);
  });

  it("counts whoever could be told something, and has nothing to do", () => {
    const { game } = archipelago(1);
    const idle = commission(game, game.home);
    commission(game, game.home, { order: { kind: "escort" } });
    commission(game, game.home, { loyalty: 0 });
    expect(idlers(game)).toEqual([idle]);
  });

  it("says what they are owed, and what an offer would take to match", () => {
    const { game } = archipelago();
    const captain = commission(game, game.home, { owed: 6.8, loyalty: 10 }, { kind: "cutter" });
    expect(captainReport(game, captain).owed).toBe("Owed 6 coin, which is 2 days of it");
    expect(offerFrom(game, captain)).toBeNull();
    captain.offer = { by: "bureau", coin: 60, until: game.tick + ticksIn(1.5) };
    expect(offerFrom(game, captain)).toMatchObject({ bar: null, waits: "They answer in 1.5 days" });
    game.coin = 59;
    expect(offerFrom(game, captain)?.bar).toContain("59 coin");
  });
});

describe("a supply run", () => {
  /** Three islands of the player's, the second of them hungriest, and food at home. */
  function hungry() {
    const { game, islands, holdings } = archipelago(3);
    const [a, b, c] = islands as [number, number, number];
    holdings.forEach((h, i) => {
      h.stores.provisions = [12, 1, 8][i] ?? 0;
    });
    game.stores.provisions = 40;
    return { game, a, b, c, holdings, captain: commission(game, game.home) };
  }

  it("is suggested to whoever runs out of food first, from where there is most", () => {
    const { game, b, c, captain, holdings } = hungry();
    expect(suggested(game, captain)).toEqual({ from: game.home, to: b });
    // Somebody else is seeing to it.
    commission(game, game.home, { order: { kind: "supply", from: game.home, to: b } });
    expect(suggested(game, captain)).toEqual({ from: game.home, to: c });
    game.stores.provisions = 0;
    for (const h of holdings) if (h.island === b) h.stores.provisions = 60;
    expect(suggested(game, captain)).toEqual({ from: b, to: c });
  });

  it("can't be suggested with nowhere to go", () => {
    const game = gameAtHome();
    expect(suggested(game, commission(game, game.home))).toBeNull();
  });

  it("says what each place can spare and is short of, and how far it is", () => {
    const { game, b, captain, holdings } = hungry();
    // Some of it is wanted for the workshop there.
    game.stores.timber = 60;
    const run = { from: game.home, to: b };
    const { from, to } = placesFor(game, captain, run);
    expect(from.map((p) => p.island)).toEqual([game.home, ...holdings.map((h) => h.island)]);
    expect(from[0]?.has).toMatch(/^Spare: [1-5]\d timber and 40 provisions$/);
    expect(from.find((p) => p.island === b)?.far).toBe("the other end");
    const there = to.find((p) => p.island === b);
    expect(there?.lacks).toMatch(/^Short of \d+ provisions$/);
    expect(there?.food).toMatch(/^Food for /);
    const days = Number(sailDays(game, captain, b, game.home).toFixed(1));
    const duration = days === 1 ? "1 day" : `${days} days`;
    expect(there?.far).toBe(`${duration} away`);
    expect(runWords(game, captain, run)).toMatchObject({ can: true, warns: null });
    expect(runWords(game, captain, run).says).toContain(`${duration} each way`);
  });

  it("warns when there is no food to load", () => {
    const { game, b, captain } = hungry();
    game.stores.provisions = 0;
    expect(runWords(game, captain, { from: game.home, to: b }).warns).toMatch(/no food to spare/);
  });
});

describe("other orders", () => {
  it("say what a patrol adds, and to a raid that is on its way", () => {
    const { game, holdings } = archipelago(2);
    const [first] = holdings;
    if (!first) throw new Error("no islands");
    const captain = commission(game, first.island, {}, { hands: 8, gear: ["muskets"] });
    const region = regionOf(game, first.island);
    first.raid = { lands: game.tick + ticksIn(2), strength: 8 };
    const was = raidOdds(game, first, first.raid);
    const report = patrolsFor(game, captain).find((p) => p.region === region);
    const adds = captainStrength(captain);
    expect(report?.says).toContain(`Adds ${Number(adds.toFixed(1))} to the defence of 2 islands`);
    const before = defenceOf(game, first);
    captain.order = { kind: "patrol", region };
    expect(defenceOf(game, first)).toBeCloseTo(before + adds);
    const would = raidOdds(game, first, first.raid);
    const [percentWas, percentWould] = [was, would].map((n) => Math.round(n * 100));
    expect(report?.raids[0]).toContain(`${percentWould}% of the time, and not ${percentWas}%`);
  });

  it("don't promise a patrol to a raid that lands first", () => {
    const { game, holdings } = archipelago(1);
    const [first] = holdings;
    if (!first) throw new Error("no islands");
    first.raid = { lands: game.tick + ticksIn(0.1), strength: 8 };
    const captain = commission(game, game.home);
    const region = regionOf(game, first.island);
    const report = patrolsFor(game, captain).find((p) => p.region === region);
    expect(report?.raids[0]).toMatch(/^Too far to be in time/);
  });

  it("suggest a patrol where nobody is on one first, and then where most is held", () => {
    const game = neighbours(0);
    const at = (ring: "easy" | "hard", n: number) => {
      const [first = 0] = islandsOut(game, ring);
      const region = regionOf(game, first);
      const ids = game.world.islands.filter((i) => i.region === region).map((i) => i.id);
      const islands = ids.filter((id) => id !== game.home).slice(0, n);
      for (const id of islands) hold(game, id, { garrison: 1 });
      return { region, island: islands[0] as number };
    };
    const [few, many] = [at("easy", 1), at("hard", 2)];
    const captain = commission(game, game.home);
    const regions = () => patrolsFor(game, captain).map((p) => p.region);
    expect(regions()).toEqual([many.region, few.region]);
    const order = { kind: "patrol", region: many.region } as const;
    const other = commission(game, many.island, { order });
    expect(regions()).toEqual([few.region, many.region]);
    // The captain it is about isn't somebody else.
    game.captains = [other];
    expect(patrolsFor(game, other).map((p) => p.region)).toEqual([many.region, few.region]);
  });

  it("don't include a raid with nothing to go for", () => {
    const game = neighbours();
    atWar(game, "salvage");
    const captain = commission(game, game.home, {}, { hands: 8, gear: ["muskets"] });
    expect(raidsFor(game, captain)[0]).toMatchObject({ can: true });
    powerOf(game, "salvage").coin = 0;
    expect(raidsFor(game, captain)[0]).toMatchObject({ can: false, says: "" });
    expect(raidsFor(game, captain)[0]?.target).toMatch(/nothing of theirs left/);
  });

  it("sink a ship by the hull it will set out with", () => {
    const game = neighbours();
    atWar(game, "salvage");
    for (const d of game.domains) if (d.by === "salvage") d.strength = 6;
    const captain = commission(game, game.home, {}, { hands: 6, gear: ["muskets"], hull: 40 });
    const { strength = 0 } = quarryFor(game, captain, "salvage") ?? {};
    // As it is now it would be lost, and as it will be, it won't.
    const lost = (FORAY.beaten * strength) / captainStrength(captain);
    expect(lost).toBeGreaterThan(0.4);
    expect(raidsFor(game, captain)[0]?.says).toMatch(
      /come home to mend\. The ship is mended first/,
    );
  });

  it("show what a raid would go for, before it is ordered", () => {
    const game = neighbours();
    const captain = commission(game, game.home, {}, { hands: 8, gear: ["muskets"] });
    expect(raidsFor(game, captain)).toEqual([]);
    atWar(game, "salvage");
    const quarry = quarryFor(game, captain, "salvage");
    const [raid, ...rest] = raidsFor(game, captain);
    if (!quarry || !raid) throw new Error("nothing to raid");
    expect(rest).toEqual([]);
    expect(raid.target).toContain(officialName(game, quarry.island));
    expect(raid.says).toContain(`${Math.round(quarry.odds * 100)}% that they win`);
    expect(raid.says).toContain(`${quarry.coin} coin if they do`);
  });

  it("say what being beaten would cost: the ship, if the others are much the stronger", () => {
    const game = neighbours();
    atWar(game, "salvage");
    const ends = (hands: number) =>
      raidsFor(game, commission(game, game.home, {}, { hands, gear: ["muskets"] }))[0]?.says;
    expect(ends(8)).toMatch(/they come home to mend\.$/);
    expect(ends(1)).toMatch(/they lose the ship\.$/);
  });

  it("are refused by somebody who has had enough, who says so", () => {
    const game = neighbours();
    const captain = commission(game, game.home, { loyalty: 1 });
    expect(orderBar(captain)).toBeNull();
    expect(barToOrder(game, captain, { kind: "patrol", region: 0 })).not.toBe("goodwill");
    captain.loyalty = 0;
    expect(orderBar(captain)).toMatch(/had enough.*bringing the ship back/);
    expect(barToOrder(game, captain, { kind: "patrol", region: 0 })).toBe("goodwill");
  });

  it("promise nothing of a habit that only counts where the player isn't", () => {
    const game = neighbours();
    const armed = { hands: 8, gear: ["muskets" as const] };
    const plain = escortWords(game, commission(game, game.home, { habit: "early" }, armed));
    expect(escortWords(game, commission(game, game.home, { habit: "duels" }, armed))).toBe(plain);
    expect(habitWords(HABITS.duels).good.join()).toMatch(/raids and on patrol/);
  });

  it("say what an escort is worth, or that it would only watch", () => {
    const game = neighbours();
    const armed = commission(game, game.home, {}, { hands: 8, gear: ["muskets"] });
    expect(escortWords(game, armed)).toContain(
      `adds ${Number(captainStrength(armed).toFixed(1))} to your`,
    );
    expect(escortWords(game, commission(game, game.home))).toMatch(/only watches/);
  });
});

describe("their ship", () => {
  it("can be changed for one where they are, asking twice about a smaller one", () => {
    const { game } = archipelago();
    const captain = commission(game, game.home, {}, { kind: "sloop", hands: 9 });
    expect(shipsFor(game, captain)).toEqual({ ships: [], bar: expect.stringMatching(/No other/) });
    layUp(game, "brig", {}, { called: "Late Ledger" });
    layUp(game, "skiff", {}, { called: "Small Beer" });
    layUp(game, "brig", {}, { called: "Elsewhere", island: game.holdings[0]?.island ?? 0 });
    const { ships } = shipsFor(game, captain);
    expect(ships.map((s) => [s.called, s.smaller, s.bar])).toEqual([
      ["Late Ledger", false, null],
      ["Small Beer", true, null],
    ]);
    expect(ships[0]?.says).toContain(
      `${Number(captainWage(captain, { kind: "brig" }).toFixed(1))}`,
    );
    captain.loyalty = 10;
    expect(shipsFor(game, captain).ships[1]?.bar).toBe(CAPTAIN_BARS.promote.goodwill);
    captain.leg = { from: game.home, left: game.tick, lands: game.tick + 999 };
    expect(shipsFor(game, captain)).toEqual({
      ships: [],
      bar: CAPTAIN_BARS.promote["not-in-port"],
    });
  });

  it("costs coin if it is dearer to sail, and nothing if it isn't", () => {
    const game = neighbours();
    const captain = commission(game, game.home, {}, { kind: "sloop" });
    layUp(game, "brig", { hands: 5 });
    layUp(game, "cutter", { hands: 5 });
    const [brig, cutter] = game.laidUp as [LaidUp, LaidUp];
    const wage = (kind: "sloop" | "brig") => captainWage(captain, { kind });
    const fee = (wage("brig") - wage("sloop")) * CAPTAINS.signOn;
    expect(promoteFee(captain, brig)).toBe(Math.ceil(fee));
    expect(promoteFee(captain, cutter)).toBe(0);
    const [up, down] = shipsFor(game, captain).ships;
    expect(up?.says).toContain(`Costs ${Math.ceil(fee)} coin.`);
    expect(down?.says).not.toContain("Costs");
    expect(whyNot("promote", "no-coin")).toMatch(/coin/);
    expect(whyNot("promote", "no-coin")).not.toBe(REFUSED["no-coin"]);
  });

  it("stays when they are paid off, for what they are owed", () => {
    const { game } = archipelago();
    const captain = commission(game, game.home, { owed: 6, called: "Late Ledger" });
    expect(payOffWords(game, captain)).toEqual({
      says: "6 coin, which they are owed. The Late Ledger stays at home.",
      bar: null,
    });
    game.coin = 5;
    expect(payOffWords(game, captain).bar).toBe(CAPTAIN_BARS["pay-off"]["no-coin"]);
  });

  it("is refused in the same words when the order is given", () => {
    const { game } = archipelago();
    const { id } = commission(game, game.home, { owed: 6 });
    game.coin = 5;
    expect(barWords(game, { type: "pay-off", id })).toBe(CAPTAIN_BARS["pay-off"]["no-coin"]);
    expect(obey(game, { type: "pay-off", id })[0]).toMatchObject({ type: "refused" });
  });
});

describe("an island with captains", () => {
  const withCaptains = () => {
    const { game, islands, holdings } = archipelago(2);
    const [a, b] = islands as [number, number];
    return { game, a, b, holding: holdings[0] as (typeof holdings)[0] };
  };
  const report = (game: Game, island: number) =>
    empireReport(game).islands.find((i) => i.island === island);

  it("says who supplies it, and when they are next there", () => {
    const { game, a, b, holding } = withCaptains();
    const order = { kind: "supply", from: b, to: a } as const;
    const captain = commission(game, b, { name: "Ada Quill", order });
    expect(callersAt(game, a)).toEqual([
      `Ada Quill brings supplies from ${officialName(game, b).replace(/^The /, "the ")}`,
    ]);
    expect(callersAt(game, b)).toEqual([
      `Ada Quill loads here for ${officialName(game, a).replace(/^The /, "the ")}`,
    ]);
    const leg = { from: b, left: game.tick, lands: game.tick + ticksIn(1) };
    Object.assign(captain, { island: a, leg });
    expect(callersAt(game, a)[0]).toContain("next in 1 day");
    expect(standingOf(game, holding)).toContain("Ada Quill brings supplies");
    expect(report(game, a)?.captains).toEqual(callersAt(game, a));
  });

  it("doesn't promise that an island is lost while somebody is feeding it", () => {
    const { game, a, b } = withCaptains();
    expect(report(game, a)?.leaving).toMatch(/if you leave it$/);
    commission(game, b, { order: { kind: "supply", from: b, to: a } });
    expect(report(game, a)?.leaving).toMatch(/without what your captains bring$/);
  });

  it("says who patrols, and how much of its defence that is", () => {
    const { game, a, holding } = withCaptains();
    const region = regionOf(game, a);
    holding.raid = { lands: game.tick + ticksIn(1), strength: 5 };
    expect(report(game, a)?.raid?.patrol).toBe(0);
    const order = { kind: "patrol", region } as const;
    const captain = commission(game, game.home, { name: "Ada Quill", order });
    expect(callersAt(game, a)[0]).toMatch(/isn't here yet/);
    captain.island = a;
    captain.ship.hull = RAIDING.mend - 1;
    expect(callersAt(game, a)[0]).toMatch(/once the ship is mended$/);
    captain.ship.hull = 100;
    expect(callersAt(game, a)[0]).toMatch(/^Ada Quill patrols here, and adds /);
    expect(report(game, a)?.raid?.patrol).toBeCloseTo(captainStrength(captain));
  });
});
