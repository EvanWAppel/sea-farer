import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SEA_CLAIMS, type Step, speechTurns } from "../../src/content/claiming";
import { AFTER_FIRE, UR_CONTACTS } from "../../src/content/ur-gamesh";
import { ASKS, ROPE, TEMMET } from "../../src/content/ur-people";
import { FIRE_LOG, LANDING, RITES, STORY } from "../../src/content/ur-story";

const entry = readFileSync("docs/backlog/saying-more.md", "utf8");
const replacements = [...entry.matchAll(/^\| (.+?) \| "(.+?)" \| "(.+?)" \|$/gm)];
const script = readFileSync("docs/ur-gamesh-words.md", "utf8").split("\n");

function spoken(card: Step): string[] {
  return [
    ...(card.turns ?? [card.text]),
    ...(card.more ? [card.more] : []),
    ...card.choices.flatMap((a) => a.after ?? []),
    ...(card.elsewhere ?? []).flatMap(spoken),
  ];
}
const lines = [
  ...(STORY.conflict ? spoken(STORY.conflict) : []),
  ...STORY.problems.flatMap((p) => p.steps.flatMap((s) => ("aboard" in s ? [] : spoken(s)))),
];

it("checks the whole replacement table", () => {
  expect(replacements).toHaveLength(17);
});

it("keeps Evan's two lines", () => {
  expect(AFTER_FIRE).toBe(
    "You should have seen your face when they started to drag you to the altar!",
  );
  expect(LANDING.altar.choices[0].says).toBe("Burn the fucker to the ground!");
});

it.each(UR_CONTACTS)("keeps $name's greetings after the fire and both endings", (person) => {
  expect(script).toContain(`- **First fire here** · ${person.afterFire}`);
  expect(script).toContain(`- **Burned** · ${person.burned}`);
  expect(script).toContain(`- **Kept** · ${person.kept}`);
});

it.each(Object.entries(ASKS))(
  "keeps %s's request and records each turn in the script",
  (name, ask) => {
    const turns = STORY.problems.map((p) => p.steps[0].turns);
    expect(turns).toContainEqual(ask);
    for (const line of speechTurns(ask)) expect(script).toContain(`- **${name}** · ${line}`);
  },
);

// Some old lines survive as part of the new one. Compare whole speeches.
it.each(replacements.map(([, who, before, after]) => ({ who, before, after })))(
  "$who",
  ({ before, after }) => {
    expect(lines).toContain(after);
    expect(lines).not.toContain(before);
    expect(script.some((line) => line.endsWith(` · ${after}`))).toBe(true);
    expect(script.some((line) => line.endsWith(` · ${before}`))).toBe(false);
  },
);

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
