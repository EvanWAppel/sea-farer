import { isValidElement, toChildArray } from "preact";
import { expect, it } from "vitest";
import { BoatArt } from "../../src/ui/BoatArt";
import { CaptainShip } from "../../src/ui/captains/CaptainShip";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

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
