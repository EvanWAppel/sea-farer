import { afterEach, expect, it, vi } from "vitest";
import { united } from "../../src/content/seas";
import { print, rules } from "../../src/content/seas/the-united-words";
import { viewFor } from "../../src/render/camera";
import { setLook } from "../../src/render/ink";
import { chartDepth, poster, posterScale, sounding, soundings } from "../../src/render/the-united";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { blankSea } from "../../src/sim/sea-memory";
import { banks } from "../../src/sim/seas/the-united";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { required } from "../helpers/the-united";

it("peels only local islands, and pencils the real depth over official figures", () => {
  const g = embark("poster");
  const sea = required(g.world.regions.find((s) => s.name === united.sea));
  const i = required(g.world.islands.find((i) => i.name === "Overtime"));
  expect(posterScale(g, i)).toBeGreaterThan(1);
  expect(posterScale(g, required(g.world.islands.find((i) => i.id === g.home)))).toBe(1);
  takeIsland(g, i.id, "force");
  expect(posterScale(g, i)).toBe(1);
  const bank = required(banks(sea).find((b) => b.feet === 11));
  expect(sounding(g, bank)).toContain("40");
  required(g.seas[united.sea]).facts[bank.seen] = true;
  expect(sounding(g, bank)).toContain("11");
});

afterEach(() => {
  vi.unstubAllGlobals();
  setLook({ still: false, text: 1 });
});
it("draws an isolated poster, static folded edge, rungs and double-sized pencil marks", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ still: true, text: 2 });
  const g = embark("ink");
  const sea = required(g.world.regions.find((r) => r.name === united.sea));
  const paint = (point: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    const camera = viewFor(point, 0.5, 0, 1600, 1200);
    poster(ctx, g, camera);
    soundings(ctx, g, camera);
    return log.join(" ");
  };
  expect(paint(g.ship)).not.toContain(print.plate);
  expect(paint(sea)).toContain(print.plate);
  expect(paint(sea)).toContain("64px");
  const i = required(g.world.islands.find((l) => l.name === "Overtime"));
  takeIsland(g, i.id, "agreement");
  expect(paint(i)).toContain("M-42 10L16 -32");
  expect(paint(i)).toContain("M-6 0V44");
});

it("replaces decorative survey notes with measured depths on other charts too", () => {
  const g = embark("soundings");
  expect(chartDepth(g, g.ship)).toBeUndefined();
  g.seas[united.sea] = { ...blankSea(), facts: { end: "plain" } };
  expect(chartDepth(g, g.ship)).toMatch(/ ft$/);
});

it("reads the actual bank ahead from the submarine, even under the official figure", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("lead");
  const sea = required(g.world.regions.find((s) => s.name === united.sea));
  const bank = required(banks(sea).find((b) => b.feet === 6));
  const sub = { x: bank.x - rules.reach, y: bank.y };
  g.region = sea.id;
  g.seas[united.sea] = {
    ...blankSea(),
    facts: { ...sub, angle: 0, dive: g.tick, helm: 0, power: 0, [bank.seen]: true },
  };
  const { ctx, log } = fakeCanvas();
  soundings(ctx, g, viewFor(sub, 1, 0, 720, 500));
  const readings = log.filter(
    (s) => s.includes("fillText") && s.includes(String(bank.x)) && s.includes(String(bank.y)),
  );
  expect(readings.length).toBeGreaterThan(0);
  expect(readings.every((s) => s.includes("6 ft"))).toBe(true);
});
