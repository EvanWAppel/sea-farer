import { expect, it } from "vitest";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREETINGS, greetingFor } from "../../src/content/reception";

it("keeps expression sheets for the original contacts and words only for Tena", () => {
  const tiles = new Set<string>();
  for (const contact of [...CONTACTS, CLARA]) {
    const visits = (["wary", "neutral", "warm"] as const).map((m) => greetingFor(contact.name, m));
    if ("greeting" in contact && !contact.portrait)
      expect(visits).toEqual(Array(3).fill({ line: contact.greeting, tile: null }));
    else expect(new Set(visits.map((v) => v.line)).size).toBe(3);
    for (const v of visits) {
      expect(v.line.trim().length).toBeGreaterThan(15);
      if (v.tile) tiles.add(JSON.stringify(v.tile));
    }
    expect(visits[1]?.tile).toBeNull();
  }
  expect(tiles.size).toBe(34);
  expect(Object.keys(GREETINGS)).toHaveLength(17);
});
