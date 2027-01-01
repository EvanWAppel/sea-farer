import { isValidElement, toChildArray } from "preact";
import { expect, it } from "vitest";
import { speechTurns } from "../../src/content/claiming";
import { spoken } from "../../src/content/dialogue";
import { locals } from "../../src/content/seas/blue-murder-words";
import { GREEN, greenwood } from "../../src/content/seas/greenwood";
import { labels } from "../../src/content/seas/neighbours";
import { narration } from "../../src/ui/inherent-vice";

it("keeps signs and old saves intact and sets each name before its own words", () => {
  expect(narration(GREEN.sign)).toBe("Twisted Pines Inn · FREE FRUNKLE");
  expect(narration("Mulch · Old words")).toBe("Mulch · Old words");
  const lines = toChildArray(narration(greenwood.contacts[0]?.greeting ?? ""));
  expect(lines).toHaveLength(2);
  for (const [i, name] of ["Mulch", "Skelly"].entries()) {
    const line = lines[i];
    if (!isValidElement(line)) throw Error("missing line");
    expect(line).toMatchObject({ type: "span", props: { class: "story-line" } });
    const [who] = toChildArray(line.props.children);
    expect(who).toMatchObject({ type: "strong", props: { children: name } });
  }
  expect(toChildArray(narration(GREEN.search))).toHaveLength(3);
});

it("keeps a named exchange on one turn without joining the speakers", () => {
  const page = [spoken("One", "First."), spoken("Two", "Second."), "A sign · 20 coin"].join("\n");
  expect(speechTurns([page])).toEqual([page]);
  expect(toChildArray(narration(speechTurns([page])[0] ?? ""))).toHaveLength(3);
});

it("keeps the three unnamed voices on Thrice apart", () => {
  const greeting = locals.find((c) => c.island === "Thrice")?.greeting ?? "";
  expect(toChildArray(narration(greeting))).toHaveLength(3);
});

it("keeps a guest's accusation distinct from a ledger entry", () => {
  expect(labels.guest("Orla", labels.bought)).toBe(spoken("Orla", "You bought my island."));
});

it("leans on a starred word and never prints the stars", () => {
  const [before, word, after] = toChildArray(narration("No fucking *call* for them!"));
  expect([before, after]).toEqual(["No fucking ", " for them!"]);
  expect(word).toMatchObject({ type: "em", props: { children: "call" } });
});
