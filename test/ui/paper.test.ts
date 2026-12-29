import { describe, expect, it } from "vitest";
import { paper } from "../../src/ui/paper";

describe("the sheet a card is on", () => {
  it("goes by its name", () => {
    expect(paper("Slopditch")).toEqual(paper("Slopditch"));
  });

  it("isn't the same for any two of the cards there are at sea", () => {
    const names = ["where", "toolbar", "helm", "ship", "legend", "hub", "alarm", "raiders"];
    const sheets = names.map((name) => JSON.stringify(paper(name)));
    expect(new Set(sheets).size).toBe(names.length);
  });

  it("has two different stains, in opposite corners", () => {
    for (const name of ["where", "Slopditch", "The Company", "Auditor's Turnip", ""]) {
      const sheet = paper(name);
      expect(sheet["--mark"]).not.toBe(sheet["--other"]);
      const isRight = (at = "") => at.startsWith("right");
      expect(isRight(sheet["--mark-at"])).toBe(!isRight(sheet["--other-at"]));
      expect(sheet["--mark-at"]?.includes("bottom")).toBe(!sheet["--other-at"]?.includes("bottom"));
    }
  });
});
