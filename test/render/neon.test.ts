import { afterEach, expect, it, vi } from "vitest";
import { chartClick } from "../../src/app/course";
import { Session } from "../../src/app/session";
import { NEON } from "../../src/content/neon";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { VIEW } from "../../src/content/view";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { drawNeon, neonView } from "../../src/render/neon";
import { embark } from "../../src/sim/game";
import { next } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorBy } from "../helpers/game";

afterEach(() => setLook(USUAL_LOOK));

it("keeps the ship, her name and the coast's name in front even when anchored at the sign", () => {
  vi.stubGlobal("Path2D", FakePath);
  try {
    const game = embark("alongside");
    const land = islandById(game.world, game.home);
    anchorBy(game, land, -Math.PI / 2);
    game.neon.islands = [game.home];
    const { ship } = game;
    const camera = viewFor(ship, VIEW.zoom.start, 0, 1280, 800);
    const { ctx, log } = fakeCanvas();
    const result = drawChart(ctx, prepareChart(game.world), {
      game,
      camera,
      ship,
      dpr: 1,
      wake: [],
      boats: [],
    });
    expect(result.neon).toBe(true);
    const label = (name: string) => log.findIndex((op) => op.startsWith(`fillText(${name},`));
    expect(label(NEON.sign)).toBeGreaterThan(-1);
    expect(label(land.name)).toBeGreaterThan(label(NEON.sign));
    expect(label(game.called)).toBeGreaterThan(label(NEON.sign));
    expect(chartClick(game, camera, ship, [], { x: 640, y: 400 }, undefined, 1)).toEqual({
      type: "select",
      id: null,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

it("reads the steady pink sign only on a charted shore in the local view", () => {
  const game = embark("at sea");
  const land = islandById(game.world, game.home);
  game.neon.islands = [land.id];
  const camera = viewFor(land, VIEW.zoom.start, 0, 1280, 1000);
  const draw = (view = camera) => {
    const { ctx, log } = fakeCanvas();
    const read = drawNeon(ctx, game, view);
    return { read, log };
  };
  setLook({ still: true });
  const first = draw();
  expect(first.read).toBe(true);
  expect(NEON.pink).toBe("#ffacf0");
  expect(first.log).toContain(`fillStyle=${NEON.pink}`);
  expect(first.log.some((op) => op.startsWith("fillText(LOOSI IS A GREAT RIDE,"))).toBe(true);
  game.tick += 100;
  expect(draw()).toEqual(first);
  const whole = viewFor(land, VIEW.zoom.start, 1, 1280, 1000);
  expect(draw(whole)).toEqual({ read: false, log: [] });
  expect(neonView(whole)).toBeUndefined();
  land.seen = false;
  expect(draw()).toEqual({ read: false, log: [] });
});

it("can still read a whole sign at double text size on a narrow screen", () => {
  const game = embark("narrow");
  const land = islandById(game.world, game.home);
  game.neon.islands = [land.id];
  setLook({ text: 2 });
  const camera = viewFor(land, VIEW.zoom.start, 0, 320, 1200);
  expect(drawNeon(fakeCanvas().ctx, game, camera)).toBe(true);
});

it("protects even a clipped sign at every local scale on a detached chart", () => {
  const game = embark("detached");
  const island = game.world.islands[0];
  if (!island) throw new Error("no island");
  island.seen = true;
  game.neon.islands = [island.id];
  setLook({ text: 2 });
  for (const zoom of [NEON.zoom, VIEW.zoom.start, VIEW.zoom.max]) {
    const camera = viewFor(island, zoom, 0, 1600, 5000);
    camera.x += (camera.width / 2 + 1) / zoom;
    const { ctx, log } = fakeCanvas();
    expect(drawNeon(ctx, game, camera)).toBe(false);
    expect(log.join()).toContain(NEON.sign);
    const view = neonView(camera);
    expect(view?.halfWidth).toBeGreaterThan(camera.x - island.x);
    expect(view?.halfHeight).toBeGreaterThan(camera.height / 2 / zoom);
  }
});

it("holds a distant shore through the session's next tick only when the view can show it", () => {
  const game = embark("watch the hub");
  const [hub] = game.world.islands;
  if (!hub) throw new Error("no hub");
  hub.seen = true;
  game.neon.islands = [hub.id];
  game.tick = NEON.seconds * TICKS_PER_SECOND - 1;
  // The first roll is for the hub. Choose one that would take the sign away.
  while (next({ ...game.neon.rng }) >= NEON.disappear) next(game.neon.rng);
  for (const open of [0, 1]) {
    const s = new Session(structuredClone(game));
    s.watched = neonView(viewFor(hub, VIEW.zoom.max, open, 1280, 800));
    s.frame(1000 / TICKS_PER_SECOND + 1);
    expect(s.game.neon.islands.includes(hub.id)).toBe(!open);
  }
});

it("waits for room without displacing other notices or losing the crew's one chance", () => {
  const session = new Session(embark("urgent"));
  for (const word of ["one", "two", "three"]) session.notify(word, 9000, { urgent: true });
  session.readNeon();
  expect(session.game.neon.asked).toBe(false);
  expect(session.notices.map((n) => n.text)).toEqual(["one", "two", "three"]);
  const [first] = session.notices;
  if (!first) throw new Error("missing notice");
  session.dismissNotice(first);
  session.readNeon();
  expect(session.notices.some((n) => n.text === NEON.crew)).toBe(true);
});

it("waits for the words to be readable at sea, then asks only once even across a save", () => {
  const session = new Session(embark("read"));
  const asked = () => session.notices.filter((n) => n.text === "Who the fuck is Loosi?");
  session.held = true;
  session.readNeon();
  expect(asked()).toHaveLength(0);
  session.held = false;
  session.readNeon();
  expect(asked()).toHaveLength(1);
  const [notice] = asked();
  if (!notice) throw new Error("missing crew notice");
  session.dismissNotice(notice);
  session.readNeon();
  expect(asked()).toHaveLength(0);
  const again = new Session(parseSave(writeSave(session.game)));
  again.readNeon();
  expect(again.notices.some((n) => n.text === NEON.crew)).toBe(false);
});
