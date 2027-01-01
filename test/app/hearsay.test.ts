import { afterEach, describe, expect, it, vi } from "vitest";
import { crewName, officialName } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { DEEDS, ENVOY, HEARD, NOTIFIED, RUMOURS, VOICES } from "../../src/content/power-words";
import { NEWS, OPINION } from "../../src/content/powers";
import { PLACE } from "../../src/content/text";
import type { Game, GameEvent } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { agreed, foes, neighbours } from "../helpers/dealings";
import { gameInPort } from "../helpers/ports";
import { give } from "../helpers/powers";
import { hold } from "../helpers/upkeep";

// Orders are carried out as they are. What happens by itself is up to each test.
const sim = vi.hoisted(() => ({ happens: null as ((game: Game) => GameEvent[]) | null }));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    step: (game: Game) => {
      game.tick++;
      const events = sim.happens?.(game) ?? [];
      sim.happens = null;
      return events;
    },
  };
});
afterEach(() => {
  sim.happens = null;
});

function start() {
  const game = neighbours();
  for (const island of game.world.islands) island.seen = false;
  const s = new Session(game);
  s.notices = [];
  return { game, s };
}
const happens = (s: Session, ...events: GameEvent[]) => meanwhile(s, () => events);
function meanwhile(s: Session, what: (game: Game) => GameEvent[]) {
  sim.happens = what;
  s.frame(40);
}
const said = (s: Session) => s.notices.map((n) => n.text);
const deed = (s: Session, what: string, power = "bureau") =>
  s.deeds.find((d) => d.what === what && d.power === power)?.by;

/** An island well out of earshot of the ship and everything of the player's. */
function farAway(game: Game): number {
  const posts = [
    game.ship,
    ...[game.home, ...game.holdings.map((h) => h.island)].map((id) => landOf(game, id)),
  ];
  const island = game.world.islands.find((i) => posts.every((p) => dist(p, i) > HEARD.news + 100));
  if (!island) throw new Error("nowhere is far enough");
  return island.id;
}
const nearBy = (game: Game) => game.domains[0]?.island as number;
const taken = (island: number): GameEvent => ({
  type: "taken",
  by: "salvage",
  from: "bureau",
  island,
});

describe("news of what the powers do", () => {
  it("is said at sea if it is close by, and only written down if it is far off", () => {
    const { game, s } = start();
    const far = farAway(game);
    happens(s, taken(far));
    expect(said(s)).toEqual([]);
    expect(s.heard[0]?.text).toContain(crewName(game, far));
    happens(s, taken(nearBy(game)));
    expect(said(s)).toEqual([
      RUMOURS.taken("the Company", crewName(game, nearBy(game)), "the Bureau"),
    ]);
    expect(s.heard[0]).toMatchObject({ of: ["salvage", "bureau"], tick: game.tick });
  });

  it("gets here from anywhere the player has been", () => {
    const { game, s } = start();
    const far = farAway(game);
    landOf(game, far).seen = true;
    happens(s, taken(far));
    expect(said(s)).toHaveLength(1);
  });

  it("gets here from any region the player has something in", () => {
    const { game, s } = start();
    const { islands } = game.world;
    // The hub has only the one.
    const elsewhere = islands.filter((i) => i.region !== landOf(game, game.home).region);
    const mine = elsewhere.find((i) => elsewhere.some((j) => j !== i && j.region === i.region));
    const far = elsewhere.find((i) => i !== mine && i.region === mine?.region);
    if (!mine || !far) throw new Error("no region with two islands");
    hold(game, mine.id);
    // Not because it is near.
    Object.assign(mine, { x: game.ship.x, y: game.ship.y });
    Object.assign(far, { x: game.ship.x + HEARD.news * 3, y: game.ship.y + HEARD.news * 3 });
    happens(s, taken(far.id));
    expect(said(s)).toHaveLength(1);
    // Without anything of the player's there, it is only written down.
    game.holdings = game.holdings.filter((h) => h.island !== mine.id);
    s.notices = [];
    happens(s, taken(far.id));
    expect(said(s)).toEqual([]);
  });

  it("of a war gets here if either has anything the player knows of", () => {
    const { game, s } = start();
    const war: GameEvent = { type: "powers-war", between: ["bureau", "salvage"] };
    game.domains = [];
    happens(s, war);
    expect(said(s)).toEqual([]);
    happens(s, { type: "fell", power: "attendants" });
    expect(said(s)).toEqual([RUMOURS.fell("the Attendants")]);
  });

  it("of a port close by names it, what is going on, and the good it moves", () => {
    const { game, s } = start();
    const news = { what: "wreck", good: "metal", times: 0.5 } as const;
    // Having been there once is not the same as hearing from there.
    const far = farAway(game);
    landOf(game, far).seen = true;
    happens(s, { type: "port-news", island: far, ...news });
    expect([said(s), s.heard]).toEqual([[], []]);
    happens(s, { type: "port-news", island: nearBy(game), ...news });
    const [text] = said(s);
    // It sends the player there, so the crew's name comes with the one to find on the chart.
    const [nick, name] = [crewName(game, nearBy(game)), officialName(game, nearBy(game))];
    for (const part of [nick, name, NEWS.wreck.about, "metal", "cheap"])
      expect(text).toContain(part);
    expect(text).toContain(`Word from ${PLACE.charted(nick, name)}:`);
    expect(s.heard[0]).toMatchObject({ of: [], text });
    expect(s.notices[0]?.urgent).toBeUndefined();
  });

  it("is one notice, however much there is, with the rest on the page", () => {
    const { game, s } = start();
    const islands = game.domains.slice(0, 4).map((d) => d.island);
    for (const island of islands.slice(0, 2)) happens(s, taken(island));
    happens(s, ...islands.slice(2).map(taken));
    expect(s.notices).toHaveLength(1);
    const [text] = said(s);
    expect(text).toContain(crewName(game, islands[3] as number));
    expect(text).not.toContain(crewName(game, islands[0] as number));
    // Who has taken what is talk, and nobody talking uses the chart's name.
    expect(text).not.toContain(officialName(game, islands[3] as number));
    expect(text).toContain(RUMOURS.more(2));
    expect(s.heard).toHaveLength(4);
    expect(s.heard[0]?.text).toContain(crewName(game, islands[3] as number));
  });

  it("keeps out of the way of the player's own trouble, and comes after", () => {
    const { game, s } = start();
    s.notify("Trouble", 5000, { urgent: true });
    happens(s, taken(nearBy(game)));
    expect(said(s)).toEqual(["Trouble"]);
    s.notices = [];
    s.frame(40);
    expect(said(s)).toHaveLength(1);
    s.notify("More trouble", 5000, { urgent: true });
    expect(said(s)).toEqual(["More trouble"]);
  });

  it("of a port isn't said again with something newer, once there has been time to read it", () => {
    for (const [wait, times] of [
      [1000, 1],
      [10_000, 0],
    ] as const) {
      const { game, s } = start();
      const news = { what: "wreck", good: "metal", times: 0.5 } as const;
      happens(s, { type: "port-news", island: nearBy(game), ...news });
      for (const n of s.notices) n.left -= wait;
      happens(s, taken(nearBy(game)));
      expect(s.notices).toHaveLength(1);
      expect(said(s)[0]?.split(NEWS.wreck.about)).toHaveLength(times + 1);
      expect(said(s)[0]).toContain("The Company has taken");
      expect(s.heard).toHaveLength(2);
    }
  });

  it("waits for the rim to be done with the ship", () => {
    const { game, s } = start();
    s.adrift = "The rim";
    happens(s, taken(nearBy(game)));
    expect(said(s)).toEqual([]);
    s.adrift = null;
    s.frame(40);
    expect(said(s)).toHaveLength(1);
  });

  it("is the first to go when there is too much to say", () => {
    const { game, s } = start();
    s.notify("Something older", 5000);
    happens(s, taken(nearBy(game)));
    for (const text of ["This", "That"]) s.notify(text, 5000);
    expect(said(s)).toEqual(["Something older", "This", "That"]);
    expect(s.heard).toHaveLength(1);
  });

  it("goes back only so far", () => {
    const { game, s } = start();
    happens(s, ...Array.from({ length: HEARD.page + 5 }, () => taken(nearBy(game))));
    expect(s.heard).toHaveLength(HEARD.page);
  });
});

describe("what changes between them and the player", () => {
  const terms = (kind: "peace" | "war", by: "you" | "them" = "them"): GameEvent => ({
    type: "terms",
    power: "bureau",
    kind,
    by,
  });

  it("stops the hurry when they declare war, and says so in their words", () => {
    const { s } = start();
    s.speed = 4;
    happens(s, terms("war"));
    expect(s.speed).toBe(1);
    expect(s.notices[0]).toMatchObject({ urgent: true });
    expect(said(s)[0]).toContain(NOTIFIED.war("the Bureau"));
    expect(said(s)[0]).toContain(VOICES.bureau.declares);
  });

  it("tells a truce that has run out from a pact that has", () => {
    for (const [kind, words] of [
      ["truce", NOTIFIED.truceOver],
      ["pact", NOTIFIED.pactOver],
    ] as const) {
      const { game, s } = start();
      agreed(game, "bureau", { kind, until: null });
      meanwhile(s, () => {
        agreed(game, "bureau", { kind: "peace" });
        return [terms("peace")];
      });
      expect(said(s)).toEqual([words("the Bureau")]);
    }
  });

  it("is one notice when several truces run out together, and still a deed for each", () => {
    const { game, s } = start();
    for (const id of ["bureau", "unmoored"] as const)
      agreed(game, id, { kind: "truce", until: null });
    meanwhile(s, () => {
      for (const id of ["bureau", "unmoored"] as const) agreed(game, id, { kind: "peace" });
      return [terms("peace"), { ...terms("peace"), power: "unmoored" }];
    });
    expect(said(s)).toEqual([NOTIFIED.trucesOver("the Bureau and the Unmoored")]);
    expect(s.heard[0]?.of).toEqual(["bureau", "unmoored"]);
  });

  it("knows who had been paying", () => {
    for (const by of ["you", "them"] as const) {
      const { game, s } = start();
      agreed(game, "bureau", { tribute: { by, coin: 5, until: game.tick } });
      meanwhile(s, () => {
        agreed(game, "bureau", {});
        return [{ type: "tribute-over", power: "bureau", paid: true }];
      });
      expect(said(s)).toEqual([NOTIFIED.tributeDone[by]("the Bureau", true)]);
    }
  });

  it("doesn't warn of attacks once the paying is over, if there is still a truce or a pact", () => {
    for (const kind of ["peace", "truce", "pact"] as const) {
      const { game, s } = start();
      agreed(game, "bureau", { kind, tribute: { by: "you", coin: 5, until: game.tick } });
      meanwhile(s, () => {
        agreed(game, "bureau", { kind });
        return [{ type: "tribute-over", power: "bureau", paid: true }];
      });
      expect(said(s)).toHaveLength(1);
      expect(said(s)[0]?.includes("attack you again")).toBe(kind === "peace");
    }
  });

  it("is told after the fight it began with, and not lost behind it", () => {
    const { game, port } = gameInPort("Trivet Major");
    game.ship.gear = ["muskets"];
    give(game, "bureau", port.island, 0.2);
    const s = new Session(game);
    s.order({ type: "assault" });
    expect(s.scene).not.toBeNull();
    expect(said(s)).not.toContain(NOTIFIED.warYours("the Bureau"));
    s.leaveFight();
    expect(said(s)).toContain(NOTIFIED.warYours("the Bureau"));
  });

  it("doesn't blame the player's purse for tribute that a war stopped", () => {
    const { game, s } = start();
    agreed(game, "bureau", { tribute: { by: "you", coin: 5, until: game.tick + ticksIn(4) } });
    meanwhile(s, () => {
      agreed(game, "bureau", { kind: "war" });
      return [{ type: "tribute-over", power: "bureau", paid: false }, terms("war", "you")];
    });
    expect(said(s)).toEqual([NOTIFIED.warYours("the Bureau")]);
  });

  it("nor for tribute to somebody who isn't there any more", () => {
    const { game, s } = start();
    agreed(game, "bureau", { tribute: { by: "you", coin: 5, until: game.tick + ticksIn(4) } });
    game.domains = game.domains.filter((d) => d.by !== "bureau");
    meanwhile(s, () => {
      agreed(game, "bureau", {});
      return [{ type: "tribute-over", power: "bureau", paid: false }];
    });
    expect(said(s)).toEqual([]);
  });
});

describe("an envoy", () => {
  const visit = () => {
    const { game, s } = start();
    s.speed = 4;
    const wants = { what: "tribute", coin: 20, until: game.tick + ticksIn(1) } as const;
    meanwhile(s, () => {
      powerOf(game, "bureau").wants = { ...wants };
      return [{ type: "envoy", power: "bureau", wants: { ...wants } }];
    });
    return { game, s };
  };

  it("can't be missed, and doesn't stop the ship", () => {
    const { game, s } = visit();
    expect(s.envoy).toMatchObject({ id: "bureau" });
    expect(s.speed).toBe(1);
    const { tick } = game;
    s.frame(40);
    expect(game.tick).toBeGreaterThan(tick);
  });

  it("can be put aside, and the next one still comes", () => {
    const { game, s } = visit();
    s.setAside();
    expect(s.envoy).toBeNull();
    expect(powerOf(game, "bureau").wants).not.toBeNull();
    powerOf(game, "bureau").wants = null;
    powerOf(game, "salvage").wants = { what: "pact", coin: 0, until: game.tick + ticksIn(9) };
    expect(s.envoy).toMatchObject({ id: "salvage" });
  });

  it("takes yes for an answer", () => {
    const { game, s } = visit();
    s.order({ type: "answer", to: "bureau", yes: true });
    expect(said(s)).toEqual([`The Bureau: “${VOICES.bureau.agrees}”`]);
    expect(powerOf(game, "bureau").terms.tribute).toMatchObject({ by: "you", coin: 20 });
    expect(s.envoy).toBeNull();
  });

  it("takes no, and remembers it", () => {
    const { s } = visit();
    s.order({ type: "answer", to: "bureau", yes: false });
    expect(said(s)[0]).toContain("turned down the Bureau");
    expect(deed(s, "refused")).toBeCloseTo(-OPINION.refused);
  });

  it("goes home if nobody answers, which is remembered too", () => {
    const { game, s } = visit();
    game.tick = (powerOf(game, "bureau").wants?.until ?? 0) - 1;
    meanwhile(s, () => {
      powerOf(game, "bureau").wants = null;
      powerOf(game, "bureau").view -= OPINION.ignored;
      return [];
    });
    expect(said(s)).toEqual([NOTIFIED.envoyGone("the Bureau", true)]);
    expect(deed(s, "ignored")).toBeCloseTo(-OPINION.ignored);
    expect(s.heard[0]?.text).toBe(NOTIFIED.envoyGone("the Bureau", true));
  });

  it("minds being ignored only if it came for money", () => {
    for (const what of ["tribute", "truce", "pact"] as const) {
      const { game, s } = start();
      powerOf(game, "bureau").wants = { what, coin: 0, until: game.tick + 1 };
      meanwhile(s, () => {
        powerOf(game, "bureau").wants = null;
        return [];
      });
      expect(said(s)[0]?.includes("hold that against you")).toBe(what === "tribute");
    }
  });

  it("is not answered by a key while it is out of sight, but is said to be waiting", () => {
    for (const hide of [(s: Session) => s.setAside(), (s: Session) => s.pointOut([1])]) {
      const { game, s } = visit();
      hide(s);
      s.answer(true);
      expect(powerOf(game, "bureau").wants).not.toBeNull();
      expect(s.shown.map((n) => n.text)).toEqual([ENVOY.hidden("the Bureau")]);
    }
    const { s } = visit();
    s.answer(true);
    expect(s.envoy).toBeNull();
    s.answer(true);
    expect(said(s)).toEqual([ENVOY.nobody]);
  });
});

describe("what the player has done", () => {
  it("is remembered as what it was, by them and by their enemies", () => {
    const { game, s } = start();
    foes(game, "bureau", "salvage");
    s.order({ type: "gift", to: "bureau", coin: 100 });
    expect(said(s)).toEqual([`The Bureau: “${VOICES.bureau.thanks}”`]);
    expect(deed(s, "gift")).toBeGreaterThan(0);
    expect(deed(s, "friends", "salvage")).toBeLessThan(0);
    const once = deed(s, "gift") as number;
    s.order({ type: "gift", to: "bureau", coin: 100 });
    expect(deed(s, "gift")).toBeGreaterThan(once);
    expect(s.deeds.filter((d) => d.what === "gift")).toHaveLength(1);
  });

  it("is a broken treaty to everybody, and a war to whoever it was with", () => {
    const { game, s } = start();
    agreed(game, "bureau", { kind: "pact" });
    s.order({ type: "declare", on: "bureau" });
    expect(said(s)).toEqual([NOTIFIED.warYours("the Bureau")]);
    expect(deed(s, "declared")).toBeCloseTo(-OPINION.declared - OPINION.breach);
    for (const other of ["salvage", "unmoored", "attendants"])
      expect(deed(s, "breach", other)).toBeCloseTo(-OPINION.breach);
    expect(DEEDS.breach).toBeDefined();
  });

  it("is a broken promise to everybody, if it was the player who was paying", () => {
    for (const by of ["you", "them"] as const) {
      const { game, s } = start();
      agreed(game, "bureau", { tribute: { by, coin: 5, until: game.tick + ticksIn(4) } });
      s.order({ type: "declare", on: "bureau" });
      expect(deed(s, "breach", "salvage")).toEqual(
        by === "you" ? expect.closeTo(-OPINION.breach) : undefined,
      );
    }
  });

  it("wears off before the same is added to it", () => {
    const { game, s } = start();
    s.order({ type: "gift", to: "bureau", coin: 100 });
    const once = deed(s, "gift") as number;
    game.tick += ticksIn(40);
    s.order({ type: "gift", to: "bureau", coin: 100 });
    expect(deed(s, "gift")).toBeLessThan(once * 1.5);
    expect(s.deeds).toMatchObject([{ at: game.tick }]);
  });

  it("isn't changed by an opinion wearing off", () => {
    const { game, s } = start();
    meanwhile(s, () => {
      powerOf(game, "bureau").view += 0.01;
      return [];
    });
    expect(s.deeds).toEqual([]);
  });

  it("says no in their words", () => {
    const { s } = start();
    s.order({ type: "propose", to: "bureau", what: "pact" });
    expect(said(s)).toEqual([`The Bureau: “${VOICES.bureau.refuses}”`]);
  });
});
