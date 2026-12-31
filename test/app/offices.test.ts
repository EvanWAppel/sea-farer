import { describe, expect, it } from "vitest";
import { suggested, suggestionWords } from "../../src/app/captains";
import { empireReport, officeWords } from "../../src/app/empire";
import { type IslandEvent, newsOf } from "../../src/app/news";
import { barWords } from "../../src/app/trial";
import { BUILDINGS, OFFICE, REGION } from "../../src/content/holdings";
import { ANSWERS, WIN } from "../../src/content/hub";
import type { Holding } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";
import { idle, realm, region, tended } from "../helpers/offices";
import { commission } from "../helpers/routes";
import { bareGame, hold, islandsOut } from "../helpers/upkeep";

describe("what the empire screen says of offices", () => {
  it("is how many regions are the player's, of those that open the hub", () => {
    const { game } = region(0);
    expect(empireReport(game)).toMatchObject({ bill: null });
    expect(empireReport(game).control).toContain(`1 of the ${WIN.regions} regions`);
    game.hub.stage = "open";
    expect(empireReport(game).control).toBe("You control one region.");
  });

  it("is which regions look after themselves, and what they cost in all", () => {
    const game = realm(3);
    game.coin = 6 * 3 * OFFICE.coin;
    const sent = 3 * REGION.hold * OFFICE.dues;
    const says = () => empireReport(game).bill;
    expect(says()).toBe(
      `3 regions look after themselves. They send ${sent} coin a day, and cost ${3 * OFFICE.coin}.`,
    );
    const open = empireReport(game).regions.filter((r) => r.office?.startsWith("Looks after"));
    expect(open).toHaveLength(3);
    expect(open[0]?.office).toContain(`Sends ${REGION.hold * OFFICE.dues} coin a day`);
    expect(open[0]?.office).toContain(`costs ${OFFICE.coin}`);
    for (const h of game.holdings) Object.assign(h, idle);
    expect(says()).toContain(`They send nothing, and cost ${3 * OFFICE.coin}.`);
    expect(says()).toContain("There is coin for 6 days.");
  });

  it("leaves out of the bill whichever is shut", () => {
    const game = realm(2);
    for (const h of game.holdings) Object.assign(h, idle);
    game.offices.open.pop();
    game.coin = 2 * OFFICE.coin;
    const { bill } = empireReport(game);
    expect(bill).toContain(
      `One region looks after itself. It sends nothing, and costs ${OFFICE.coin}.`,
    );
    expect(bill).toContain("There is coin for 2 days.");
  });

  it("is what the machine pays, if it was told to carry on", () => {
    const { game } = tended();
    expect(empireReport(game).machine).toBeNull();
    Object.assign(game.hub, { stage: "settled", answer: "keep", settled: game.tick });
    expect(empireReport(game).machine).toContain(`${ANSWERS.keep.coin} coin a day`);
  });

  it("is what is the matter with one that doesn't", () => {
    const { game, id, seat, others } = tended();
    const says = () => officeWords(game, id);
    expect(says()).toContain("Looks after itself");
    game.offices.open = [];
    expect(says()).toContain("isn't the coin");
    seat.stage = "unrest";
    expect(says()).toContain("in open unrest");
    seat.stage = "calm";
    others[0].stage = "unrest";
    expect(says()).toContain("don't control");
    others[0].stage = "calm";
    Object.assign(seat, {
      buildings: [],
      building: { id: "office", ready: game.tick + ticksIn(2) },
    });
    expect(says()).toContain("ready in 2 days");
    seat.building = null;
    expect(says()).toBe("A regional office would let it look after itself.");
    others[0].stage = "unrest";
    expect(says()).toBeNull();
  });

  it("is that an island in one is fed, and safe for as long as there is pay", () => {
    const { game } = tended(5 * OFFICE.coin, { ...idle, stability: 28 });
    const [first] = empireReport(game).islands;
    expect(first).toMatchObject({ food: "The region sees to it", hungry: false });
    expect(first?.leaving).toBe("Safe while its office is open. There is coin for 5 days");
    expect(empireReport(tended().game).islands[0]).toMatchObject({
      leaving: "Safe if you leave it",
      worst: null,
    });
  });
});

describe("news of offices", () => {
  it("is urgent when one shuts or is about to, and not days before", () => {
    const { game, id } = tended();
    const urgent = (event: IslandEvent) => newsOf(game, [event]).urgent;
    expect(urgent({ type: "office-shut", region: id, why: "coin" })).toBe(true);
    expect(urgent({ type: "office-pay", days: 1 })).toBe(true);
    expect(urgent({ type: "office-pay", days: OFFICE.warns - 0.1 })).toBe(false);
    expect(urgent({ type: "office-open", region: id })).toBe(false);
  });

  it("says why one has shut", () => {
    const { game, id } = tended();
    const why = (["coin", "region", "unrest", "lost"] as const).map(
      (w) => newsOf(game, [{ type: "office-shut", region: id, why: w }]).text,
    );
    expect(new Set(why).size).toBe(4);
    expect(why[0]).toContain("no coin");
  });

  it("says how long there is pay for", () => {
    const { game } = tended();
    const { text } = newsOf(game, [{ type: "office-pay", days: 2.5 }]);
    expect(text).toContain("for 2.5 days");
  });
});

describe("why an office can't be built", () => {
  it("is said in words", () => {
    const game = bareGame();
    const islands = islandsOut(game, "easy");
    const holdings = islands.slice(0, REGION.hold).map((i) => hold(game, i));
    const [first, second] = holdings as [Holding, Holding];
    anchorBy(game, islandById(game.world, first.island));
    Object.assign(first.stores, BUILDINGS.office.needs);
    const why = () => barWords(game, { type: "build", building: "office" });
    expect(why()).toBeNull();
    second.buildings = ["office"];
    expect(why()).toContain("has one already");
    second.stage = "unrest";
    second.buildings = [];
    expect(why()).toContain("don't control");
  });
});

describe("a supply run", () => {
  it("isn't suggested to an island that is looked after, unless there is no other", () => {
    const { game, holdings } = tended();
    const captain = commission(game, game.home);
    const run = suggested(game, captain);
    expect(holdings.map((h) => h.island)).toContain(run?.to);
    expect(suggestionWords(game, run)).toContain("for instance");
    // It feeds itself as well, and still wants visits, however far it is.
    const far = hold(game, islandsOut(game, "hard").at(-1) as number, { garrison: 0 });
    far.stores.provisions = 80;
    expect(suggested(game, captain)?.to).toBe(far.island);
    // Somebody is seeing to it, and that is still where another would be more use.
    commission(game, game.home, { order: { kind: "supply", from: game.home, to: far.island } });
    expect(suggested(game, captain)?.to).toBe(far.island);
  });
});
