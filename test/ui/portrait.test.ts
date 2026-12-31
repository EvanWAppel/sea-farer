import { expect, it } from "vitest";
import { CLARA } from "../../src/content/arcadia";
import { portraitUrl } from "../../src/ui/portrait";

it("loads Clara from the game edition, even when a shared library serves the page", () => {
  expect(portraitUrl(CLARA, "/", "http://localhost:5173/src/ui/portrait.ts")).toBe(
    "http://localhost:5173/contacts/clara.jpg",
  );
  expect(portraitUrl(CLARA, "/edition-a/", "http://localhost:4173/edition-a/assets/app.js")).toBe(
    "http://localhost:4173/edition-a/contacts/clara.jpg",
  );
});
