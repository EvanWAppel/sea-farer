import { describe, expect, it } from "vitest";
import { HAGGLE } from "../../src/content/boats";
import { GOOD_IDS } from "../../src/content/goods";
import { NEWS, NEWS_IDS, type NewsClass, type NewsId, TIDINGS } from "../../src/content/powers";
import type { Game } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { type Port, priceOf } from "../../src/sim/market";
import { talk } from "../../src/sim/meeting";
import { passNews } from "../../src/sim/news";
import { powerOf } from "../../src/sim/powers";
import { parseSave, writeSave } from "../../src/sim/save";
import { type GameEvent, ticksIn } from "../../src/sim/state";
import type { Island } from "../../src/sim/world";
import { addBoat, meet } from "../helpers/fight";
import { ofType, run } from "../helpers/game";
import { hold } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { emptyRealm, give, islandsWith, war } from "../helpers/powers";

/** Only the news, a round at a time, for this many days. */
function pass(game: Game, days: number, each?: () => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < days / TIDINGS.every; i++) {
    game.tick += ticksIn(TIDINGS.every);
    events.push(...passNews(game, TIDINGS.every));
    each?.();
  }
  return events;
}

/** How often a day each port gets news of this sort, when it has none, by how far it is from a place. */
function rate(game: Game, from: Island, wanted: (what: NewsId) => boolean) {
  const [near, far] = [
    { days: 0, news: 0 },
    { days: 0, news: 0 },
  ];
  for (let i = 0; i < 1200; i++) {
    for (const port of game.world.ports) delete port.news;
    pass(game, TIDINGS.every);
    for (const port of game.world.ports) {
      const off = dist(game.world.islands[port.island] as Island, from);
      const tally = off <= TIDINGS.near ? near : far;
      tally.days += TIDINGS.every;
      if (port.news && wanted(port.news.what)) tally.news++;
    }
  }
  return { near: near.news / near.days, far: far.news / far.days };
}

describe("news", () => {
  it("comes to ports now and then, one thing at a time, and is over after some days", () => {
    const game = emptyRealm();
    const seen = new Set<NewsId>();
    const known = new Map<number, Port["news"]>();
    pass(game, 400, () => {
      for (const { island, news } of game.world.ports) {
        const had = known.get(island);
        const isNew = news !== had;
        known.set(island, news);
        if (!news) continue;
        // It is over once its time is up, and nothing takes its place before that.
        expect(news.until).toBeGreaterThan(game.tick);
        if (!isNew) continue;
        if (had) expect(had.until).toBeLessThanOrEqual(game.tick);
        const { goods, times, days }: NewsClass = NEWS[news.what];
        expect(goods).toContain(news.good);
        expect(news.times).toBeGreaterThanOrEqual(times[0]);
        expect(news.times).toBeLessThanOrEqual(times[1]);
        expect(news.until - game.tick).toBeGreaterThanOrEqual(ticksIn(days[0]));
        expect(news.until - game.tick).toBeLessThanOrEqual(ticksIn(days[1]));
        seen.add(news.what);
      }
    });
    // There is no war, so there is none of that.
    expect([...seen].sort()).toEqual(NEWS_IDS.filter((id) => id !== "war").sort());
    expect(parseSave(writeSave(game)).world.ports).toEqual(game.world.ports);
  });

  it("comes no more often for looking more often", () => {
    const game = emptyRealm();
    game.tick += 15;
    const before = { ...game.rng };
    const slow = ticksIn(TIDINGS.every) / 15;
    for (let i = 0; i < slow - 2; i++) {
      game.tick += 15;
      expect(passNews(game, 15 / ticksIn(1))).toEqual([]);
    }
    expect(game.rng).toEqual(before);
    game.tick += 15;
    passNews(game, 15 / ticksIn(1));
    expect(game.rng).not.toEqual(before);
  });

  it("comes with the days", () => {
    const game = emptyRealm();
    Object.assign(game.ship, { anchored: true });
    for (const i of game.world.islands) i.seen = true;
    let told = 0;
    for (let round = 1; round < 80 && told === 0; round++) {
      game.tick = Math.round(ticksIn(40 + round * TIDINGS.every)) - 1;
      told += ofType(run(game, 2), "port-news").length;
    }
    expect(told).toBeGreaterThan(0);
  });

  it("is told of ports the player has seen, and no others", () => {
    const game = emptyRealm();
    for (const i of game.world.islands) i.seen = i.id % 2 === 0;
    let unheard = 0;
    const listen = () => {
      if (game.world.ports.some((p) => p.news && p.island % 2 === 1)) unheard++;
    };
    const told = ofType(pass(game, 100, listen), "port-news");
    expect(told.length).toBeGreaterThan(5);
    for (const { island } of told) expect(island % 2).toBe(0);
    expect(unheard).toBeGreaterThan(0);
    for (const { type, ...news } of told.slice(-1)) {
      expect(type).toBe("port-news");
      expect(Object.keys(news).sort()).toEqual(["good", "island", "times", "what"]);
    }
  });

  it("is mostly of the war near anybody who is in one, and the player counts", () => {
    const isWar = (what: NewsId) => what === "war";
    const game = emptyRealm();
    const [front] = islandsWith(game, "middling", true) as [Island];
    give(game, "bureau", front.id);
    expect(rate(game, front, isWar)).toEqual({ near: 0, far: 0 });
    war(game, "bureau", "salvage");
    const between = rate(game, front, isWar);
    expect(Math.abs(between.near - TIDINGS.war)).toBeLessThan(0.03);
    expect(between.far).toBe(0);
    expect(Math.abs(rate(game, front, (w) => !isWar(w)).far - TIDINGS.usual)).toBeLessThan(0.01);

    const mine = emptyRealm();
    hold(mine, front.id);
    powerOf(mine, "bureau").terms.kind = "war";
    expect(rate(mine, front, isWar).near).toBeGreaterThan(TIDINGS.war / 2);
  });

  it("moves the price of the one good, and never lets it be bought and sold in place at a profit", () => {
    const { port } = gameInPort();
    for (const good of GOOD_IDS) {
      const usual = priceOf(port, good);
      const others = GOOD_IDS.filter((g) => g !== good).map((g) => priceOf(port, g));
      for (const what of NEWS_IDS) {
        const { goods, times }: NewsClass = NEWS[what];
        if (!goods.includes(good)) continue;
        for (const by of times) {
          port.news = { what, good, times: by, until: 0 };
          for (const stock of [0, 1, 5, 20, 80]) {
            const had = port.stock[good];
            port.stock[good] = stock;
            const { buy, sell } = priceOf(port, good);
            expect(sell).toBeLessThan(buy);
            port.stock[good] = had;
          }
          const { buy } = priceOf(port, good);
          expect(Math.abs(buy - usual.buy * by)).toBeLessThanOrEqual(1.5);
          expect(GOOD_IDS.filter((g) => g !== good).map((g) => priceOf(port, g))).toEqual(others);
        }
      }
      delete port.news;
    }
  });
});

describe("news at sea", () => {
  /** What somebody of this kind says, over many tellings. */
  function told(kind: "trader" | "pirate", off: number) {
    const { game, port } = gameInPort();
    const island = game.world.islands[port.island] as Island;
    for (const p of game.world.ports) delete p.news;
    port.news = { what: "blight", good: "provisions", times: 1.8, until: ticksIn(3) };
    Object.assign(game.ship, { x: island.x + off, y: island.y });
    const boat = addBoat(game, kind);
    return Array.from({ length: 60 }, () => {
      island.seen = false;
      for (const i of game.world.islands) if (i.id !== island.id) i.seen = false;
      const [event] = talk(meet(game, boat));
      return { event, seen: island.seen, id: island.id };
    });
  }

  it("is what a trader has to tell about half the time, and puts the port on the chart", () => {
    const all = told("trader", 600);
    const news = all.filter(({ event }) => event?.type === "gossip" && event.news);
    expect(news.length / all.length).toBeGreaterThan(HAGGLE.newsy - 0.25);
    expect(news.length / all.length).toBeLessThan(HAGGLE.newsy + 0.25);
    for (const { event, seen, id } of news) {
      expect(seen).toBe(true);
      expect(event).toEqual({
        type: "gossip",
        news: { island: id, what: "blight", good: "provisions", times: 1.8 },
      });
    }
  });

  it("is never of ports too far off, nor heard from anybody but traders", () => {
    const some = [...told("pirate", 600), ...told("trader", HAGGLE.hearsay + 100)];
    expect(some.some(({ event }) => event?.type === "gossip" && event.news)).toBe(false);
  });
});
