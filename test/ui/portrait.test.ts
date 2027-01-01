import { isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREEN, INN } from "../../src/content/seas/greenwood";
import { PEOPLE_WORDS } from "../../src/content/ur-people";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { Conversation } from "../../src/ui/Conversation";
import { portraitUrl } from "../../src/ui/portrait";
import { Exchange, Portrait } from "../../src/ui/Welcome";
import { visitIsland } from "../helpers/warlords";

vi.mock("../../src/ui/scrolls", () => ({ useScrolls: () => ({ current: null }) }));
vi.mock("preact/hooks", async (original) => ({
  ...(await original<typeof import("preact/hooks")>()),
  useRef: (current: unknown) => ({ current }),
  useLayoutEffect: vi.fn(),
}));

function pageAt(name: string) {
  const game = embark("conversation portraits");
  const island = visitIsland(game, name);
  game.memory.active = { scene: "ashore", turn: 0, choice: null };
  function page() {
    const section = Conversation({ game, order: vi.fn() }).props.children;
    const exchange = section.props.children;
    expect(exchange.type).toBe(Exchange);
    return exchange.props as Parameters<typeof Exchange>[0];
  }
  return { game, island, page };
}

it.each([
  ["Composure", "Not Amused", "public", "Pip", "not-amused/pip"],
  ["Redeemable", "Up to the Hilt", "doors", "Jiro", "up-to-the-hilt/jiro"],
] as const)(
  "shows the question and reply at %s with the same speaker and no mood",
  (place, sea, result, label, file) => {
    const { game, island, page } = pageAt(place);
    game.claims.conflicts.push({ island: island.id, result });
    game.seas[sea] = { ...blankSea(), settled: game.tick };
    for (const choice of [null, 0]) {
      game.memory.active = { scene: "aboard", choice, turn: choice === null ? 0 : 1 };
      expect(page()).toMatchObject({
        label,
        mood: null,
        person: { portrait: `contacts/${file}.jpg`, description: expect.stringContaining(label) },
      });
    }
  },
);

it("shows Ebba when she speaks for Highwater while Skathe is away", () => {
  const { game, page } = pageAt("Highwater");
  game.seas["Blue Murder"] = {
    ...blankSea(),
    arrived: true,
    seen: true,
    pressed: true,
    settled: game.tick,
  };
  expect(page()).toMatchObject({
    label: "Ebba",
    mood: null,
    person: {
      portrait: "contacts/blue-murder/ebba.jpg",
      description: expect.stringContaining("Ebba"),
    },
  });
});

it.each([
  ["Lintel", "On the quay", "small-hours/quay", "Mr. Switch"],
  ["Upstanding", "The army", "blue-murder/skathe", "Queen Skathe"],
])(
  "keeps the opening's label at %s and gives it a picture without a mood",
  (place, label, file, subject) => {
    const { page } = pageAt(place);
    expect(page()).toMatchObject({
      label,
      mood: null,
      person: { portrait: `contacts/${file}.jpg`, description: expect.stringContaining(subject) },
    });
  },
);

it("still shows the harbour official's page without borrowing Magda's portrait", () => {
  const { page } = pageAt("Between");
  expect(page()).toMatchObject({ label: "The harbour official", person: undefined, mood: null });
});

it("keeps a registered speaker's own mood on another island", () => {
  const { game, page } = pageAt(INN);
  const home = game.world.islands.find((i) => i.name === "Porchlight");
  if (!home) throw Error("missing Porchlight");
  game.claims.forced.push(home.id);
  expect(page()).toMatchObject({
    label: "Gary",
    mood: "wary",
    person: { portrait: "contacts/gary.jpg", hurt: true },
  });
});

it("loads Clara from the game edition, even when a shared library serves the page", () => {
  expect(portraitUrl(CLARA, "/", "http://localhost:5173/src/ui/portrait.ts")).toBe(
    "http://localhost:5173/contacts/clara.jpg",
  );
  expect(portraitUrl(CLARA, "/edition-a/", "http://localhost:4173/edition-a/assets/app.js")).toBe(
    "http://localhost:4173/edition-a/contacts/clara.jpg",
  );
});

it("finds the speaker even when the heron is minding Temmet’s shop", () => {
  const game = embark("back room");
  const qarit = game.world.islands.find((i) => i.name === "Qarit");
  if (!qarit) throw Error("missing Qarit");
  game.claims.conflicts.push({ island: qarit.id, result: "kept" });
  game.memory.replied = true;
  game.claims.forced.push(qarit.id);
  expect(contactOn(game, qarit.id)?.portrait).toBe("");
  expect(faceForSpeaker(game, "Temmet")).toMatchObject({
    person: { portrait: "contacts/temmet.jpg", hurt: true },
    mood: "wary",
  });
  for (const speaker of [PEOPLE_WORDS.step, PEOPLE_WORDS.clara])
    expect(faceForSpeaker(game, speaker)?.person).toEqual(CLARA);
  for (const speaker of [PEOPLE_WORDS.ilku, PEOPLE_WORDS.cook, PEOPLE_WORDS.heron])
    expect(faceForSpeaker(game, speaker)).toBeNull();
});

it("keeps the same picture when a visitor speaks again outside a claim", () => {
  const game = embark("returning speakers");
  for (const [speaker, path] of [
    ["The snail", "much-obliged/snail"],
    ["Ermengard", "much-obliged/ermengard"],
    ["shit", "asylum/shit"],
  ] as const)
    expect(faceForSpeaker(game, speaker)).toMatchObject({
      person: { portrait: `contacts/${path}.jpg` },
      mood: null,
    });
});

it("uses the island’s own face and reception for each returning contact", () => {
  const game = embark("second conversation");
  for (const person of CONTACTS) {
    expect(faceForSpeaker(game, person.name)).toMatchObject({
      person: { name: person.name, portrait: person.portrait },
      mood: "neutral",
    });
  }
});

it.each([
  ["mulch", INN, GREEN.mulch, "mulch"],
  ["skelly", INN, GREEN.skelly, "skelly"],
  ["skelly", "Porchlight", GREEN.bear, "gary"],
  ["skelly", "Inseam", GREEN.trousers, "slacks"],
])("keeps the portrait after %s changes the name at %s", (result, island, name, file) => {
  const game = embark("motel");
  const inn = game.world.islands.find((i) => i.name === INN);
  const land = game.world.islands.find((i) => i.name === island);
  if (!inn || !land) throw Error("missing island");
  game.claims.conflicts.push({ island: inn.id, result });
  const person = contactOn(game, land.id);
  if (!person) throw Error("missing contact");
  expect(person.name).toBe(name);
  expect(person.line).toBeTruthy();
  for (const mood of ["wary", "warm"] as const) {
    const img = Portrait({ person, mood }).props.children;
    if (!isValidElement(img)) throw Error("missing portrait");
    expect(img.props).toMatchObject({
      alt: person.description,
      src: expect.stringContaining(`contacts/${file}.jpg`),
    });
  }
});

it("keeps words and answers together beside one portrait, and omits missing art", () => {
  const children = ["story", "answer"];
  for (const portrait of [CLARA.portrait, ""]) {
    const exchange = Exchange({ person: { ...CLARA, portrait }, mood: "neutral", children });
    const parts = toChildArray(exchange.props.children).filter(isValidElement);
    const plate = parts.find((part) => part.type === "figure");
    const faces = toChildArray(plate?.props.children).filter(isValidElement);
    expect(faces.filter((part) => part.type === Portrait)).toHaveLength(portrait ? 1 : 0);
    expect(parts.find((part) => part.type === "div")?.props.children).toEqual(children);
  }
});
