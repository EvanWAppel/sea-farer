import { toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { endingFor, endSays, ordersFor, targetsFor } from "../../src/app/orders";
import { sceneOf } from "../../src/app/replay";
import { Orders } from "../../src/ui/battle/Orders";
import { crowd } from "../helpers/company";

it("keeps Space and its full forecast outside the scrolling actions, last in Orders", () => {
  const game = crowd([{}], []);
  const scene = sceneOf(game);
  const orders = ordersFor(game, scene);
  const ending = endingFor(scene, orders);
  const unused = endSays(scene, () => false);
  const panel = Orders({
    orders,
    targets: targetsFor(scene, 1),
    picked: "ship",
    reach: [],
    live: true,
    title: null,
    ending,
    unused,
    onPick: vi.fn(),
    onOrder: vi.fn(),
    onSail: vi.fn(),
    onEnd: vi.fn(),
  });
  expect(toChildArray(panel.props.children).at(-1)).toMatchObject({
    props: { primary: true, hotkey: "Space", name: ending.name, says: `${ending.says}. ${unused}` },
  });
});
