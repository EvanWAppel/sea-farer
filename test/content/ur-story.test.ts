import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { AFTER_FIRE, UR_CONTACTS } from "../../src/content/ur-gamesh";
import * as PEOPLE from "../../src/content/ur-people";
import { PEOPLE_WORDS, ROPE, TEMMET } from "../../src/content/ur-people";
import {
  COURTESY,
  FIRE_LOG,
  LANDING,
  RITES,
  SEA_PERKS,
  STORY,
  VOICES,
} from "../../src/content/ur-story";

const script = readFileSync("docs/ur-gamesh-words.md", "utf8");

/** Every sentence a player can read, without paths, labels for screen readers or item names. */
function prose(value: unknown, key = ""): string[] {
  if (typeof value === "string")
    return ["portrait", "path", "description", "sea", "name"].includes(key) || !value.includes(" ")
      ? []
      : value.split(/\n|\t|\[character name\]/).filter((part) => part.includes(" "));
  if (typeof value === "function") return prose(value("I wanted the sea."));
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => prose(v, Array.isArray(value) ? key : k));
}

it("keeps Evan's two lines", () => {
  expect(AFTER_FIRE).toBe(
    "You should have seen your face when they started to drag you to the altar!",
  );
  expect(LANDING.altar.choices[0].says).toBe("Burn the fucker to the ground!");
});

it("has every line of the sea on the page for reading without playing", () => {
  const { sat, reason, rope, stores, skiff, truth } = PEOPLE_WORDS;
  const spoken = [LANDING, RITES, STORY, COURTESY, VOICES, SEA_PERKS, { sat, reason, rope }];
  spoken.push({ stores, skiff, truth });
  const { PEOPLE_TIME: _time, PEOPLE_WORDS: _words, ...people } = PEOPLE;
  const hellos = UR_CONTACTS.map(({ greeting, wary, warm, afterFire, burned, kept }) => [
    ...[greeting, wary, warm, afterFire, burned, kept],
  ]);
  const lines = prose([spoken, people, hellos]);
  expect(lines.length).toBeGreaterThan(300);
  expect(lines.filter((line) => !script.includes(line))).toEqual([]);
});

it("checks every outcome picture against the public files", () => {
  const paths = new Set<string>();
  function visit(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("picture" in value && typeof value.picture === "object" && value.picture) {
      const { path, description } = value.picture as { path: string; description: string };
      expect(description.trim()).not.toBe("");
      paths.add(path);
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit([LANDING, RITES, SEA_CLAIMS, ROPE, TEMMET]);
  expect(paths).toContain("contacts/temple-fire.jpg");
  for (const path of paths) expect(readFileSync(`public/${path}`).length).toBeGreaterThan(0);
});

it.each([
  ["Kick over a brazier", LANDING.welcome.choices[0], "contacts/temple-fire.jpg"],
  ["Burn the fucker to the ground!", LANDING.altar.choices[0], "contacts/temple-fire.jpg"],
  ["Burn every temple", RITES.offer.choices[1], "outcomes/ur-gamesh/open-doors.jpg"],
] as const)("keeps the crew's account and shows the fire after %s", (says, choice, path) => {
  expect(choice).toMatchObject({
    says,
    after: expect.stringContaining(FIRE_LOG),
    unseen: true,
    picture: { path },
  });
});

it.each([
  ["Pass round cups for the last of it", "outcomes/ur-gamesh/shoe.jpg"],
  ["Offer him a pint and haul him up", "outcomes/ur-gamesh/pint.jpg"],
  ["Take Pirrig aboard and sail out past the Gatherers", "outcomes/ur-gamesh/barrel.jpg"],
  ["Travellers", "outcomes/ur-gamesh/travellers.jpg"],
  ["My prisoners from fights", "outcomes/ur-gamesh/prisoners.jpg"],
])("shows the result of %s on its reply", (label, path) => {
  const choices = [RITES.victims, ...STORY.problems.flatMap((problem) => problem.steps)].flatMap(
    (step) => ("aboard" in step ? [] : step.choices),
  );
  const choice = choices.find((choice) => choice.says === label);
  expect(choice).toMatchObject({ after: expect.any(String), picture: { path } });
});

it.each([
  ["I'll pick him. There's a berth.", TEMMET.answers[0], "outcomes/ur-gamesh/immer.jpg"],
  ["He stays.", ROPE.answers[0], "outcomes/ur-gamesh/rope.jpg"],
] as const)("shows the result of %s on its reply", (label, answer, path) => {
  expect(answer).toMatchObject({ label, reply: [expect.any(String)], picture: { path } });
});
