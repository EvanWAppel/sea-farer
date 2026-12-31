import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { BoatArt } from "../../src/ui/BoatArt";
import { CaptainShip } from "../../src/ui/captains/CaptainShip";
import { CargoLeg, PortOption } from "../../src/ui/captains/Supply";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

const port = {
  island: 32,
  name: "Birch Landing",
  has: "Spare timber",
  lacks: "Needs provisions",
  food: "Food for under a day",
  far: "Half a day away",
};

function words(tree: ComponentChildren): string {
  return toChildArray(tree)
    .map((node) =>
      isValidElement(node)
        ? words((node.props as { children?: ComponentChildren }).children)
        : String(node),
    )
    .join(" ");
}

it("shows surplus in the loading list, shortages and food in the destination list, and distance on both", () => {
  const loading = words(PortOption({ place: port, end: "from" }));
  const bringing = words(PortOption({ place: port, end: "to" }));
  for (const label of [loading, bringing]) {
    expect(label).toContain(port.name);
    expect(label).toContain(port.far);
  }
  expect(loading).toContain(port.has);
  expect(loading).not.toContain(port.lacks);
  expect(bringing).toContain(port.lacks);
  expect(bringing).toContain(port.food);
  expect(bringing).not.toContain(port.has);
});

it("labels each manifest with its loading port and keeps all three cargo slots independent", () => {
  const change = vi.fn();
  for (const [leg, port, caption] of [
    ["out", "Home", "Outward"],
    ["back", "Birch Landing", "Return"],
  ] as const) {
    const field = CargoLeg({ leg, port, slots: 3, goods: ["timber", "ore"], change });
    const [legend, ...selects] = toChildArray(field.props.children);
    expect(words(legend)).toContain(caption);
    expect(words(legend)).toContain(port);
    expect(selects).toHaveLength(3);
    for (const [slot, node] of selects.entries()) {
      if (!isValidElement(node) || node.type !== "select")
        throw new Error("Expected a cargo selector");
      const props = node.props as unknown as {
        "aria-label": string;
        value: string;
        onChange: (e: { currentTarget: { value: string } }) => void;
      };
      expect(props["aria-label"]).toBe(`${caption} ${slot + 1}`);
      expect(props.value).toBe(["timber", "ore", ""][slot]);
      props.onChange({ currentTarget: { value: "coal" } });
      expect(change).toHaveBeenLastCalledWith(slot, "coal");
    }
  }
});

it("puts the selected captain's own vessel beside the report, with its drive and equipment", () => {
  const { game } = shipping();
  const captain = commission(game, game.home, {}, { kind: "brig", drive: "steam", gear: ["guns"] });
  const art = CaptainShip({ captain });
  const figure = toChildArray(art.props.children).find(
    (node) => isValidElement(node) && node.type === BoatArt,
  );
  if (!isValidElement(figure)) throw new Error("No ship illustration");
  expect(figure.props).toMatchObject({ vessel: { kind: "brig", drive: "steam", gear: ["guns"] } });
});
