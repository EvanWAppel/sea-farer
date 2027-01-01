import { isValidElement } from "preact";
import { expect, it } from "vitest";
import { contactOn, moodOn } from "../../src/app/contact";
import { canLand } from "../../src/app/empire";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { embark } from "../../src/sim/game";
import { portOn, takeIsland } from "../../src/sim/holdings";
import { islandById } from "../../src/sim/world";
import { Portrait } from "../../src/ui/Welcome";
import { anchorBy } from "../helpers/game";

it("finds the right local face at home and at the sixteen other named islands", () => {
  const game = embark("visitors");
  expect(contactOn(game, game.home)?.name).toBe(CLARA.name);
  for (const contact of CONTACTS) {
    const island = game.world.islands.find((i) => i.name === contact.island);
    if (!island) throw Error(contact.island);
    expect(contactOn(game, island.id)?.name).toBe(contact.name);
  }
  islandById(game.world, game.home).name = "Elsewhere";
  expect(contactOn(game, game.home)).toBeNull();
});

it("uses local goodwill, then settlement stability where there is no market, and a warm home", () => {
  const game = embark("moods");
  expect(moodOn(game, game.home)).toBe("warm");
  const port = game.world.islands.find((i) => i.name === "Birch Landing");
  const mine = game.world.islands.find((i) => i.name === "Lignite Mountain");
  if (!port || !mine) throw Error("missing contacts");
  const market = portOn(game, port.id);
  if (!market) throw Error("missing harbour");
  expect(moodOn(game, port.id)).toBe("neutral");
  market.goodwill = -20;
  expect(moodOn(game, port.id)).toBe("wary");
  market.goodwill = 70;
  expect(moodOn(game, port.id)).toBe("warm");
  expect(moodOn(game, mine.id)).toBe("neutral");
  takeIsland(game, mine.id, "outpost");
  const held = game.holdings.at(-1);
  if (!held) throw Error("missing mine");
  for (const [score, mood] of [
    [30, "wary"],
    [55, "neutral"],
    [80, "warm"],
  ] as const) {
    held.stability = score;
    expect(moodOn(game, mine.id)).toBe(mood);
  }
});

it("switches Beth’s face and accessible name while keeping her original neutral portrait", () => {
  const person = CONTACTS.find((c) => c.name === "Beth");
  if (!person) throw Error("Missing Beth");
  const picture = (mood: "neutral" | "warm" | "wary") => {
    const node = Portrait({ person, mood }).props.children;
    if (!isValidElement(node) || node.type !== "img") throw Error("Missing portrait");
    return node.props;
  };
  expect(picture("neutral")).toMatchObject({
    alt: person.description,
    src: expect.stringContaining(person.portrait),
  });
  expect(picture("wary")).toMatchObject({
    alt: "Beth · Wary",
    src: expect.stringContaining("expressions-1.jpg"),
    style: { transform: "translate(-25%, 0%)" },
  });
  expect(picture("warm")).toMatchObject({
    alt: "Beth · Warm",
    style: { transform: "translate(-25%, -50%)" },
  });
});

it("lets a stranger go ashore at every Ur-Gamesh island without claiming it", () => {
  const game = embark("visits");
  const sea = game.world.regions.find((r) => r.name === "Ur-Gamesh");
  const islands = game.world.islands.filter((i) => i.region === sea?.id);
  expect(islands).toHaveLength(9);
  for (const island of islands) {
    anchorBy(game, island);
    expect(canLand(game), island.name).toBe(true);
    game.ship.anchored = false;
    expect(canLand(game)).toBe(false);
  }
});

it("crops the last warm face of a three-column sheet", () => {
  const person = CONTACTS.find((c) => c.name === "Sister Belet");
  if (!person) throw Error("missing sister");
  const img = Portrait({ person, mood: "warm" }).props.children;
  if (!isValidElement(img) || img.type !== "img") throw Error("missing portrait");
  expect(img.props).toMatchObject({
    src: expect.stringContaining("expressions-5.jpg"),
    style: { width: "300%", transform: `translate(${-200 / 3}%, -50%)` },
  });
});
