import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { HAGGLE } from "../../src/content/boats";
import { CAPTAINS } from "../../src/content/captains";
import { HOME_CONTACTS } from "../../src/content/contacts";
import { PEOPLE } from "../../src/content/crew";
import { PLANET_DATA } from "../../src/content/planet-data";
import { STORY_PLACES } from "../../src/content/story-places";
import { TRADES } from "../../src/content/trades";
import { DISC } from "../../src/content/tuning";
import { canReach, depthAt, isStraight, passageTo, watersOf } from "../../src/sim/depths";
import { currentAt } from "../../src/sim/fields";
import type { Frozen } from "../../src/sim/frozen";
import { embark, newGame } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { islandById, type Region } from "../../src/sim/world";

describe("the new disc", () => {
  for (const [name, game] of [
    ["generated", newGame("canon")],
    // Here the nearest island across one of the gaps is over 24,000 units away.
    ["wide gap", newGame("range-46")],
    ["frozen", embark("canon")],
  ] as const) {
    const { world, domains, powers } = game;
    const { islands, regions } = world;
    const home = islandById(world, world.home);
    const ring = (which: string) => regions.filter((r) => r.ring === which);
    const rim = ring("rim").sort((a, b) => angle(a) - angle(b));
    function angle(p: Vec) {
      return (Math.atan2(p.x, -p.y) + TAU) % TAU;
    }
    it(`${name} has the four rings, shelves and difficulty in order both ways`, () => {
      expect(["hub", "inner", "deep", "rim"].map((r) => ring(r).length)).toEqual([1, 4, 8, 12]);
      expect(rim[0]).toMatchObject({ x: 0, id: home.region, name: "The Reasonable Sea" });
      expect((rim[0] as Region).y).toBeLessThan(0);
      expect(rim.map((r) => r.difficulty)).toEqual([0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
      // Three seas widdershins, past Kopekiya. Greenwood is three turnwise (Evan, 2026-12-31).
      expect(rim[9]).toMatchObject({ name: "The Bleeding Edge", difficulty: 3 });
      expect(rim[6]?.name).toBe("The Place It Breathes Out");
      const names = [...regions, ...islands].flatMap((i) => [i.name, i.nick]);
      expect(new Set(names).size).toBe(names.length);
      for (const r of regions) {
        const count = islands.filter((i) => i.region === r.id).length;
        if (r.ring === "stopover") {
          expect([3, 4]).toContain(count);
          expect(depthAt(world, r)).toBe("shallow");
          expect(depthAt(world, { x: r.x + 4000, y: r.y })).toBe("deep");
          expect(canReach(world, home, r, "deep")).toBe(r.difficulty <= 6);
          expect(canReach(world, regions[0] as Region, r, "deep")).toBe(r.difficulty === 8);
          continue;
        }
        if (r.ring !== "rim") expect(r.difficulty).toBe({ deep: 7, inner: 8, hub: 9 }[r.ring]);
        expect(count).toBeGreaterThanOrEqual(r.ring === "hub" || r.ring === "deep" ? 1 : 8);
        expect(count).toBeLessThanOrEqual(r.ring === "hub" ? 1 : r.ring === "deep" ? 2 : 10);
        expect(depthAt(world, r)).toBe("shallow");
        expect(depthAt(world, { x: r.x + 4000, y: r.y })).toBe(
          r.ring === "deep" ? "ocean" : "deep",
        );
        expect(canReach(world, home, r, "deep")).toBe(r.ring === "rim");
        expect(canReach(world, regions[0] as Region, r, "deep")).toBe(
          ["inner", "hub"].includes(r.ring),
        );
      }
      for (const things of [world.hazards, world.relics])
        expect(things.some((t) => t.region === home.region)).toBe(false);
    });
    it.each([
      ["hearsay", HAGGLE.hearsay],
      ["crew", PEOPLE.near],
      ["captains", CAPTAINS.near],
      ["passenger", TRADES.passenger.ending.far],
      ["engine", TRADES.engine.ending.far],
    ] as const)(`${name} reaches both rim neighbours for %s`, (_, limit) => {
      for (const [i, sea] of rim.entries()) {
        const middle = islands
          .filter((a) => a.region === sea.id)
          .sort((a, b) => dist(a, sea) - dist(b, sea))[0];
        if (!middle) throw Error("empty sea");
        for (const step of [-1, 1]) {
          const next = rim[(i + step + rim.length) % rim.length];
          expect(
            islands.some((b) => b.region === next?.id && dist(middle, b) <= limit),
            sea.name,
          ).toBe(true);
        }
      }
    });
    it(`${name} gets a stranded sloop back out of the ocean on the rim side`, () => {
      const { outer } = watersOf(world);
      for (let i = 0; i < 24; i++) {
        const from = polar((i * TAU) / 24, outer.reach - 100);
        expect(depthAt(world, from)).toBe("ocean");
        const next = passageTo(world, from, home, "deep");
        expect(Math.hypot(next.x, next.y)).toBeGreaterThan(outer.reach);
        expect(depthAt(world, next)).toBe("deep");
        expect(dist(from, next)).toBeLessThan(500);
      }
    });
    it(`${name} has three inner powers and one far round the rim`, () => {
      const seated = new Set<number>();
      for (const p of powers) {
        const r = regions[islandById(world, p.seat ?? -1).region] as Region;
        seated.add(r.id);
        expect(r.ring).toBe(p.id === "unmoored" ? "rim" : "inner");
        expect(r.difficulty).toBeGreaterThanOrEqual(5);
        const held = domains.filter((d) => d.by === p.id);
        expect(held.every((d) => islandById(world, d.island).region === r.id)).toBe(true);
        expect(held.length).toBeGreaterThan(islands.filter((i) => i.region === r.id).length / 2);
      }
      expect(seated.size).toBe(4);
    });
    it(`${name} has a sloop passage round the ocean to every rim sea`, () => {
      for (const sea of rim) {
        let at: Vec = home;
        for (let n = 0; n < 150 && dist(at, sea) > 1; n++) {
          const next = passageTo(world, at, sea, "deep");
          expect(isStraight(world, at, next, "deep")).toBe(true);
          const k = Math.min(1, 1500 / dist(at, next));
          at = { x: at.x + k * (next.x - at.x), y: at.y + k * (next.y - at.y) };
        }
        expect(dist(at, sea)).toBeLessThan(1);
      }
    });
    it(`${name} checks the whole chord between two points outside the ocean`, () => {
      const { outer } = watersOf(world);
      const start = { x: outer.reach + 1, y: 0 };
      expect(isStraight(world, start, { x: start.x, y: 2000 }, "deep")).toBe(true);
      expect(isStraight(world, start, { x: -start.x, y: 0 }, "deep")).toBe(false);
    });
    it(`${name} runs gently from the spring and falls over the entire edge`, () => {
      const shelf = watersOf(world).shelves[home.region];
      if (!shelf) throw Error("no shelf");
      const speed = (at: Vec) => {
        const c = currentAt(world, at);
        return Math.hypot(c.x, c.y);
      };
      for (const [i, r] of shelf.coast.entries()) {
        const p = polar((i * TAU) / shelf.coast.length, r);
        expect(speed({ x: shelf.x + p.x, y: shelf.y + p.y })).toBeLessThanOrEqual(2);
      }
      expect(speed({ x: 0, y: -shelf.y })).toBeCloseTo(14, 0);
      expect(currentAt(world, { x: 0, y: 0 }).y).toBeGreaterThan(0);
      let last = 0;
      for (let i = 0; i <= 36; i++) {
        const p = polar((i * Math.PI) / 36 - Math.PI / 2, DISC.radius);
        const c = currentAt(world, p);
        expect((c.x * p.x + c.y * p.y) / DISC.radius).toBeGreaterThan(126);
        expect(speed(p)).toBeGreaterThan(last);
        last = speed(p);
        expect(currentAt({ slack: 0.5 }, p)).toEqual({ x: c.x / 2, y: c.y / 2 });
      }
    });
  }
  it("translates the complete original frozen sea and still resolves every contact and the bench", async () => {
    const { HOME_SEA: h } = await import("../../src/content/home-sea");
    expect(createHash("sha256").update(JSON.stringify(h)).digest("hex")).toBe(
      "28ecd91fac601c4099af7ec94d23cb9db9cc0ab52df3761a90bae9306d751712",
    );
    const f = JSON.parse(PLANET_DATA) as Frozen;
    const home = f.islands[f.home];
    if (!home) throw Error("no home");
    const id = home.region;
    const r = f.regions[id];
    if (!r) throw Error("no home sea");
    const move = (at: Vec) => ({ x: at.x + (r.x - h.region.x), y: at.y + (r.y - h.region.y) });
    const index = (n: number) => n - h.home + f.home;
    expect(r).toEqual({ ...h.region, ring: "rim", ...move(h.region) });
    expect(f.islands.filter((i) => i.region === id)).toEqual(
      h.islands.map((i) => ({ ...i, ...move(i), region: id })),
    );
    expect(f.sites.filter((s) => s.region === id)).toEqual(
      h.sites.map((s) => ({
        ...s,
        ...move(s),
        region: id,
        island: s.island === null ? null : index(s.island),
      })),
    );
    expect(f.ports.filter((p) => f.islands[p.island]?.region === id)).toEqual(
      h.ports.map((p) => ({ ...p, island: index(p.island) })),
    );
    const { world } = embark("contacts");
    const near = world.islands.filter((i) => i.region === id);
    expect(HOME_CONTACTS).toHaveLength(7);
    for (const c of HOME_CONTACTS) expect(near.some((i) => i.name === c.island)).toBe(true);
    expect(
      near.find((i) => i.id === world.landmarks.find((l) => l.id === "bench")?.island)?.name,
    ).toBe(STORY_PLACES[0].name);
  });
});
