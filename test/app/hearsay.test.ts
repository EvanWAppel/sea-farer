import { afterEach, describe, expect, it, vi } from "vitest";
import { nameOf } from "../../src/app/empire";
import { Session } from "../../src/app/session";
import { DEEDS, HEARD, NOTIFIED, RUMOURS, VOICES } from "../../src/content/power-words";
import { NEWS, OPINION } from "../../src/content/powers";
import type { Game, GameEvent } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { agreed, foes, neighbours } from "../helpers/dealings";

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
  it("gets here from close by, and not from far off", () => {
    const { game, s } = start();
    happens(s, taken(farAway(game)));
    expect([said(s), s.heard]).toEqual([[], []]);
    happens(s, taken(nearBy(game)));
    expect(said(s)).toEqual([
      RUMOURS.taken("the Company", nameOf(game, nearBy(game)), "the Bureau"),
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
    for (const part of [nameOf(game, nearBy(game)), NEWS.wreck.about, "metal", "cheap"])
      expect(text).toContain(part);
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
    expect(text).toContain(nameOf(game, islands[3] as number));
    expect(text).not.toContain(nameOf(game, islands[0] as number));
    expect(text).toContain(RUMOURS.more(2));
    expect(s.heard).toHaveLength(4);
    expect(s.heard[0]?.text).toContain(nameOf(game, islands[3] as number));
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

  it("knows who had been paying", () => {
    for (const by of ["you", "them"] as const) {
      const { game, s } = start();
      agreed(game, "bureau", { tribute: { by, coin: 5, until: game.tick } });
      meanwhile(s, () => {
        agreed(game, "bureau", {});
        return [{ type: "tribute-over", power: "bureau", paid: true }];
      });
      expect(said(s)).toEqual([NOTIFIED.tributeDone[by]("the Bureau")]);
    }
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
    expect(said(s)).toEqual([NOTIFIED.envoyGone("the Bureau")]);
    expect(deed(s, "ignored")).toBeCloseTo(-OPINION.ignored);
    expect(s.heard[0]?.text).toBe(NOTIFIED.envoyGone("the Bureau"));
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
