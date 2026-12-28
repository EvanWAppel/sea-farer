import { expect, it, vi } from "vitest";
import { allKeys, chaptersOf } from "../../src/app/lessons";

vi.mock("../../src/app/keys", () => ({ keyName: (key: string) => `<${key}>` }));

it("names every key as it is now, in the lessons and in the list of keys", () => {
  const [sailing] = chaptersOf(["sail"]);
  expect(sailing?.lessons[0]?.text).toContain("(<W>) puts up more sail, (<S>) takes some in");
  expect(allKeys()[1]?.keys[0]?.[0]).toBe("<Q> / <E>");
});
