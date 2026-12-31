import { describe, expect, it } from "vitest";
import { seekerHere } from "../../src/app/crew";
import { canLand, offersHere, worstOn } from "../../src/app/empire";
import {
  envoyFrom,
  flagOf,
  giftsFor,
  lettersTo,
  mindedBy,
  ownerWords,
  reasonsFor,
  reportOn,
  shutOut,
  warWords,
} from "../../src/app/powers";
import {
  BEFORE,
  BEGAN,
  DEALING,
  DEEDS,
  ENVOY,
  FLAG,
  POWER_WORDS,
} from "../../src/content/power-words";
import { GIFT, OPINION, POWER_IDS, REASONS, TREATY, VIEW } from "../../src/content/powers";
import { gift, payPrice, standing } from "../../src/sim/dealings";
import { obey } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { landOf, regionOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { agreed, atWar, foes, neighbours, passTime } from "../helpers/dealings";
import { addBoat, meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";
import { gameInPort } from "../helpers/ports";
import { afloat, give } from "../helpers/powers";
import { bareGame, hold, islandsIn } from "../helpers/upkeep";

const sumOf = (rows: readonly { by: number }[]) => rows.reduce((sum, r) => sum + r.by, 0);

describe("what the page says of a power", () => {
  it("counts what they hold next to the player's", () => {
    const report = reportOn(neighbours(), "bureau", []);
    expect(report.holds).toContain("4 islands");
    expect(report.yours).toContain("You hold 4 islands with home");
    expect(report.gone).toBe(false);
  });

  it("finds words for how mighty they are and what they think", () => {
    const game = neighbours();
    for (const domain of game.domains) domain.strength = 0.1;
    expect(reportOn(game, "bureau", []).might).toBe("Mostly letterhead");
    for (const domain of game.domains) domain.strength = 100;
    expect(reportOn(game, "bureau", []).might).toBe("Far mightier than you");
    powerOf(game, "bureau").view = VIEW.most;
    expect(reportOn(game, "bureau", []).thinks).toBe(POWER_WORDS.views[0][1]);
    powerOf(game, "bureau").view = -VIEW.most;
    expect(reportOn(game, "bureau", []).thinks).toBe(POWER_WORDS.views.at(-1)?.[1]);
  });

  it("says who they are at war with, the player first", () => {
    const game = neighbours();
    expect(reportOn(game, "bureau", []).wars).toBe(POWER_WORDS.noWars);
    foes(game, "bureau", "salvage");
    atWar(game, "bureau");
    expect(reportOn(game, "bureau", []).wars).toBe("you and the Company");
  });

  it("says what there is on paper, and when it ends", () => {
    const game = neighbours();
    const until = game.tick + ticksIn(3);
    agreed(game, "bureau", { kind: "truce", until });
    agreed(game, "salvage", { tribute: { by: "them", coin: 12, until } });
    expect(reportOn(game, "bureau", []).paper.join()).toContain("another 3 days");
    const [, tribute] = reportOn(game, "salvage", []).paper;
    expect(tribute).toContain("They pay you 12 coin a day for another 3 days");
  });

  it("has nothing much to say of one that has fallen", () => {
    const game = neighbours();
    game.domains = game.domains.filter((d) => d.by !== "bureau");
    expect(reportOn(game, "bureau", []).gone).toBe(true);
  });

  it("gives reasons that add up to what they think, whatever has been going on", () => {
    const game = neighbours();
    powerOf(game, "bureau").view = -37;
    const at = game.tick;
    const deeds = [
      { power: "bureau", what: "boats", by: -12, at },
      { power: "bureau", what: "gift", by: 5, at },
      { power: "salvage", what: "gift", by: 30, at },
    ] as const;
    const reasons = reasonsFor(game, "bureau", deeds);
    expect(reasons.map((r) => r.label)).toContain(DEEDS.boats);
    expect(sumOf(reasons)).toBe(-37);
    expect(reasons.find((r) => r.by === 30)).toBeUndefined();
  });

  it("adds up in the whole points that are shown, whatever is rounded", () => {
    const game = neighbours();
    powerOf(game, "bureau").view = -20.5;
    const deeds = (["boats", "trade", "gift"] as const).map(
      (what, i) =>
        ({ power: "bureau", what, by: [-7.4, -6.4, 3.6][i] as number, at: game.tick }) as const,
    );
    const reasons = reasonsFor(game, "bureau", deeds);
    for (const { by } of reasons) expect(by).toBe(Math.round(by));
    expect(sumOf(reasons)).toBe(Math.round(-20.5));
  });

  it("forgets a deed as fast as the opinion it caused, and no faster", () => {
    const game = neighbours();
    for (const power of game.powers) power.view = VIEW.starts[power.id];
    const deed = { power: "bureau", what: "boats", by: -40, at: game.tick } as const;
    powerOf(game, "bureau").view -= 40;
    passTime(game, 10);
    const reasons = reasonsFor(game, "bureau", [deed]);
    const left = reasons.find((r) => r.label === DEEDS.boats)?.by as number;
    expect(left).toBeGreaterThan(-30);
    expect(left).toBeLessThan(-15);
    // Nothing else has happened, so there is nothing else to explain.
    expect(reasons.map((r) => r.label)).not.toContain(BEFORE);
  });

  it("lists only the four deeds that matter most", () => {
    const game = neighbours();
    const all = ["gift", "trade", "boats", "islands", "refused", "ignored"] as const;
    const deeds = all.map(
      (what, i) => ({ power: "bureau", what, by: -(i + 1) * 3, at: game.tick }) as const,
    );
    const labels = reasonsFor(game, "bureau", deeds).map((r) => r.label);
    expect(labels).toEqual([
      BEGAN,
      ...(["ignored", "refused", "islands", "boats"] as const).map((what) => DEEDS[what]),
      BEFORE,
    ]);
  });

  it("warns about holding too many regions, and only then", () => {
    const { free, each } = OPINION.crowd;
    const game = bareGame();
    powerOf(game, "bureau").terms.kind = "neutral";
    const homes = regionOf(game, game.home);
    const others = game.world.regions.filter((r) => r.ring !== "hub" && r.id !== homes);
    const take = (region: number) => {
      for (const id of islandsIn(game, region).slice(0, 3)) hold(game, id, { garrison: 3 });
    };
    for (const { id } of others.slice(0, free)) take(id);
    expect(reportOn(game, "bureau", []).crowd).toBeNull();
    take(others[free]?.id as number);
    expect(reportOn(game, "bureau", []).crowd).toBe(POWER_WORDS.crowd(free + 1, each));
    expect(reportOn(game, "bureau", []).yours).toContain(`control ${free + 1} regions.`);
  });
});

describe("what can be done about them", () => {
  it("says what a gift would be worth, which is what it turns out to be", () => {
    const game = neighbours();
    const offers = giftsFor(game, "bureau");
    const [small] = offers;
    if (!small) throw new Error("no gifts");
    const was = powerOf(game, "bureau").view;
    gift(game, "bureau", small.coin);
    const by = Math.round(powerOf(game, "bureau").view - was);
    expect(by).toBeGreaterThan(0);
    expect(small.says).toContain(`${by} point`);
    expect(GIFT.worth).toBeGreaterThan(0);
  });

  it("gives nothing away by looking", () => {
    const game = neighbours();
    const before = JSON.stringify(game);
    giftsFor(game, "bureau");
    lettersTo(game, "bureau");
    reportOn(game, "bureau", []);
    expect(JSON.stringify(game)).toBe(before);
  });

  it("says how much is missing for a gift", () => {
    const game = neighbours();
    game.coin = 20;
    expect(giftsFor(game, "bureau")[0]).toMatchObject({ can: false });
    expect(giftsFor(game, "bureau")[0]?.says).toContain("5 coin short");
  });

  it("warns that their enemies won't like it", () => {
    const game = neighbours();
    expect(mindedBy(game, "bureau")).toBeNull();
    foes(game, "bureau", "unmoored");
    expect(mindedBy(game, "bureau")).toContain("The Unmoored");
  });

  it("asks what they would say, and gives their own reason when it is no", () => {
    const game = neighbours();
    const pact = () => lettersTo(game, "bureau").find((l) => l.what === "pact");
    expect(standing(game, "bureau", "pact")).toBe("cool");
    expect(pact()).toMatchObject({ can: false });
    expect(pact()?.says).toContain(REASONS.cool());
    powerOf(game, "bureau").view = 90;
    expect(pact()).toMatchObject({ can: true });
  });

  it("says that tribute ends a war, only when there is one", () => {
    const game = neighbours();
    const pay = () => lettersTo(game, "bureau").find((l) => l.what === "pay")?.says;
    expect(pay()).not.toContain("ends the war");
    atWar(game, "bureau");
    expect(pay()).toContain("ends the war");
    expect(pay()).toContain(`${payPrice(game, "bureau")} coin a day`);
  });

  it("says what everybody will think of a war that breaks a treaty", () => {
    const game = neighbours();
    expect(warWords(game, "bureau")).not.toContain("cheat");
    agreed(game, "bureau", { kind: "pact" });
    expect(warWords(game, "bureau")).toContain(`cheat, and think ${OPINION.breach} points less`);
  });

  it("says that a war breaks a promise to pay, and not one to be paid", () => {
    const until = ticksIn(99);
    for (const by of ["you", "them"] as const) {
      const game = neighbours();
      agreed(game, "bureau", { tribute: { by, coin: 9, until } });
      const words = warWords(game, "bureau");
      expect(words).toContain("The tribute stops.");
      expect(words.includes(`cheat, and think ${OPINION.breach} points less`)).toBe(by === "you");
      const before = powerOf(game, "salvage").view;
      obey(game, { type: "declare", on: "bureau" });
      expect(powerOf(game, "salvage").view - before).toBeCloseTo(
        by === "you" ? -OPINION.breach : 0,
      );
    }
  });

  it("counts only the ports the player knows of when it warns of a war", () => {
    const { game, port } = theirPort();
    const other = game.world.ports.find((p) => p.island !== port.island && p.island !== game.home);
    if (!other) throw new Error("only one port");
    give(game, "bureau", other.island);
    landOf(game, port.island).seen = true;
    landOf(game, other.island).seen = false;
    expect(warWords(game, "bureau")).toContain("1 port of theirs");
    landOf(game, other.island).seen = true;
    expect(warWords(game, "bureau")).toContain("2 ports of theirs");
  });

  it("tells what is so already from what something else rules out, and blames nobody for either", () => {
    const until = ticksIn(99);
    const says = (some: Parameters<typeof agreed>[2]) => {
      const game = neighbours();
      agreed(game, "bureau", some);
      return Object.fromEntries(lettersTo(game, "bureau").map((l) => [l.what, l.says]));
    };
    const [same, other] = [REASONS.settled(), DEALING.arranged];
    expect(says({ kind: "pact" })).toMatchObject({ pact: same, pay: other, "be-paid": other });
    expect(says({ tribute: { by: "you", coin: 9, until } })).toMatchObject({
      pay: same,
      "be-paid": other,
      truce: REASONS.peace(),
    });
    expect(says({ tribute: { by: "them", coin: 9, until } })).toMatchObject({
      pay: other,
      "be-paid": same,
    });
  });
});

describe("an envoy", () => {
  it("says who, what for, what no means and how long there is", () => {
    const game = neighbours();
    const wants = { what: "tribute", coin: 30, until: game.tick + ticksIn(1.5) } as const;
    const envoy = envoyFrom(game, "bureau", wants);
    expect(envoy.title).toContain("the Bureau");
    expect(envoy.yes).toContain("30 coin a day");
    expect(envoy.no).toContain(`${OPINION.refused} points less`);
    expect(envoy.waits).toContain("1.5 days");
    expect(envoy.bar).toBeNull();
    game.coin = 10;
    expect(envoyFrom(game, "bureau", wants).bar).toBe(ENVOY.poor(10));
  });
});

/** At anchor in a port that belongs to the Bureau. */
function theirPort() {
  const { game, port } = gameInPort();
  give(game, "bureau", port.island);
  return { game, port };
}

describe("an island a power holds", () => {
  it("says so on its card", () => {
    const { game, port } = theirPort();
    expect(ownerWords(game, port.island)).toMatchObject({ by: "bureau", shut: false });
    expect(ownerWords(game, port.island)?.says).toContain("The Bureau holds this");
    expect(ownerWords(game, port.island)?.claim).toContain("means war");
    expect(ownerWords(game, game.home)).toBeNull();
  });

  it("is shut to the player by a war, and says why", () => {
    const { game, port } = theirPort();
    expect([canLand(game), shutOut(game)]).toEqual([true, null]);
    port.berth = {
      person: { name: "Ada", role: "cook", trait: "tidy", owed: 0 },
      until: game.tick + ticksIn(5),
    };
    expect(seekerHere(game)).not.toBeNull();
    atWar(game, "bureau");
    expect(canLand(game)).toBe(false);
    expect(shutOut(game)).toContain("at war with the Bureau");
    expect(ownerWords(game, port.island)).toMatchObject({ shut: true });
    // There is nothing left to warn about.
    expect(ownerWords(game, port.island)?.claim).not.toContain("means war");
    expect(ownerWords(game, port.island)?.says).toContain("at war");
    expect(seekerHere(game)).toBeNull();
  });

  it("means war to claim, and is asked about twice", () => {
    const { game } = theirPort();
    const offer = offersHere(game).find((o) => o.how === "force");
    expect(offer?.by).toBe("bureau");
    expect(offer?.costs).toContain("means war");
    expect(offer?.war).toContain("War with the Bureau");
    expect(offer?.war).toContain(`${OPINION.assaulted} points less`);
    atWar(game, "bureau");
    const again = offersHere(game).find((o) => o.how === "force");
    expect(again?.costs).toContain("at war already");
    expect(again?.war).toBeNull();
  });

  it("costs a treaty too, if there is one", () => {
    const { game } = theirPort();
    agreed(game, "bureau", { kind: "truce", until: game.tick + ticksIn(2) });
    const offer = offersHere(game).find((o) => o.how === "force");
    expect(offer?.costs).toContain(
      `breaks your truce, and all four of them will think ${OPINION.breach} points less of you`,
    );
    expect(offer?.war).toContain("breaks your truce");
  });

  it("costs a promise to pay them, if there is one", () => {
    const { game } = theirPort();
    agreed(game, "bureau", { tribute: { by: "you", coin: 9, until: game.tick + ticksIn(2) } });
    const offer = offersHere(game).find((o) => o.how === "force");
    expect(offer?.costs).toContain("breaks your promise to pay them");
    expect(offer?.war).toContain("breaks your promise to pay them");
  });

  it("promises a harbour only where there is one", () => {
    const { game } = theirPort();
    const gives = () => offersHere(game).find((o) => o.how === "force")?.gives;
    expect(gives()).toContain("harbour");
    const bare = game.world.islands.find(
      (i) =>
        game.world.regions[i.region]?.ring !== "hub" &&
        i.id !== game.home &&
        !game.world.ports.some((p) => p.island === i.id),
    );
    if (!bare) throw new Error("no bare island");
    give(game, "bureau", bare.id);
    anchorBy(game, bare);
    expect(gives()).toBeDefined();
    expect(gives()).not.toContain("harbour");
  });

  it("minds what is done to a free port in a region it controls", () => {
    const { game, port } = gameInPort();
    game.domains = [];
    const force = () => offersHere(game).find((o) => o.how === "force");
    expect(force()?.costs).not.toContain("control");
    const region = regionOf(game, port.island);
    const { islands } = game.world;
    for (const i of islands.filter((i) => i.region === region && i.id !== port.island).slice(0, 3))
      give(game, "salvage", i.id);
    expect(force()?.costs).toContain(`${OPINION.meddled} points less`);
    expect(force()?.war).toBeNull();
  });
});

describe("an attack by a power", () => {
  it("says whose it is, when, how strong and what the odds are", () => {
    const game = neighbours();
    const [holding] = game.holdings;
    if (!holding) throw new Error("no island");
    Object.assign(holding, { garrison: 1 });
    holding.raid = { lands: game.tick + ticksIn(2), strength: 40, by: "unmoored" };
    const worst = worstOn(game, holding);
    expect(worst?.label).toMatch(/^The Unmoored in 2 days, \d+% it holds$/);
    expect(worst?.says).toContain("40 strong");
    expect(worst?.says).toContain("land in 2 days, to stay");
  });
});

it("everybody has a line for everything", () => {
  const game = neighbours();
  hold(game, landOf(game, game.home).id);
  for (const id of POWER_IDS)
    for (const what of ["tribute", "truce", "pact"] as const)
      expect(envoyFrom(game, id, { what, coin: 3, until: game.tick + 1 }).asks).not.toBe("");
});

describe("a boat under a flag", () => {
  const met = (some: Parameters<typeof addBoat>[3] = { flag: "bureau" }) => {
    const game = neighbours();
    const boat = addBoat(game, "trader", {}, some);
    return { game: meet(game, boat), boat };
  };

  it("is nobody's without one", () => {
    const { game, boat } = met({});
    expect(flagOf(game, boat)).toBeNull();
  });

  it("says whose it is, and exactly what attacking or robbing it comes to", () => {
    const { game, boat } = met();
    const flag = flagOf(game, boat);
    expect(flag).toMatchObject({ id: "bureau", whose: FLAG.sails("the Bureau") });
    const lost = (type: "attack" | "demand") => {
      const copy = structuredClone(game);
      // Outgunned and out of luck, they always pay up.
      const them = copy.boats[0];
      if (!them) throw new Error("nobody there");
      Object.assign(them.ship, { hands: 1, hull: 1, gear: [] });
      obey(copy, { type });
      return 0 - powerOf(copy, "bureau").view;
    };
    expect(flag?.attack).toBe(FLAG.cost("the Bureau", lost("attack")));
    expect(flag?.rob).toBe(FLAG.costIf("the Bureau", lost("demand")));
    expect([lost("attack"), lost("demand")]).toEqual([OPINION.attacked, OPINION.robbed]);
  });

  it("costs nothing more in a war, and says there is one", () => {
    const { game, boat } = met();
    atWar(game, "bureau");
    const free = FLAG.free("the Bureau");
    expect(flagOf(game, boat)).toEqual({
      id: "bureau",
      whose: FLAG.war("the Bureau"),
      attack: free,
      rob: free,
    });
  });

  it("costs nothing either if it is coming for an island of the player's, and says that", () => {
    const { game, boat } = met();
    const to = game.holdings[0]?.island as number;
    boat.fleet = afloat(game, { by: "bureau", why: "attack", to }).id;
    expect(flagOf(game, boat)).toMatchObject({
      whose: FLAG.coming("the Bureau"),
      attack: FLAG.free("the Bureau"),
    });
    atWar(game, "bureau");
    expect(flagOf(game, boat)?.whose).toBe(FLAG.coming("the Bureau"));
  });

  it("breaks no agreement by being attacked, and doesn't say so", () => {
    const { game, boat } = met();
    agreed(game, "bureau", { tribute: { by: "you", coin: 9, until: game.tick + ticksIn(9) } });
    expect(flagOf(game, boat)?.attack).toBe(FLAG.cost("the Bureau", OPINION.attacked));
    obey(game, { type: "attack" });
    expect(powerOf(game, "salvage").view).toBe(0);
    expect(powerOf(game, "bureau").terms.tribute).not.toBeNull();
  });
});

it("a power that has just been attacked says so when asked for a truce", () => {
  const game = neighbours();
  atWar(game, "bureau");
  powerOf(game, "bureau").hears = game.tick + ticksIn(TREATY.sore);
  const truce = lettersTo(game, "bureau").find((l) => l.what === "truce");
  expect(JSON.stringify(truce)).toContain(REASONS.sore());
});
