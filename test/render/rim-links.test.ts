import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { drawNeon } from "../../src/render/neon";
import { claimCards } from "../../src/sim/claiming";
import { embark, type Game, obey } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { invite, respondAt, visitIsland } from "../helpers/warlords";

afterEach(() => vi.unstubAllGlobals());
function draw(game: Game, place: string) {
  const i = visitIsland(game, place);
  i.seen = true;
  if (place === "The Light")
    game.seas["The Place It Breathes Out"] = { ...blankSea(), arrived: true };
  if (place === "Blot") {
    game.ship.anchored = false;
    obey(game, { type: "anchor", down: true });
  }
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(i, 0.8, 0, 1280, 800),
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  return log.filter((s) => s.startsWith("fillText(")).join(" ");
}
it("marks the sandwich shop at Alibi for a Believer", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("sandwich");
  expect(draw(g, "Alibi")).not.toContain("Headquarters · Sandwich shop");
  invite(g, "Twisted Pines Inn");
  respondAt(g, "Twisted Pines Inn", 1);
  expect(draw(parseSave(writeSave(g)), "Alibi")).toContain("Headquarters · Sandwich shop");
});
it("adds a second line to the signs on the chart only after the release", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("ink");
  const islands = ["Dud", "The Light", "Blot", "Going Going", "Twisted Pines Inn"];
  for (const name of islands) {
    const plain = draw(parseSave(writeSave(g)), name);
    expect(plain, name).toContain("FREE FRUNKLE");
    expect(plain, name).not.toContain("ABOUT FUCKING TIME");
  }
  visitIsland(g, "Proof");
  const free = claimCards(g)[0]?.card.choices.findIndex((a) => a.says === "Free Frunkle");
  respondAt(g, "Proof", free);
  for (const name of islands)
    expect.soft(draw(parseSave(writeSave(g)), name), name).toContain("ABOUT FUCKING TIME");
});

it("gives every stolen letter at Flicker its own colour, including the reply", () => {
  function letters(g: Game) {
    const place = visitIsland(g, "Flicker");
    place.seen = true;
    const { ctx, log } = fakeCanvas();
    drawNeon(ctx, g, viewFor(place, 0.8, 0, 1280, 800));
    const colours = new Set<string>();
    let text = "";
    for (const [n, op] of log.entries()) {
      const letter = /^fillText\(([A-Z]),/.exec(op);
      if (!letter) continue;
      text += letter[1];
      const colour = log[n - 1];
      if (!colour?.startsWith("fillStyle=")) throw Error("Missing neon colour");
      colours.add(colour);
    }
    expect(colours.size).toBe(text.length);
    return text;
  }
  const g = embark("neon");
  expect(letters(g)).toBe("FREEFRUNKLE");
  visitIsland(g, "Proof");
  const free = claimCards(g)[0]?.card.choices.findIndex((a) => a.says === "Free Frunkle");
  respondAt(g, "Proof", free);
  expect(letters(parseSave(writeSave(g)))).toBe("FREEFRUNKLEABOUTFUCKINGTIME");
});
