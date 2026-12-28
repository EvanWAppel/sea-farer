import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { afterOf, cameLines, cardOf } from "../../src/app/tales";
import { LANDMARK_IDS, LANDMARKS, TALE_WORDS, TALES } from "../../src/content/tales";
import { newGame } from "../../src/sim/game";
import type { Came } from "../../src/sim/state";
import { anchorBy } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";

const FRAME = 1000 / 60;
const NOTHING: Came = {
  goods: {},
  left: {},
  unberthed: 0,
  coin: 0,
  hull: 0,
  rig: 0,
  hands: 0,
  view: {},
  loyalty: 0,
};

/** At anchor by the stairs, with the clock running. */
function arrived() {
  const game = newGame("app tales");
  const island = emptyIslands(game).at(-3);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
  game.world.landmarks = [{ id: "stairs", island: island.id, told: false }];
  const session = new Session(game);
  for (let i = 0; i < 120; i++) session.frame(FRAME);
  return { game, session };
}

describe("a card on the page", () => {
  it("says what each choice costs, the chances, and only the gifts it lets on about", () => {
    const game = newGame("app tales");
    Object.assign(game, { coin: 0 });
    game.ship.hold.planks = 8;
    const [toll, build] = cardOf(game, "bridge").choices;
    expect(toll).toMatchObject({ can: false });
    expect(toll?.about).toBe(
      [TALE_WORDS.costs("30 coin"), TALE_WORDS.short, TALE_WORDS.chance(30)].join(" "),
    );
    expect(build).toMatchObject({ can: true, about: TALE_WORDS.costs("8 planks") });
    expect(cardOf(game, "loom").choices[0]?.about).toBe(TALE_WORDS.gives("10 canvas"));
  });

  it.each(LANDMARK_IDS)("%s can be drawn up, with a way out", (id) => {
    const card = cardOf(newGame("app tales"), id);
    expect(card).toMatchObject({ title: LANDMARKS[id].title, note: LANDMARKS[id].note });
    const out = card.choices[card.out ?? -1];
    // There is no second time, and the way out says so.
    expect(out).toMatchObject({ about: TALE_WORDS.once, can: true });
    TALES[id].choices.forEach(
      ({ costs, promised, or }: (typeof TALES)[typeof id]["choices"][number], i) => {
        // Whatever is said about a choice is about something, and the other way round.
        const isOut = i === card.out;
        expect(card.choices[i]?.about !== "").toBe(Boolean(costs || promised || or || isOut));
        expect(card.choices[i]?.about).not.toMatch(/undefined|NaN| {2}|Gives \./);
      },
    );
  });

  it("says what came of it, a line for each thing", () => {
    expect(cameLines(NOTHING)).toEqual([]);
    const lines = cameLines({
      ...NOTHING,
      goods: { ore: 3, glow: -2 },
      left: { ore: 4 },
      unberthed: 1,
      coin: -5,
      hands: 2,
      hull: -4,
      rig: 6,
      view: { all: 2, bureau: -3 },
      loyalty: 1,
      gadget: null,
      trade: null,
      charts: 1,
    });
    expect(lines).toHaveLength(12);
    expect(lines[0]).toBe(TALE_WORDS.got("3 ore and 2 hands"));
    expect(lines[1]).toBe(TALE_WORDS.lost("2 glow and 5 coin"));
    expect(lines).toContain(TALE_WORDS.hull.down);
    expect(lines).toContain(TALE_WORDS.rig.up);
    expect(lines).toContain(TALE_WORDS.view.up(TALE_WORDS.everybody));
    expect(lines).toContain(TALE_WORDS.left("4 ore"));
    expect(lines).toContain(TALE_WORDS.charts(1));
  });
});

describe("a session with a card up", () => {
  it("stops the clock until the card has been answered, read and put away", () => {
    const { game, session } = arrived();
    expect(session.card).toBe("stairs");
    const { tick } = game;
    const wait = () => {
      for (let i = 0; i < 60; i++) session.frame(FRAME);
    };
    wait();
    expect(game.tick).toBe(tick);
    session.order({ type: "choose", choice: 0 });
    expect(session.card).toBe("stairs");
    expect(session.told && afterOf(session.told)).toBe(TALES.stairs.choices[0]?.after);
    wait();
    expect(game.tick).toBe(tick);
    session.closeCard();
    expect(session.card).toBeNull();
    wait();
    expect(game.tick).toBeGreaterThan(tick);
    expect(session.card).toBeNull();
  });

  it("goes back to normal speed, as for anything that needs an answer", () => {
    const { game, session } = arrived();
    session.order({ type: "choose", choice: 2 });
    session.closeCard();
    session.speed = 4;
    game.world.landmarks.forEach((l) => {
      l.told = false;
    });
    for (let i = 0; i < 60; i++) session.frame(FRAME);
    expect([session.card, session.speed]).toEqual(["stairs", 1]);
  });

  it("says why a choice can't be made on the card, not behind it", () => {
    const { game, session } = arrived();
    session.notices = [];
    Object.assign(game.world.landmarks[0] ?? {}, { id: "bridge" });
    game.tale = { id: "bridge" };
    Object.assign(game, { coin: 0 });
    session.order({ type: "choose", choice: 0 });
    expect(session.aside).toEqual(expect.any(String));
    expect(session.notices).toEqual([]);
    expect(session.card).toBe("bridge");
  });
});
