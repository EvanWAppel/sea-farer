import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { SHIP } from "../../src/content/text";
import { FlagshipWatch, ShipDetails } from "../../src/ui/ShipCard";
import { shipping } from "../helpers/shipping";

interface Button {
  children?: ComponentChildren;
  "aria-label"?: string;
  onClick?: () => void;
}

/** The two pieces of the flagship row are stateless. Exercise their buttons without a DOM. */
function buttons(tree: ComponentChildren): Button[] {
  return toChildArray(tree).flatMap((node) => {
    if (!isValidElement(node)) return [];
    const props = node.props as Button;
    return node.type === "button" ? [props] : buttons(props.children);
  });
}

it("keeps emergency repairs at hand and puts the one-piece discard action inside the manifest", () => {
  const { game } = shipping();
  game.ship.hull = 28;
  game.ship.hold.timber = 3;
  const session = new Session(game);
  const order = vi.spyOn(session, "order");
  const watch = buttons(FlagshipWatch({ session }));
  expect(watch.map((b) => b.children)).toEqual([SHIP.patch]);
  const cargo = buttons(ShipDetails({ session }));
  const drop = cargo.find((b) => b["aria-label"] === "Throw one timber overboard");
  drop?.onClick?.();
  expect(order).toHaveBeenCalledWith({ type: "jettison", good: "timber", amount: 1 });
  watch[0]?.onClick?.();
  expect(order).toHaveBeenCalledWith({ type: "patch" });
});
