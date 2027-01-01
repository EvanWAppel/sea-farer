import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { HELM_WORDS } from "../../src/content/helm";
import { TEST_WORDS } from "../../src/content/test-games";
import { HUD } from "../../src/content/text";
import { VIEW, VIEW_WORDS } from "../../src/content/view";
import { newView, openWhole } from "../../src/render/view";
import { embark } from "../../src/sim/game";
import { Compass } from "../../src/ui/Compass";
import { SeaControls } from "../../src/ui/SeaControls";
import { TestVoyage } from "../../src/ui/TestVoyage";

interface Props {
  children?: ComponentChildren;
  label?: string;
  class?: string;
  can?: boolean;
  onPress?: () => void;
  onClick?: () => void;
  onSure?: () => void;
  name?: string;
  transform?: string;
  "data-stopped"?: boolean;
  "aria-pressed"?: boolean;
}

it("offers only local islands, waits during a tale and asks before starting over", () => {
  const onVisit = vi.fn();
  const onRestart = vi.fn();
  expect(TestVoyage({ game: embark("real"), onVisit, onRestart })).toBeNull();
  const game = embark("test", "sail", true);
  const controls = () => all(TestVoyage({ game, onVisit, onRestart }));
  const local = game.world.islands.filter((i) => i.region === game.region);
  const buttons = controls().filter((p) => p.onPress);
  expect(buttons.map((p) => p.children)).toEqual(local.map((i) => i.name));
  buttons[0]?.onPress?.();
  expect(onVisit).toHaveBeenCalledWith(local[0]?.id);
  expect(onRestart).not.toHaveBeenCalled();
  controls()
    .find((p) => p.name === TEST_WORDS.restart)
    ?.onSure?.();
  expect(onRestart).toHaveBeenCalledOnce();
  const mark = game.world.landmarks[0];
  if (!mark) throw new Error("no landmark");
  game.tale = { id: mark.id };
  expect(controls().some((p) => p.children === TEST_WORDS.wait)).toBe(true);
  expect(
    controls()
      .filter((p) => p.onPress)
      .every((p) => p.can === false),
  ).toBe(true);
});
function all(tree: ComponentChildren): Props[] {
  return toChildArray(tree).flatMap((node) => {
    if (!isValidElement(node)) return [];
    const props = node.props as Props;
    return [props, ...all(props.children)];
  });
}

it("keeps the true bearing available even when the needle spins, and stops the needle while paused", () => {
  const marks = { heading: 321, wind: 17, home: 79, others: [84], arc: 30 };
  const normal = HUD.compass(marks.heading, marks.home, marks.others);
  for (const stopped of [false, true]) {
    const compass = Compass({ ...marks, trouble: true, stopped });
    const nodes = all(compass);
    expect(compass.props["aria-label"]).toContain(normal);
    expect(compass.props["aria-label"]).toContain(HELM_WORDS.troubled);
    expect(nodes.find((n) => n.class === "heading")?.transform).toBe("rotate(321)");
    expect(nodes.find((n) => n.class === "wind")?.transform).toBe("rotate(17)");
    expect(nodes.find((n) => n.class === "needle")?.["data-stopped"]).toBe(stopped || undefined);
  }
  expect(Compass({ ...marks, trouble: false, stopped: false }).props["aria-label"]).toBe(normal);
});

it("the Escape page reflects the clock speed, zoom limits and whether the chart follows the ship", () => {
  const session = new Session(embark("watch"));
  const view = { ...newView(), width: 1280, height: 800 };
  const props = {
    session,
    view,
    onChart: vi.fn(),
    onZoom: vi.fn(),
    onShip: vi.fn(),
    onClock: vi.fn(),
    onEmpire: vi.fn(),
    onPowers: vi.fn(),
    onCaptains: vi.fn(),
  };
  const control = (name: string) =>
    all(SeaControls(props)).find((n) => n.label === name || n.children === name);
  session.setSpeed(2);
  expect(control("2×")?.["aria-pressed"]).toBe(true);
  control("4×")?.onClick?.();
  expect(props.onClock).toHaveBeenCalledWith(4);
  expect(control(VIEW_WORDS.toShip.label)?.can).toBe(false);
  control(VIEW_WORDS.zoomIn.label)?.onPress?.();
  expect(props.onZoom).toHaveBeenCalledWith(VIEW.step);
  openWhole(view, session.game.ship);
  expect(control(VIEW_WORDS.zoomOut.label)?.can).toBe(false);
  expect(control(VIEW_WORDS.toShip.label)?.can).toBe(true);
  control(HUD.closeMap)?.onClick?.();
  expect(props.onChart).toHaveBeenCalledOnce();
});
