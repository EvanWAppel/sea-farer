import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { afterEach, expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { Keeper, openPlace } from "../../src/app/storage";
import { NEON } from "../../src/content/neon";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { newView } from "../../src/render/view";
import { xpFor } from "../../src/sim/experience";
import { embark } from "../../src/sim/game";
import { next } from "../../src/sim/rng";
import { Chart } from "../../src/ui/Chart";
import { Sea } from "../../src/ui/Sea";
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
