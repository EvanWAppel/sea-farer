import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it } from "vitest";
import { rumourLine } from "../../src/app/talking";
import { CROSSINGS } from "../../src/content/crossings";
import { toScreen, viewFor } from "../../src/render/camera";
import { watersOf } from "../../src/sim/depths";
import { embark, type Game } from "../../src/sim/game";
import type { Vec } from "../../src/sim/geometry";
import { Hover } from "../../src/ui/Hover";

function paragraphs(g: Game, point: Vec) {
  const camera = viewFor(point, 1, 0, 1200, 800);
  const visit = (tree: ComponentChildren): ComponentChildren[] =>
    toChildArray(tree).flatMap((n) => {
      if (!isValidElement(n)) return [];
      const { children } = n.props as { children?: ComponentChildren };
      return n.type === "p" ? [children] : visit(children);
    });
  return visit(Hover({ game: g, camera, at: toScreen(camera, point) }));
}

it("shows the crossing number without a demand when the ship is fit", () => {
  const g = embark("hover");
  const crossing = watersOf(g.world).crossings[0];
  if (!crossing) throw Error("Missing crossing");
  const { start, end } = crossing;
  const at = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  expect(paragraphs(g, at)).toContain(CROSSINGS.needs(1));
  g.ship.kind = "cutter";
  expect(paragraphs(g, at)).toEqual(["Crossing 1."]);
});

it("leaves no empty paragraph for an island in reach", () => {
  const g = embark("hover");
  const i = g.world.islands.find((i) => g.world.regions[i.region]?.difficulty === 1);
  if (!i) throw Error("Missing island");
  i.seen = true;
  expect(paragraphs(g, i)).toContain(CROSSINGS.needs(1));
  g.ship.kind = "cutter";
  expect(paragraphs(g, i)).toEqual([]);
});

it("gives a rumour in the crew's voice and names the ways across crossing five", () => {
  const g = embark("rumour");
  const i = g.world.islands.find(
    (i) => g.world.regions[i.region]?.ring === "rim" && g.world.regions[i.region]?.difficulty === 5,
  );
  if (!i) throw Error("Missing island");
  const line = rumourLine(g, i.id);
  expect(line).toContain(i.name);
  expect(line).toMatch(/\b(we|our|you|your|I)\b/i);
  expect(line).toContain("Crossing 5. Needs a diesel brig, or a brig with steam and iron strakes.");
});
