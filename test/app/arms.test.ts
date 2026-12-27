import { describe, expect, it } from "vitest";
import { armsOf } from "../../src/app/arms";
import type { Gear } from "../../src/content/goods";

const having = (...gear: Gear[]) => armsOf({ gear });

describe("what a ship is armed and plated with, in a few words", () => {
  it("counts the guns that fire to one side, and says the rest once", () => {
    expect(having("muskets")).toBe("Muskets");
    expect(having("guns")).toBe("2 guns a side");
    expect(having("grapnels", "guns", "chaser", "muskets", "guns")).toBe(
      "Muskets, 4 guns a side, chaser, grapnels",
    );
  });

  it("has plate after the arms, and says when there are none", () => {
    expect(having("strakes", "muskets")).toBe("Muskets; strakes");
    expect(having("netting", "strakes", "copper", "strakes")).toBe(
      "Unarmed; strakes ×2, nets, copper",
    );
    expect(having()).toBe("Unarmed");
  });

  it("leaves out what is no use in a fight", () => {
    expect(having("sails", "hold", "lamp")).toBe("Unarmed");
  });
});
