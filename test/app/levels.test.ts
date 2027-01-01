import { describe, expect, it } from "vitest";
import { levelCard, levelOnHud, opensAt } from "../../src/app/levels";
import { Session } from "../../src/app/session";
import { DRIVE_IDS, DRIVES, REFITS } from "../../src/content/drives";
import { RECIPE_IDS, RECIPES } from "../../src/content/goods";
import { HARBOUR_LEVELS } from "../../src/content/harbour";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { LEVEL_CARD, LEVEL_WORDS, LEVELS, QUEUE } from "../../src/content/levels";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { embark, newGame } from "../../src/sim/game";
import { anchorBy } from "../helpers/game";

it("holds a pending level card until the last turn ashore", () => {
  const game = embark("welcome", "sail", true);
  const land = game.world.islands.find((i) => i.name === "Sapog");
  if (!land) throw Error("missing Sapog");
  game.memory.introduced = true;
  game.region = land.region;
  anchorBy(game, land);
  const session = new Session(game);
  game.xp = xpFor(4) - 1;
  session.order({ type: "claim", how: "agreement" });
  expect(session.levelled).toEqual({ from: 3, to: 4 });
  session.order({ type: "conversation", scene: "ashore" });
  expect(game.memory.active?.scene).toBe("ashore");
  expect(session.levelled).toBeNull();
  session.order({ type: "conversation", scene: "next" });
  expect(game.memory.active).toBeNull();
  expect(session.levelled).toEqual({ from: 3, to: 4 });
});

describe("the player's level in words", () => {
  it("is on the HUD with how far it is to the next", () => {
    const game = newGame("Gasket Proper");
    expect(levelOnHud(game)).toEqual({
      level: "Level 1",
      share: 0,
      says: LEVEL_WORDS.toNext(0, 2),
      waiting: null,
    });
    game.xp = (xpFor(2) + xpFor(3)) / 2;
    expect(levelOnHud(game)).toEqual({
      level: "Level 2",
      share: 0.5,
      says: "50% of the way to level 3",
      waiting: "1 choice waiting",
    });
    game.perks = ["hands"];
    expect(levelOnHud(game).waiting).toBeNull();
    // Never said to be there before it is.
    game.xp = xpFor(3) - 0.01;
    expect(levelOnHud(game).says).toBe("99% of the way to level 3");
    game.xp = xpFor(TOP_LEVEL) + 500;
    expect(levelOnHud(game)).toEqual({
      level: `Level ${TOP_LEVEL}`,
      share: 1,
      says: LEVEL_WORDS.top,
      waiting: "10 choices waiting",
    });
  });

  it("knows what each level opens, from what everything says of itself", () => {
    const names = new Set<string>();
    for (let level = 2; level <= TOP_LEVEL; level++) {
      const opened = opensAt(level, level);
      for (const { names: some } of opened) for (const name of some) names.add(name);
      expect(opened.every((o) => o.names.length > 0)).toBe(true);
    }
    // Everything above the first level is opened by some level, once.
    const above = [
      ...RECIPE_IDS.filter((id) => RECIPES[id].level > 1).map((id) => RECIPES[id].name),
      ...HULL_IDS.filter((id) => HULLS[id].level > 1).map((id) => HULLS[id].name),
      ...DRIVE_IDS.filter((id) => REFITS[id].level > 1).map((id) => DRIVES[id].name),
      ...HARBOUR_LEVELS.filter((l) => l.level > 1).map((l) => l.name),
    ];
    expect([...names].sort()).toEqual([...new Set(above)].sort());
    expect(opensAt(2, 2)).toEqual([
      {
        kind: LEVEL_CARD.kinds.recipes,
        names: RECIPE_IDS.filter((id) => RECIPES[id].level === 2).map((id) => RECIPES[id].name),
      },
      { kind: LEVEL_CARD.kinds.hulls, names: ["Cutter"] },
      { kind: LEVEL_CARD.kinds.drives, names: ["Steam"] },
      { kind: LEVEL_CARD.kinds.home, names: ["Jetty"] },
    ]);
  });

  it("has each engine at the level that putting it in takes", () => {
    const engines = Array.from({ length: TOP_LEVEL }, (_, i) =>
      opensAt(i + 1, i + 1).flatMap((o) => (o.kind === LEVEL_CARD.kinds.drives ? o.names : [])),
    );
    expect(engines.flatMap((names, i) => names.map((name) => [name, i + 1]))).toEqual([
      ["Sail", 1],
      ["Horse paddles", 1],
      ["Steam", 2],
      ["Solar", 3],
      ["Diesel", 5],
      ["Nuclear", 8],
    ]);
  });

  it("makes a card of a level: its number, the queue's room, and what it opens", () => {
    const card = levelCard({ from: 1, to: 2 });
    expect(card.title).toBe("Level 2");
    expect(card.room).toBe(LEVEL_CARD.room(QUEUE.room(2), QUEUE.room(2) - QUEUE.room(1)));
    expect(card.room).toBe("Every queue has room for 8 spaces now, 2 more than before.");
    expect(card.opens).toEqual(opensAt(2, 2));
    // Two levels at once are one card, with what both open.
    const two = levelCard({ from: 1, to: 3 });
    expect(two.title).toBe("Level 3");
    expect(two.room).toBe(LEVEL_CARD.room(10, 4));
    expect(two.opens.flatMap((o) => o.names)).toEqual(
      expect.arrayContaining(["Cutter", "Jetty", "Sloop"]),
    );
    // A level that opens nothing says so.
    const bare = Array.from({ length: TOP_LEVEL - 1 }, (_, i) => i + 2).find(
      (level) => opensAt(level, level).length === 0,
    );
    if (bare) expect(levelCard({ from: bare - 1, to: bare }).opens).toEqual([]);
    expect(LEVELS.from).toHaveLength(TOP_LEVEL);
  });
});
