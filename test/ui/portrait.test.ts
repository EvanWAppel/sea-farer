import { isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREEN, INN } from "../../src/content/seas/greenwood";
import { PEOPLE_WORDS } from "../../src/content/ur-people";
import { embark } from "../../src/sim/game";
import { portraitUrl } from "../../src/ui/portrait";
import { Exchange, Portrait } from "../../src/ui/Welcome";

vi.mock("../../src/ui/scrolls", () => ({ useScrolls: () => ({ current: null }) }));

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
