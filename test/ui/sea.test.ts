import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import * as hooks from "preact/hooks";
import { useLayoutEffect } from "preact/hooks";
import { afterEach, expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { Keeper, openPlace } from "../../src/app/storage";
import { NEON } from "../../src/content/neon";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { newView } from "../../src/render/view";
import { passDepth } from "../../src/sim/deeps";
import { watersOf } from "../../src/sim/depths";
import { xpFor } from "../../src/sim/experience";
import { embark } from "../../src/sim/game";
import { next } from "../../src/sim/rng";
import { Chart } from "../../src/ui/Chart";
import { Sea } from "../../src/ui/Sea";
import { pastEdge } from "../helpers/deeps";
import { anchorBy } from "../helpers/game";
import { FakeStorage } from "../helpers/storage";

const effects: (() => void)[] = [];
vi.mock("../../src/render/chart", () => ({
  prepareChart: () => ({}),
  forgetPictures: vi.fn(),
  drawChart: (
    _ctx: unknown,
    _art: unknown,
    { camera, ship }: import("../../src/render/chart").Scene,
  ) => ({ camera, shown: ship, neon: true, x: 0, y: 0 }),
}));
const state: unknown[] = [];
let slot = 0;
vi.mock("preact/hooks", async (original) => ({
  ...(await original<typeof import("preact/hooks")>()),
  useEffect: (effect: () => void) => effects.push(effect),
  useLayoutEffect: vi.fn(),
  useMemo: (make: () => unknown) => make(),
  useRef: (current: unknown) => ({ current }),
  useReducer: () => [0, vi.fn()],
  useState: (initial: unknown) => {
    const i = slot++;
    return [
      state[i] ?? initial,
      (value: unknown) => {
        state[i] = value;
      },
    ];
  },
}));
afterEach(() => {
  effects.length = state.length = slot = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function propsIn(tree: ComponentChildren): Record<string, unknown>[] {
  return toChildArray(tree).flatMap((node) => {
    if (!isValidElement(node)) return [];
    const props = node.props as { children?: ComponentChildren };
    return [props, ...propsIn(props.children)];
  });
}

it.each(["Dzuun", "Checkout"])("opens the right first conversation on Claim at %s", (name) => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("first visit");
  const island = game.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  anchorBy(game, island);
  game.region = island.region;
  game.memory.introduced = true;
  const tree = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  const claim = propsIn(tree).find((p) => p.onClaim)?.onClaim;
  if (typeof claim !== "function") throw Error("missing claim action");
  claim();
  if (name === "Dzuun") {
    expect(game.memory.active).toBeNull();
    expect(game.memory.read).toEqual({ island: island.id, turn: 0 });
  } else {
    expect(game.memory.active?.scene).toBe("ashore");
    expect(game.memory.read).toBeNull();
  }
});

it.each(["Flicker", "Lintel"])("opens Claim or the first quay scene at %s", (name) => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("first landing");
  game.memory.introduced = true;
  const island = game.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  anchorBy(game, island);
  game.region = island.region;
  const tree = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  const claim = propsIn(tree).find((p) => p.onClaim)?.onClaim;
  if (typeof claim !== "function") throw Error("Missing Claim");
  claim();
  expect(game.memory.active?.scene ?? null).toBe(name === "Lintel" ? "ashore" : null);
});

it("keeps the comb on Land when it comes before Lenny at Checkout", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("comb");
  const island = game.world.islands.find((i) => i.name === "Checkout");
  if (!island) throw Error("Checkout");
  anchorBy(game, island);
  game.region = island.region;
  game.memory.introduced = game.memory.comb = true;
  const tree = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  const claim = propsIn(tree).find((p) => p.onClaim)?.onClaim;
  if (typeof claim !== "function") throw Error("missing claim action");
  claim();
  expect(game.memory.active).toBeNull();
  expect(game.memory.comb).toBe(true);
});

it.each([
  ["KeyA", -1],
  ["KeyD", 1],
] as const)("steers again with %s still down after the sea puts the ship back", (code, rudder) => {
  const keys = new EventTarget();
  vi.stubGlobal("window", keys);
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("HTMLElement", class {});
  vi.stubGlobal("HTMLSelectElement", class {});
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = pastEdge(-100);
  const gap = watersOf(game.world).crossings[1];
  if (!gap) throw Error("no second crossing");
  const { start, end } = gap;
  const at = (n: number) => ({
    x: start.x + (n * (end.x - start.x)) / gap.length,
    y: start.y + (n * (end.y - start.y)) / gap.length,
  });
  Object.assign(game.ship, at(-2));
  vi.mocked(useLayoutEffect).mockClear();
  const tree = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  for (const [effect] of vi.mocked(useLayoutEffect).mock.calls) effect();
  const frame = propsIn(tree).find((p) => p.onFrame)?.onFrame as (ms: number) => void;
  keys.dispatchEvent(Object.assign(new Event("keydown"), { code }));
  expect(game.ship.rudder).toBe(rudder);
  Object.assign(game.ship, at(2));
  expect(passDepth(game, "none", at(-2))).toContainEqual({ type: "turned-back" });
  frame(16);
  expect(game.ship.rudder).toBe(rudder);
  keys.dispatchEvent(Object.assign(new Event("keyup"), { code }));
  frame(16);
  expect(game.ship.rudder).toBe(0);
});

it("refreshes the harbour for orders without rebuilding it on the sea's timer", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const refresh = vi.fn();
  vi.spyOn(hooks, "useReducer").mockReturnValue([0, refresh]);
  const game = embark("harbour");
  const keeper = new Keeper(1);
  const render = () => {
    slot = 0;
    return propsIn(Sea({ game, keeper, onLeave: vi.fn(), onRestart: vi.fn() }));
  };
  const enter = render().find((p) => p.onClaim)?.onPort as () => void;
  enter();
  const ashore = render();
  const frame = ashore.find((p) => p.onFrame)?.onFrame as (ms: number) => void;
  frame(250);
  expect(refresh).not.toHaveBeenCalled();
  const order = ashore.find((p) => p.order && p.onLeave)?.order as (command: {
    type: "stow";
  }) => void;
  order({ type: "stow" });
  expect(refresh).toHaveBeenCalledOnce();
});

it("the Settings handler saves a gender change without losing any experience", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("earned");
  const keeper = new Keeper(1);
  const xp = xpFor(3) + 7;
  game.xp = xp;
  const props = (key: string) => {
    slot = 0;
    const tree = Sea({ game, keeper, onLeave: vi.fn(), onRestart: vi.fn() });
    return propsIn(tree).find((p) => key in p)?.[key];
  };
  (props("onMenu") as () => void)();
  (props("onSettings") as () => void)();
  (props("character") as { onPick: (gender: "woman") => void }).onPick("woman");
  expect(game).toMatchObject({ gender: "woman", xp });
  expect(openPlace(1)).toMatchObject({ gender: "woman", xp });
});

it("the chart protects a watched sign far from the ship on the next tick", () => {
  const game = embark("watch the hub");
  const [hub] = game.world.islands;
  if (!hub) throw Error("no hub");
  hub.seen = true;
  game.neon.islands = [hub.id];
  game.tick = NEON.seconds * TICKS_PER_SECOND - 1;
  while (next({ ...game.neon.rng }) >= NEON.disappear) next(game.neon.rng);
  const session = new Session(game);
  const view = { current: { ...newView(), at: hub } };
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("document", { documentElement: {} });
  vi.stubGlobal("getComputedStyle", () => ({ fontSize: "16px" }));
  vi.spyOn(performance, "now").mockReturnValue(0);
  const request = vi.fn<(frame: FrameRequestCallback) => void>();
  vi.stubGlobal("requestAnimationFrame", request);
  const chart = Chart({
    session,
    view,
    coveredByOrders: false,
    focus: null,
    setFocus: vi.fn(),
    onPort: vi.fn(),
    onFrame: vi.fn(),
  });
  const canvas = toChildArray(chart.props.children).find(
    (n) => isValidElement(n) && n.type === "canvas",
  );
  if (!isValidElement(canvas) || !canvas.ref || typeof canvas.ref !== "object")
    throw Error("no canvas");
  canvas.ref.current = {
    clientWidth: 1280,
    clientHeight: 800,
    classList: { toggle: vi.fn() },
    style: {},
    getContext: () => ({}),
    addEventListener: vi.fn(),
  };
  for (const effect of effects) effect();
  request.mock.calls[0]?.[0](0);
  expect(session.watched).toMatchObject({ x: hub.x, y: hub.y });
  request.mock.calls[1]?.[0](1000 / TICKS_PER_SECOND + 1);
  expect(game.tick).toBe(NEON.seconds * TICKS_PER_SECOND);
  expect(game.neon.islands).toContain(hub.id);
});
