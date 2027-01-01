import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { rumourLine } from "../../src/app/talking";
import { CROSSINGS } from "../../src/content/crossings";
import { toScreen, viewFor } from "../../src/render/camera";
import { watersOf } from "../../src/sim/depths";
import { embark, type Game } from "../../src/sim/game";
import type { Vec } from "../../src/sim/geometry";
import { Hover } from "../../src/ui/Hover";
import { ShipPage } from "../../src/ui/port/ShipPage";
import { Legend } from "../../src/ui/powers/Legend";
import { addWeather } from "../helpers/weather";

vi.mock("../../src/ui/scrolls", () => ({ useScrolls: () => null }));
vi.mock("preact/hooks", async (original) => ({
  ...(await original<typeof import("preact/hooks")>()),
  useState: () => [null, vi.fn()],
}));

function elements(tree: ComponentChildren, tag: string) {
  const visit = (tree: ComponentChildren): ComponentChildren[] =>
    toChildArray(tree).flatMap((n) => {
      if (!isValidElement(n)) return [];
      const { children } = n.props as { children?: ComponentChildren };
      return n.type === tag ? [children] : visit(children);
    });
  return visit(tree);
}

function hover(g: Game, point: Vec) {
  const camera = viewFor(point, 1, 0, 1200, 800);
  return Hover({ game: g, camera, at: toScreen(camera, point) });
}

function paragraphs(g: Game, point: Vec) {
  return elements(hover(g, point), "p");
}

it("shows the crossing number without a demand when the ship is fit", () => {
  const g = embark("hover");
  const crossing = watersOf(g.world).crossings[0];
  if (!crossing) throw Error("Missing crossing");
  const { start, end } = crossing;
  const at = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  expect(paragraphs(g, at)).toContain(CROSSINGS.needs(1));
  expect(paragraphs(g, at)).toContain("This ship is one step short. It will be battered.");
  const second = watersOf(g.world).legs[1];
  if (!second) throw Error("missing second");
  const mid = { x: (second.start.x + second.end.x) / 2, y: (second.start.y + second.end.y) / 2 };
  expect(paragraphs(g, mid)).toContain("This ship is too weak. The sea will turn it back.");
  Object.assign(g.ship, { x: second.to.x, y: second.to.y });
  expect(paragraphs(g, mid)).toContain("This ship will be battered.");
  const onward = watersOf(g.world).legs[2];
  if (!onward) throw Error("missing second leg");
  expect(
    paragraphs(g, {
      x: (onward.start.x + onward.end.x) / 2,
      y: (onward.start.y + onward.end.y) / 2,
    }),
  ).toContain("This ship is too weak. The sea will turn it back.");
  g.ship.kind = "cutter";
  expect(paragraphs(g, at)).toEqual(["Crossing 1.", "This ship is fit for this crossing."]);
});

it("leaves no empty paragraph for an island in reach", () => {
  const g = embark("hover");
  const i = g.world.islands.find((i) => g.world.regions[i.region]?.difficulty === 1);
  if (!i) throw Error("Missing island");
  i.seen = true;
  expect(paragraphs(g, i)).toContain(CROSSINGS.battered);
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

it("puts all six requirements beside the ship's crossing rating", () => {
  const page = ShipPage({ game: embark("rating"), order: vi.fn() });
  expect(elements(page, "dt")).toContain(CROSSINGS.name);
  expect(elements(page, "summary")).toContain(
    "Rim crossings are rated from 1, beside Arcadia, to 6, on the far side.",
  );
  expect(elements(page, "p")).toContain(
    "These are for sailing outward. The way home is always open.",
  );
  expect(elements(page, "li")).toEqual(
    [1, 2, 3, 4, 5, 6].map((n) => [
      CROSSINGS.needs(n),
      " ",
      n === 1
        ? "This ship is one step short. It will be battered."
        : "This ship is too weak. The sea will turn it back.",
    ]),
  );
});

it("puts the crossing line in the chart key", () => {
  expect(elements(Legend({ captains: false, draft: "shallow" }), "p")).toContain(CROSSINGS.legend);
});

it("warns before a rough passage to a site", () => {
  const g = embark("site");
  const site = g.world.sites.find((s) => g.world.regions[s.region]?.difficulty === 1);
  if (!site) throw Error("Missing site");
  site.known = true;
  expect(paragraphs(g, site)).toEqual([CROSSINGS.battered]);
  g.ship.kind = "cutter";
  expect(paragraphs(g, site)).toEqual([]);
});

it("reports no storm over the Reasonable Sea", () => {
  const g = embark("storm");
  g.sky.systems = [];
  const at = { x: g.ship.x + 500, y: g.ship.y };
  addWeather(g, at);
  expect(hover(g, at)).toBeNull();
});

it("warns a frigate in the chart key and over the deep before she goes in", () => {
  const game = embark("map");
  game.ship.kind = "frigate";
  const sea = game.world.regions.find((r) => r.ring === "deep");
  if (!sea) throw Error("Missing sea");
  const words = "You need a pilot. You have 0 of 4 blessings.";
  expect(paragraphs(game, sea)).toContain(words);
  expect(elements(Legend({ captains: false, draft: "ocean", game }), "p")).toContain(words);
});
