import { expect, it } from "vitest";
import { captainNews } from "../../src/app/captain-news";
import { empireLine, empireReport } from "../../src/app/empire";
import { official } from "../../src/app/the-united";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { blankSea } from "../../src/sim/sea-memory";
import { anchorBy } from "../helpers/game";
import { required } from "../helpers/the-united";

it("codes reports without changing the stores and shows real figures on arrival", () => {
  const g = embark("pencil");
  const place = required(g.world.islands.find((i) => i.name === "Overtime"));
  takeIsland(g, place.id, "agreement");
  g.seas["The United"] = { ...blankSea(), facts: { end: "better" } };
  const held = required(g.holdings.find((h) => h.island === place.id));
  held.stability = 26;
  expect(empireReport(g).islands.find((i) => i.island === place.id)).toMatchObject({
    name: expect.stringContaining("Official"),
    stability: 100,
  });
  expect(held.stability).toBe(26);
  anchorBy(g, place);
  expect(empireReport(g).islands.find((i) => i.island === place.id)).toMatchObject({
    name: "Overtime",
    stability: 26,
  });
  expect(captainNews([{ name: "A", kind: "sunk", alone: "lost", among: "lost" }], g)).toEqual({
    text: expect.stringContaining("close to the fish"),
    urgent: false,
  });
  expect(official("fire")).toBe("Official · All well. Very warm.");
  expect(official("left")).toContain("peaceful");
  expect(official("attack")).toContain("visitors");
});

it("keeps the island warning on the helm official until arrival", () => {
  const g = embark("helm");
  const place = required(g.world.islands.find((i) => i.name === "Overtime"));
  takeIsland(g, place.id, "force");
  required(g.seas["The United"]).facts.end = "better";
  expect(empireLine(g)?.worst).toContain("Official");
  expect(empireLine(g)?.bad).toBe(false);
  anchorBy(g, place);
  expect(empireLine(g)?.bad).toBe(true);
});
