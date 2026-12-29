import { expect } from "vitest";
import { GOOD_IDS, type Good, type Goods } from "../../src/content/goods";
import { HARBOUR_LEVELS, HARBOUR_MARKET, type HarbourLevel } from "../../src/content/harbour";
import { PORTS } from "../../src/content/ports";
import { type Command, type Game, type GameEvent, obey } from "../../src/sim/game";
import type { Refusal } from "../../src/sim/state";
import { anchorHome, run } from "./game";

/** What a level is, counting from 1 as the game does. */
export function levelAt(level: number): HarbourLevel {
  const found = HARBOUR_LEVELS[level - 1];
  if (!found) throw new Error(`no level ${level}`);
  return found;
}

/** Let the clock run to a tick without playing through it, then let the slow things happen. */
export function skipTo(game: Game, tick: number): GameEvent[] {
  game.tick = tick;
  return run(game, 15);
}

/**
 * Bring home up to a level as a player would: anchored there, with the goods for each step in the
 * stores, and the days gone by. Returns everything that happened on the way.
 */
export function raiseHome(game: Game, level: number): GameEvent[] {
  anchorHome(game);
  // Lifted there, not sailed: whatever the crew was working is out of reach now.
  game.work = null;
  const events: GameEvent[] = [];
  while (game.harbour.level < level) {
    const { needs } = levelAt(game.harbour.level + 1);
    for (const [good, n] of Object.entries(needs) as [Good, number][]) game.stores[good] += n;
    const refused = obey(game, { type: "improve" });
    if (refused.length > 0) throw new Error(`not improved: ${JSON.stringify(refused)}`);
    events.push(...skipTo(game, game.harbour.ready ?? game.tick));
  }
  return events;
}

/**
 * Put home at a level without the work: the market there would be, and nothing under way. Its
 * sites are left as they were.
 */
export function setHome(game: Game, level: number): void {
  const market = levelAt(level).market ? usualStock() : null;
  game.harbour = { level, ready: null, market };
}

/** What an ordinary port keeps, which is what home's market does, of everything it deals in. */
export function usualStock(): Partial<Goods> {
  const dealt = GOOD_IDS.filter((good) => !HARBOUR_MARKET.without.includes(good));
  return Object.fromEntries(dealt.map((good) => [good, PORTS.keeps[good]]));
}

/** An empty hold, to see what an order puts in it. */
export function emptyHold(game: Game): void {
  for (const good of GOOD_IDS) game.ship.hold[good] = 0;
}

/** An order that must be refused, and change nothing. */
export function expectRefusal(game: Game, order: Command, why: Refusal): void {
  const before = structuredClone(game);
  expect(obey(game, order)).toEqual([{ type: "refused", why }]);
  expect(game).toEqual(before);
}
