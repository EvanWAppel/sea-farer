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
import { embark, embarkInSea, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { next } from "../../src/sim/rng";
import { blankSea } from "../../src/sim/sea-memory";
import { burnTemple } from "../../src/sim/temples";
import { conversation } from "../../src/sim/ur-people";
import { Chart } from "../../src/ui/Chart";
import { Choice } from "../../src/ui/Choice";
import { Conversation } from "../../src/ui/Conversation";
import { Claim } from "../../src/ui/empire/Claim";
import { NoticeTag, Said } from "../../src/ui/empire/Said";
import { Flotilla } from "../../src/ui/Flotilla";
import { Harbour } from "../../src/ui/Harbour";
import { fitNotices, Hud } from "../../src/ui/Hud";
import { TradePrompt } from "../../src/ui/Network";
import { plateFor } from "../../src/ui/plate";
import { PlayerRecord } from "../../src/ui/record/Record";
import { Sea } from "../../src/ui/Sea";
import { Submarine } from "../../src/ui/Submarine";
import { Twice } from "../../src/ui/Twice";
import { pastEdge } from "../helpers/deeps";
import { anchorBy } from "../helpers/game";
import { FakeStorage } from "../helpers/storage";
import { required } from "../helpers/the-united";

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
  useContext: () => "sea",
  useId: () => "test",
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

/** Look through the private row and perk components to the controls they actually draw. */
function controls(tree: ComponentChildren): Record<string, unknown>[] {
  return toChildArray(tree).flatMap((node) => {
    if (!isValidElement(node)) return [];
    const props = node.props as Record<string, unknown> & { children?: ComponentChildren };
    if (
      typeof node.type === "function" &&
      (node.type === Choice || node.type === Twice || props.perk || props.row || props.offer)
    )
      return controls((node.type as (p: typeof props) => ComponentChildren)(props));
    return [{ ...props, tag: node.type }, ...controls(props.children)];
  });
}

it("names the current speaker at the head of the conversation", () => {
  const game = embark("dusk");
  game.memory.evening = true;
  obey(game, { type: "conversation", scene: "intro" });
  const speaker = required(conversation(game)).speaker;
  const header = controls(Conversation({ game, order: vi.fn() })).find(
    (p) => p.class === "speaker",
  );
  expect(controls(header?.children as ComponentChildren)).toContainEqual(
    expect.objectContaining({ tag: "h2", children: speaker }),
  );
});

it("marks only force as Harm among the ways to claim an island", () => {
  const game = embark("plinth");
  anchorBy(game, required(game.world.islands.find((i) => i.name === "Lignite Mountain")));
  const claim = Claim({
    session: new Session(game),
    order: vi.fn(),
    onClose: vi.fn(),
    onLand: vi.fn(),
  });
  const ways = controls(claim).filter((p) => String(p["data-testid"]).startsWith("claim-"));
  const harm = ways.filter((p) =>
    controls(p.children as ComponentChildren).some((c) => c["data-kind"] === "harm"),
  );
  expect(harm.map((p) => p["data-testid"])).toEqual(["claim-force"]);
});

it("starts the keyboard on the earliest waiting perk, with the scroll panel as fallback", () => {
  const game = embark("choices");
  const session = new Session(game);
  const first = () =>
    controls(PlayerRecord({ session, order: vi.fn(), onClose: vi.fn() })).filter(
      (p) => p["data-first"],
    );
  expect(first()).toMatchObject([{ class: "more" }]);
  game.xp = xpFor(3);
  expect(first()).toMatchObject([{ tag: "button", "aria-describedby": "does-hands for-good-2" }]);
});

it("marks the actual alarm readings in the watch", () => {
  const game = embark("watch");
  game.ship.hull = 1;
  const rows = controls(
    Flotilla({ game, session: new Session(game), selected: null, onSelect: vi.fn() }),
  );
  expect(rows.filter((r) => r["data-alarm"]).map((r) => r["data-spot"])).toEqual(["hull"]);
});

it("a double click on Go on cannot skip the first request at Hursan", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("reed");
  const land = (name: string) => required(game.world.islands.find((i) => i.name === name));
  anchorBy(game, land("Hursan"));
  burnTemple(game, land("Gamesh").id);
  obey(game, { type: "conversation", scene: "read" });
  const sea = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  const session = new Session(game);
  // Claim stays mounted as one keyed dialog replaces another.
  const refs: { current: unknown }[] = [];
  let ref = 0;
  vi.spyOn(hooks, "useRef").mockImplementation((current) => (refs[ref++] ??= { current }));
  const start = slot;
  const page = () => {
    slot = start;
    ref = 0;
    return Claim({ session, onClose: vi.fn(), onLand: vi.fn(), order: (c) => session.order(c) });
  };
  const press = (detail: number) => {
    const dialog = page();
    const stopped = vi.fn();
    const e = {
      detail,
      timeStamp: performance.now(),
      target: { closest: () => dialog.key },
      stopPropagation: stopped,
    };
    sea.props.onClickCapture(e);
    const props = propsIn(dialog);
    const guard = props.find((p) => p.onClickCapture)?.onClickCapture;
    if (typeof guard === "function") guard(e);
    const click = props.find((p) => p.children === "Go on")?.onClick;
    if (typeof click !== "function") throw Error("missing Go on");
    if (!stopped.mock.calls.length) click();
  };
  press(1);
  expect(
    propsIn(page()).some((p) =>
      (p.person as { line?: string })?.line?.startsWith("I used to run with the deer"),
    ),
  ).toBe(true);
  press(2);
  expect(game.memory.read?.turn).toBe(0);
  press(1);
  expect(game.memory.read?.turn).toBe(1);
});

it("uses the local compass plate and puts each urgent notice before ordinary news", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const game = embark("plate");
  game.region = required(game.world.regions.find((r) => r.name === "Ur-Gamesh")).id;
  const sea = Sea({ game, keeper: new Keeper(1), onLeave: vi.fn(), onRestart: vi.fn() });
  const props = propsIn(sea).find((p) => p.onClaim) as unknown as Parameters<typeof Hud>[0];
  props.session.notices = [];
  props.session.notify("Warning", 9000, { urgent: true });
  props.session.notify("News");
  const hud = propsIn(Hud(props));
  expect(hud.find((p) => p.class === "position plate")?.style).toEqual(plateFor("Ur-Gamesh"));
  expect(hud.flatMap((p) => (p.notice ? [p.notice] : []))).toEqual(props.session.shown);
});

it("stops the urgent clock behind a trade prompt and spends it when the card fits", () => {
  const game = embark("plinth");
  const session = new Session(game);
  const mine = required(game.world.islands.find((i) => i.name === "Lignite Mountain"));
  takeIsland(game, mine.id, "outpost");
  expect(TradePrompt({ game, order: vi.fn() })).toBeTruthy();
  session.paused = false;
  session.notices = [];
  session.notify("Raiders approaching", 9000, { urgent: true, show: [1] });
  const warning = required(session.shown[0]);
  const tag = Said({ notice: warning, onShow: vi.fn(), dismiss: vi.fn() });
  const rendered = NoticeTag(tag.props);
  const card = {
    hidden: false,
    clientHeight: 100,
    scrollHeight: 100,
    dataset: { notice: String(rendered.props["data-notice"]) },
  };
  const stack = {
    querySelectorAll: () => [card],
    querySelector: () => ({}),
    clientHeight: 160,
    scrollHeight: 210,
  };
  const measure = () => {
    session.visibleNotices = fitNotices(stack as unknown as HTMLElement, {} as HTMLElement);
  };
  measure();
  expect(card.hidden).toBe(true);
  for (let i = 0; i < 180; i++) session.frame(50);
  expect(session.notices).toContain(warning);
  expect(warning.left).toBe(9000);
  stack.clientHeight = 300;
  measure();
  expect(card.hidden).toBe(false);
  session.frame(50);
  expect(warning.left).toBe(8950);
});

it("gives the trade boat and the pending conflict their own sheets at sea", () => {
  const game = embark("plinth");
  for (const land of game.world.islands)
    if (land.region === game.region && land.id !== game.home)
      takeIsland(game, land.id, "agreement");
  game.ship.anchored = false;
  const cards = propsIn(Harbour({ session: new Session(game), onPort: vi.fn(), onClaim: vi.fn() }));
  const conflict = cards.find((p) => p.class === "card site");
  const trade = TradePrompt({ game, order: vi.fn() })?.props;
  expect.soft(trade?.class).toMatch(/\b(card|paper)\b/);
  for (const card of [conflict, trade])
    expect
      .soft(card?.style)
      .toMatchObject({ "--card": expect.any(String), "--mark": expect.any(String) });
});

it("keeps a refused torpedo on the keyboard, explains it and sends no order", () => {
  vi.stubGlobal("localStorage", new FakeStorage());
  const name = "The United";
  const sea = required(embark("sea").world.regions.find((r) => r.name === name));
  const game = embarkInSea("forty feet", sea.id);
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  anchorBy(game, required(game.world.islands.find((i) => i.name === "Overtime")));
  game.xp = xpFor(9);
  obey(game, { type: "sea-buy", item: "submarine" });
  obey(game, { type: "submarine", action: "dive" });
  const order = vi.fn();
  const buttons = controls(Submarine({ game, order })).filter((p) => p.tag === "button");
  expect(buttons).toHaveLength(2);
  const fire = required(buttons[0]);
  expect(fire.disabled).toBeFalsy();
  expect(fire["aria-disabled"]).toBe(true);
  expect(
    propsIn(fire.children as ComponentChildren).some((p) => p.children === "No clear shot"),
  ).toBe(true);
  (fire.onClick as () => void)();
  expect(order).not.toHaveBeenCalled();
  (required(buttons[1]).onClick as () => void)();
  expect(order).toHaveBeenCalledWith({ type: "submarine", action: "return" });
});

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
