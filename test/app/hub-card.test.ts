import { describe, expect, it } from "vitest";
import { edgeHere } from "../../src/app/edge";
import { hubCard, hubReport, openingOf, seeAbout } from "../../src/app/hub";
import { shortOf } from "../../src/app/powers";
import { inside } from "../../src/content/empire-words";
import { ANSWER_IDS, ANSWERS, CONTEST, WIN } from "../../src/content/hub";
import { AT_WORKS, BELOW, HUB_BARS, HUB_CARD, OPENING } from "../../src/content/hub-words";
import { HUB } from "../../src/content/names";
import { POWER_IDS } from "../../src/content/powers";
import { REFUSED } from "../../src/content/text";
import { obey } from "../../src/sim/game";
import { hubIsland } from "../../src/sim/hub";
import { type Game, ticksIn } from "../../src/sim/state";
import { agreed } from "../helpers/dealings";
import { hubGame, settleBy } from "../helpers/hub";

const cardOf = (game: Game) => {
  const card = hubCard(game);
  if (!card) throw new Error("no card");
  return card;
};
const all = (game: Game) => {
  const { name, about, now, go } = cardOf(game);
  return [name, about, ...now, go?.says ?? "", go?.bar ?? ""].join(" ");
};

describe("the card for the island in the middle", () => {
  it("is only there beside it", () => {
    const game = hubGame();
    expect(cardOf(game).name).toBe(HUB.island);
    game.ship.x += 4000;
    expect(hubCard(game)).toBeNull();
    expect(edgeHere(game)).toBeNull();
  });

  it("while it is shut, says so and what opens it, and nothing of what is below", () => {
    const game = hubGame(1, { stage: "sealed" });
    const card = cardOf(game);
    expect(card.about).toMatch(/shut/);
    const { held } = hubReport(game).regions;
    expect(card.now).toEqual([HUB_CARD.regions(WIN.regions, 23, held)]);
    expect(card.now[0]).toContain(`${WIN.regions} of the 23`);
    expect(card).toMatchObject({ go: null, anchor: false });
    expect(all(game)).not.toMatch(/machine|down|fight|wait|below|ship/i);
    expect(seeAbout(game)).toEqual({ opens: null, says: REFUSED.sealed });
  });

  it("once open, says who waits, how many and how strong, and the way down", () => {
    const game = hubGame(1);
    const { below } = hubReport(game);
    const card = cardOf(game);
    expect(card.now).toEqual([below?.who, `${below?.looks}.`]);
    expect(card.go).toEqual({ opens: "below", says: HUB_CARD.down, bar: null });
    expect(seeAbout(game)).toEqual({ opens: "below", says: null });
    expect(below?.joins).toContain("would be with you");
    expect(hubReport(hubGame()).below?.joins).toBeNull();
    // What the looks of the machine's don't tell is told here too, before the way down.
    expect(cardOf(hubGame(0, { cleared: true })).now).toContain(BELOW.built);
  });

  it.each(POWER_IDS)("calls %s by its name in proper sentences", (id) => {
    const who = shortOf(id);
    const many = who.endsWith("Unmoored") || who.endsWith("Attendants");
    expect(BELOW.rivals(who, 2)).toMatch(many ? /^The .* have 2 ships/ : /^The .* has 2 ships/);
    expect(AT_WORKS.rivals(who)).toMatch(many ? /^The .* have sent their/ : /^The .* has sent its/);
  });

  it("asks for the anchor before anything else that is in the way", () => {
    const game = hubGame();
    game.ship.anchored = false;
    expect(cardOf(game)).toMatchObject({ anchor: true, go: null });
    expect(seeAbout(game)).toEqual({ opens: null, says: HUB_BARS["go-down"]["too-far"] });
    // Which holds there.
    expect(obey(game, { type: "anchor", down: true })).toEqual([]);
    expect(cardOf(game).anchor).toBe(false);
  });

  it("says why not, and for how long it is shut", () => {
    const game = hubGame();
    game.ship.gear = [];
    expect(cardOf(game).go?.bar).toBe(HUB_BARS["go-down"].unarmed);
    game.ship.gear = ["muskets"];
    obey(game, { type: "go-down" });
    settleBy(game, "fled");
    const { bar } = cardOf(game).go ?? {};
    expect(bar).toBe(HUB_CARD.shut(`${CONTEST.reseals} days`));
    expect(seeAbout(game)).toEqual({ opens: null, says: bar });
    expect(cardOf(game).about).toBe(HUB_CARD.about.closed);
    game.tick += ticksIn(CONTEST.reseals - 0.5);
    expect(cardOf(game).go?.bar).toBe(HUB_CARD.shut("12 hours"));
    game.tick += ticksIn(0.5);
    // Whoever ran has to anchor again first.
    expect(cardOf(game)).toMatchObject({ anchor: true, go: null });
    game.ship.anchored = true;
    expect(cardOf(game).go?.bar).toBeNull();
    expect(cardOf(game).about).toBe(HUB_CARD.about.open);
  });

  it("says that whoever came first has gone, and only if somebody did", () => {
    const game = hubGame(0, { cleared: true });
    expect(cardOf(game).now[0]).toBe(HUB_CARD.gone);
    expect(all(game)).toMatch(/machine/i);
    const alone = hubGame();
    for (const id of POWER_IDS) agreed(alone, id, { kind: "pact" });
    expect(all(alone)).not.toContain(HUB_CARD.gone);
  });

  it.each(ANSWER_IDS)("once settled, says it was told to %s and what that does", (answer) => {
    const game = hubGame(0, { stage: "asking" });
    obey(game, { type: "answer-machine", answer });
    const card = cardOf(game);
    const { does } = hubReport(game).settled ?? {};
    expect(card.now).toEqual([HUB_CARD.told(ANSWERS[answer].name), does]);
    expect(card.go).toEqual({ opens: "epilogue", says: HUB_CARD.again, bar: null });
    // Reading it again needs no anchor.
    game.ship.anchored = false;
    expect(cardOf(game).anchor).toBe(false);
    expect(seeAbout(game)).toEqual({ opens: "epilogue", says: null });
    game.ship.x += 4000;
    expect(seeAbout(game)).toEqual({ opens: null, says: HUB_CARD.nothing });
  });
});

describe("the news that it is open", () => {
  it("says where it is from here, and who minds", () => {
    const game = hubGame();
    const { x, y } = hubIsland(game);
    Object.assign(game.ship, { x: x + 9000, y });
    const { where, minds, island } = openingOf(game);
    expect(island).toBe(hubIsland(game).id);
    expect(where).toContain(inside(HUB.island));
    expect(where).toContain("to the west");
    Object.assign(game.ship, { x, y: y - 9000 });
    expect(openingOf(game).where).toContain("to the south");
    Object.assign(game.ship, hubGame().ship);
    expect(openingOf(game).where).toContain(OPENING.beside);
    expect(minds).toContain("the Bureau, the Company, the Unmoored and the Attendants".slice(3));
    expect(minds).toContain(`${-CONTEST.alarm} points`);
  });

  it("leaves out whoever has nothing against it, or is gone", () => {
    const game = hubGame();
    agreed(game, "bureau", { kind: "pact" });
    game.domains = game.domains.filter((d) => d.by !== "salvage");
    const { minds } = openingOf(game);
    expect(minds).not.toMatch(/Bureau|Company/);
    expect(minds).toMatch(/Unmoored and the Attendants/);
    for (const id of POWER_IDS) agreed(game, id, { kind: "pact" });
    expect(openingOf(game).minds).toBe(OPENING.nobody);
  });
});
