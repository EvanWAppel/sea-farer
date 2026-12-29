import { describe, expect, it } from "vitest";
import { opensAt } from "../../src/app/levels";
import { nextOpens, recordReport } from "../../src/app/record";
import { CAPTAINS } from "../../src/content/captains";
import { COMFORT } from "../../src/content/holdings";
import { LEVEL_WORDS, QUEUE } from "../../src/content/levels";
import { PERK_PAIRS, PERKS } from "../../src/content/perks";
import { RECORD } from "../../src/content/record-words";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { type Game, newGame, obey } from "../../src/sim/game";

function at(level: number, share = 0): Game {
  const game = newGame("Gasket Proper");
  game.xp = xpFor(level) + share * (level < TOP_LEVEL ? xpFor(level + 1) - xpFor(level) : 0);
  return game;
}
const kinds = (level: number) => nextOpens(level).map((o) => o.kind);
const under = (level: number, kind: string) => nextOpens(level).find((o) => o.kind === kind)?.names;

describe("what a level opens", () => {
  it("is everything the card about it says, and then what goes by the level itself", () => {
    for (let level = 2; level <= TOP_LEVEL; level++) {
      const opens = nextOpens(level);
      expect(opens.slice(0, opensAt(level, level).length)).toEqual(opensAt(level, level));
      expect(under(level, RECORD.kinds.islands)).toEqual([
        RECORD.islands(COMFORT.islands + COMFORT.perLevel * level),
      ]);
      expect(under(level, RECORD.kinds.room)).toEqual([RECORD.room(QUEUE.room(level))]);
      const [one, other] = PERK_PAIRS.find((p) => p.level === level)?.of ?? [];
      expect(under(level, RECORD.kinds.choice)).toEqual([
        RECORD.choice(PERKS[one ?? "hands"].name, PERKS[other ?? "hands"].name),
      ]);
      expect(new Set(kinds(level)).size).toBe(opens.length);
    }
  });

  it("has room for another captain only at the levels that bring one", () => {
    for (let level = 2; level <= TOP_LEVEL; level++) {
      const [was, is] = [level - 1, level].map((l) => CAPTAINS.byLevel[l - 1] ?? CAPTAINS.most);
      expect(under(level, RECORD.kinds.captains)).toEqual(
        is === was ? undefined : [RECORD.captains(is as number)],
      );
    }
    expect(kinds(2)).not.toContain(RECORD.kinds.captains);
    expect(kinds(3)).toContain(RECORD.kinds.captains);
  });
});

describe("the player's record", () => {
  it("is the level, how far it is to the next, and what that opens", () => {
    const report = recordReport(at(4, 0.5));
    expect(report).toMatchObject({ level: "Level 4", share: 0.5, says: LEVEL_WORDS.toNext(50, 5) });
    expect(report.next).toEqual({ level: 5, opens: nextOpens(5) });
    expect(recordReport(at(TOP_LEVEL - 1)).next?.level).toBe(TOP_LEVEL);
    expect(recordReport(at(TOP_LEVEL)).next).toBeNull();
  });

  it("has every choice that waits, the earliest first, each with what it does", () => {
    expect(recordReport(at(1)).waiting).toEqual([]);
    const { waiting, chosen } = recordReport(at(TOP_LEVEL));
    expect(waiting.map((p) => p.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(waiting[0]?.of.map((p) => p.name)).toEqual([PERKS.hands.name, PERKS.rations.name]);
    expect(waiting[0]?.of[0]).toEqual({
      id: "hands",
      name: PERKS.hands.name,
      does: PERKS.hands.does,
      remark: PERKS.hands.remark,
    });
    expect(chosen).toEqual([]);
  });

  it("has what was chosen in the order of the levels, whenever that was", () => {
    const game = at(4);
    obey(game, { type: "perk", id: "clean" });
    obey(game, { type: "perk", id: "rations" });
    const { waiting, chosen } = recordReport(game);
    expect(waiting.map((p) => p.level)).toEqual([3]);
    expect(chosen.map((c) => [c.level, c.name])).toEqual([
      [2, PERKS.rations.name],
      [4, PERKS.clean.name],
    ]);
  });
});
