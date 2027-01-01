import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { embark } from "../../src/sim/game";
import { holdingOn } from "../../src/sim/holdings";
import { Choice } from "../../src/ui/Choice";
import { Claim } from "../../src/ui/empire/Claim";
import { WelcomeAshore } from "../../src/ui/Welcome";
import { anchorBy } from "../helpers/game";

vi.mock("preact/hooks", async (original) => ({
  ...(await original<typeof import("preact/hooks")>()),
  useState: (value: unknown) => [value, vi.fn()],
  useRef: (current: unknown) => ({ current }),
}));

it("keeps the altar, the reed and the reply on the page, with no other way past the altar or reply", () => {
  const game = embark("reed");
  const session = new Session(game);
  const island = game.world.islands.find((i) => i.name === "Zamug");
  if (!island) throw Error("Zamug");
  anchorBy(game, island);
  const onClose = vi.fn(),
    onLand = vi.fn();
  function page() {
    const node = Claim({ session, onClose, onLand, order: (c) => session.order(c) });
    const clicks = new Map<string, () => void>();
    const faces: string[] = [];
    function visit(tree: ComponentChildren) {
      for (const n of toChildArray(tree)) {
        if (!isValidElement(n)) continue;
        const props = n.props as {
          children: ComponentChildren;
          name: string;
          person: { name: string };
          onClick: () => void;
          onChoose: () => void;
        };
        if (n.type === Choice) clicks.set(props.name, props.onChoose);
        if (n.type === "button") clicks.set(String(props.children), props.onClick);
        if (n.type === WelcomeAshore) faces.push(props.person.name);
        visit(props.children);
      }
    }
    visit(node.props.children);
    expect(faces).toHaveLength(1);
    return {
      locked: node.props.locked,
      face: faces[0],
      buttons: [...clicks.keys()],
      press: (name: string) => {
        const click = clicks.get(name);
        if (!click) throw Error(name);
        click();
      },
    };
  }
  expect(page()).toMatchObject({
    locked: true,
    face: "Temple priest",
    buttons: ["Kick over a brazier", "Accept your fate"],
  });
  page().press("Accept your fate");
  expect(page()).toMatchObject({ locked: true, buttons: ["Burn the fucker to the ground!"] });
  page().press("Burn the fucker to the ground!");
  page().press("Blow bubbles through a reed");
  page().press("Ask what the debt is for");
  page().press("Blow two bubbles");
  expect(page()).toMatchObject({ locked: true, face: "Kubbat", buttons: ["Go on"] });
  expect(onClose).not.toHaveBeenCalled();
  expect(onLand).not.toHaveBeenCalled();
  expect(holdingOn(game, island.id)).toBeNull();
  page().press("Go on");
  expect(holdingOn(game, island.id)).toBeTruthy();
  expect(onClose).toHaveBeenCalledOnce();
});
