import { expect, it } from "vitest";
import { contactOn, faceForSpeaker, moodOn } from "../../src/app/contact";
import { boatLog } from "../../src/app/flotilla";
import { needsLevel } from "../../src/content/levels";
import { greetingFor } from "../../src/content/reception";
import { startBattle } from "../../src/sim/battle";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { dayOf, embark, embarkInSea, type Game, handlingOf, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { frunkle } from "../../src/sim/seas/admiral";
import { encounter } from "../../src/sim/seas/mai-tai-town";
import { plinth } from "../../src/sim/seas/reasonable";
import { weatherAt } from "../../src/sim/sky";
import { ticksIn } from "../../src/sim/state";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, atSea, conversation } from "../../src/sim/ur-people";
import { addBoat } from "../helpers/battle";
import { anchorBy, clearTheSky } from "../helpers/game";
import { END, order, over, post, spoils } from "../helpers/stakes";
import { invite } from "../helpers/warlords";

const sea = "Mai Tai Town";
const region = embark("turnwise").region + 2;
function start(seed = "town") {
  return embarkInSea(seed, region);
}
function islands(g: Game) {
  return g.world.islands.filter((i) => i.region === region);
}
function shore(g: Game, name: string) {
  const land = g.world.islands.find((i) => i.name === name);
  if (!land) throw Error(name);
  anchorBy(g, land);
  g.region = land.region;
  return land.id;
}
const load = (g: Game) => parseSave(writeSave(g), g.testing);
function read(g: Game, scene: ReturnType<typeof atLanding>, choice?: number) {
  if (!scene) throw Error("no speech");
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines = [];
  while (g.memory.active) {
    const page = conversation(g);
    if (!page) throw Error("missing page");
    lines.push(page.text);
    expect(page.text.split(/\s+/).length).toBeLessThanOrEqual(62);
    expect(
      obey(g, {
        type: "conversation",
        scene: "next",
        ...(page.answers.length ? { choice: choice ?? 0 } : {}),
      }),
    ).toEqual([]);
  }
  return lines.join(" ");
}
function answer(g: Game, pattern: RegExp) {
  const card = claimCards(g).find((c) => c.card.choices.some((a) => pattern.test(a.says)));
  if (!card) throw Error(`Missing ${pattern}`);
  const {
    island,
    step,
    card: { choices, turns },
  } = card;
  if (turns && !g.claims.reply)
    for (let i = (g.memory.read?.turn ?? -1) + 1; i < turns.length; i++)
      expect(obey(g, { type: "conversation", scene: "read", island, choice: i })).toEqual([]);
  const choice = choices.findIndex((a) => pattern.test(a.says));
  const go = () => obey(g, { type: "respond", step, island, choice });
  const events = go();
  if (g.claims.reply) {
    expect(load(g).claims.reply).toEqual(g.claims.reply);
    events.push(...go());
  }
  expect(events).not.toContainEqual(expect.objectContaining({ type: "refused" }));
  return events;
}
function collect(g: Game, how: "agreement" | "force" = "agreement") {
  for (const i of islands(g))
    if (i.name !== "Last Call" && !holdingOn(g, i.id)) takeIsland(g, i.id, how);
}
function end(g: Game, serve: boolean) {
  collect(g);
  shore(g, "Last Call");
  answer(g, /Mix/);
  answer(g, serve ? /Serve/ : /Pour/);
}
it("shows the open vat, each fate of the drink and the admiral's reply", () => {
  const g = start();
  const picture = (name: string) =>
    expect.objectContaining({
      path: `outcomes/mai-tai-town/${name}.jpg`,
      description: expect.stringMatching(/\S/),
    });
  function check(label: string, name: string) {
    const choices = claimCards(g).flatMap((c) => c.card.choices);
    expect(choices.find((a) => a.says === label)).toMatchObject({
      after: expect.stringMatching(/\S/),
      picture: picture(name),
    });
  }
  shore(g, "Proof");
  check("Free Frunkle", "frunkle");
  collect(g);
  shore(g, "Last Call");
  answer(g, /Mix/);
  check("Serve it", "served");
  check("Pour it out and say it needs something", "poured");
  check("DRINK IT MYSELF", "shaker");
  answer(g, /Pour/);
  const town = g.seas[sea];
  if (!town) throw Error("missing resort");
  town.left = true;
  town.facts.secondDrink = true;
  g.region = region + 1;
  expect(encounter(g)?.answers).toMatchObject([
    { label: "Fight", reply: [] },
    { label: "Give her the drink", picture: picture("even") },
  ]);
});
it("keeps both seas' landmarks, choices and perks in one voyage", () => {
  const g = start();
  const uulen = shore(g, "Uulen");
  const beach = shore(g, "Lost Flip-Flop");
  expect(g.world.landmarks.filter((l) => l.island === uulen).map((l) => l.id)).toEqual(["model"]);
  expect(g.world.landmarks.filter((l) => l.island === beach).map((l) => l.id)).toEqual([
    "daylight",
  ]);
  end(g, true);
  const ordan = shore(g, "Ordan");
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== ordan) takeIsland(g, i.id, "agreement");
  const tena = g.seas.Tena;
  if (!tena) throw Error("missing Tena");
  tena.facts.victory = true;
  answer(g, /Inherit the mandate/);
  const back = load(g);
  expect(
    perksOf(back)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Heir of Tengis", "Last Orders"]);
  const coin = back.coin;
  back.tick = ticksIn(1);
  passClaims(back);
  expect(back.coin - coin).toBe(2);
});

it("starts two seas turnwise with nine named islands, including the hotel market", () => {
  const g = start();
  expect(g.world.regions[region]).toMatchObject({ name: sea, difficulty: 2 });
  expect(
    islands(g)
      .map((i) => i.name)
      .sort(),
  ).toEqual(
    [
      "Last Call",
      "Lost Flip-Flop",
      "Checkout",
      "Little Umbrella",
      "Proof",
      "Sour Point",
      "Almond Joyless",
      "Encore",
      "Lounger",
    ].sort(),
  );
  expect(g.world.ports.some((p) => p.island === shore(g, "Checkout"))).toBe(true);
  expect(g.world.landmarks.find((l) => l.id === "daylight")?.island).toBe(
    shore(g, "Lost Flip-Flop"),
  );
  for (const i of islands(g))
    expect(contactOn(g, i.id)?.portrait).toMatch(/^contacts\/mai-tai-town\/[a-z-]+\.jpg$/);
});
it("checks the fitted sun deck before the level at Checkout", () => {
  const g = start();
  shore(g, "Checkout");
  g.ship.drive = "solar";
  expect(obey(g, { type: "sea-buy", drive: "solar" })).toMatchObject([{ why: "fitted" }]);
});

it("meets Lenny on any first landing, saves mid-turn, and sells the sun deck on the first visit at level three", () => {
  for (const i of islands(start())) {
    const g = start();
    shore(g, i.name);
    expect(atLanding(g)).toBe("ashore");
    obey(g, { type: "conversation", scene: "ashore" });
    expect(conversation(load(g))?.speaker).toBe("Lenny");
    while (g.memory.active) obey(g, { type: "conversation", scene: "next" });
    const hotel = shore(g, "Checkout");
    expect(salesOn(g, hotel).find((w) => "drive" in w && w.name === "sun deck")?.about).toContain(
      needsLevel(3),
    );
    expect(atLanding(g)).toBeNull();
    const solar = { type: "sea-buy", drive: "solar" } as const;
    expect(obey(g, solar)).toMatchObject([{ why: "level" }]);
    g.xp = xpFor(3);
    expect(obey(g, solar)).toContainEqual(expect.objectContaining({ drive: "solar" }));
    expect(load(g).ship.drive).toBe("solar");
  }
});
it.each([true, false])(
  "fetches the eight, including the two errands, tells the guest %s",
  (tell) => {
    const g = embark("errands");
    g.coin = 1000;
    shore(g, "Checkout");
    expect(read(g, atLanding(g))).toContain("undersea abomination");
    answer(g, tell ? /dead/ : /Chip/i);
    expect(load(g).seas[sea]?.answers[shore(g, "Checkout")]).toBe(tell ? 0 : 1);
    shore(g, "Lost Flip-Flop");
    answer(g, /drink/i);
    shore(g, "Little Umbrella");
    expect(claimCards(g)[0]?.card.speaker?.portrait).toBe("contacts/mai-tai-town/desmond.jpg");
    expect(
      obey(g, { type: "respond", island: shore(g, "Little Umbrella"), step: 0, choice: 0 }),
    ).toMatchObject([{ why: "short" }]);
    shore(g, "Last Call");
    answer(g, /barstool/i);
    shore(g, "Little Umbrella");
    answer(g, /barstool/i);
    shore(g, "Proof");
    answer(g, new RegExp(g.ship.logbook?.crew[0]?.name ?? "missing"));
    answer(g, /Thank you/);
    expect(g.seas[sea]?.facts.bottle).toBe(true);
    shore(g, "Sour Point");
    answer(g, /bill/);
    answer(g, /grapefruit/);
    shore(g, "Almond Joyless");
    answer(g, /silence/);
    shore(g, "Lounger");
    answer(g, /grapefruit/);
    shore(g, "Encore");
    expect(claimCards(g)[0]?.card.skip).toBe("Skip the song");
    obey(g, { type: "conversation", scene: "read" });
    obey(g, { type: "conversation", scene: "close" });
    expect(g.holdings).toHaveLength(7);
    const duke = claimCards(g)[0];
    expect(duke?.card.turns?.length).toBeGreaterThan(1);
    obey(g, { type: "conversation", scene: "read" });
    obey(g, { type: "conversation", scene: "read", choice: 1 });
    expect(load(g).memory.read?.turn).toBe(1);
    obey(g, { type: "conversation", scene: "close" });
    answer(g, /mint/i);
    expect(g.holdings).toHaveLength(8);
    expect(load(g).claims.things).toHaveLength(8);
    expect(g.coin).toBeLessThan(1000);
    expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
  },
);
it("retires the two errands on purchase and invites the player back to the bar once", () => {
  const g = start();
  shore(g, "Last Call");
  answer(g, /barstool/);
  shore(g, "Sour Point");
  answer(g, /grapefruit/);
  expect(g.claims.things).toHaveLength(2);
  collect(g);
  expect(load(g).claims.things).toHaveLength(8);
  const invite = expect.objectContaining({ text: expect.stringMatching(/Last Call/) });
  expect(passClaims(g)).toContainEqual(invite);
  expect(passClaims(load(g))).not.toContainEqual(invite);
});
it.each(["force", "agreement"] as const)(
  "gets each ingredient by %s, mixes at the bar, dies only once and can still serve",
  (how) => {
    const g = start();
    collect(g, how);
    expect(load(g).claims.things).toHaveLength(8);
    const host = shore(g, "Last Call");
    expect(waysOnto(g, host)).toEqual([]);
    answer(g, /Mix/);
    expect(answer(g, /DRINK IT MYSELF/)).toContainEqual({ type: "sunk" });
    expect(g.losses).toBe(1);
    expect(g.claims.conflicts[0]?.result).toBeNull();
    shore(g, "Last Call");
    expect(claimCards(load(g))[0]?.card.choices).toHaveLength(2);
    expect(claimCards(g)[0]?.card.text).toContain("shaker");
    answer(g, /Serve/);
    expect(load(g).claims.things).toEqual([]);
    expect(perksOf(g).map((p) => p.name)).toEqual(["Last Orders"]);
    expect(g.holdings).toHaveLength(9);
    expect(claimCards(g)).toEqual([]);
  },
);
it("defers an ordinary choice without a second flash, bars a remote reply and keeps both endings distinct", () => {
  const g = start();
  collect(g);
  shore(g, "Last Call");
  answer(g, /Mix/);
  obey(g, { type: "conversation", scene: "read" });
  obey(g, { type: "conversation", scene: "close" });
  expect(claimCards(load(g))[0]?.button).toBeUndefined();
  shore(g, "Encore");
  expect(claimCards(g)).toEqual([]);
  shore(g, "Last Call");
  answer(g, /Pour/);
  expect(perksOf(load(g)).map((p) => p.name)).toEqual(["On the House"]);
  expect(contactOn(g, shore(g, "Last Call"))?.line).toContain("my mother");
  shore(g, "Arcadia");
  step(g, []);
  expect(contactOn(load(g), shore(g, "Last Call"))?.line).toContain("Back soon");
  const bar = contactOn(g, shore(g, "Last Call"));
  expect(bar?.portrait).toBe("contacts/mai-tai-town/note.jpg");
  expect(greetingFor("A note on the bar", "warm").tile).toBeNull();
  expect(faceForSpeaker(g, "Admiral Delphine")?.person.portrait).toBe(
    "contacts/mai-tai-town/admiral.jpg",
  );
});
it("leaves Pell alone with the ice after the guest checks out", () => {
  const g = start();
  g.seas["Over My Dead Body"] = { ...blankSea(), facts: { end: "list", guest: true } };
  expect(contactOn(g, shore(g, "Checkout"))?.portrait).toBe("contacts/mai-tai-town/empty-ice.jpg");
  expect(faceForSpeaker(g, "Mr. Pell")?.person.portrait).toBe(
    "contacts/mai-tai-town/empty-ice.jpg",
  );
});
it("enters the forest once, replayably, moving only the calendar for a real absence", () => {
  const found = new Set<number>();
  for (let i = 0; i < 12 && found.size < 2; i++) {
    const g = start(`forest${i}`);
    shore(g, "Lost Flip-Flop");
    const before = load(g);
    answer(g, /forest/);
    answer(before, /forest/);
    expect(load(g)).toEqual(before);
    expect(claimCards(g)[0]?.card.choices.some((a) => /forest/.test(a.says))).toBe(false);
    expect(g.tick).toBe(start().tick);
    const jump = dayOf(g) - dayOf(start());
    found.add(jump);
    if (jump) {
      expect(boatLog(g).activity).toMatch(/beard/);
      expect(contactOn(g, shore(g, "Arcadia"))?.opening).toContain("The baby's twelve");
    }
  }
  expect(found).toEqual(new Set([0, 4380]));
});
it.each(["before", "served", "poured"])(
  "lets Frunkle go %s, adds both inscriptions and sometimes wrecks attackers",
  (when) => {
    const g = start();
    if (when !== "before") end(g, when === "served");
    const tell = shore(g, "Tell Ushmu");
    expect(contactOn(g, tell)?.opening).toContain("FREE FRUNKLE");
    expect(contactOn(g, tell)?.opening).not.toContain("ABOUT FUCKING TIME");
    expect(plinth(g)).not.toContain("FREE FRUNKLE");
    const proof = shore(g, "Proof");
    answer(g, /Free Frunkle/);
    expect(contactOn(load(g), tell)?.opening).toContain("ABOUT FUCKING TIME");
    expect(contactOn(g, proof)?.line).toContain("boot");
    expect(
      claimCards(g)
        .flatMap((c) => c.card.choices)
        .some((a) => a.says === "Free Frunkle"),
    ).toBe(false);
    const outcomes = new Set<boolean>();
    for (let i = 0; i < 32 && outcomes.size < 2; i++) {
      const game = load(g);
      game.rng.s = i;
      const boat = addBoat(game, { x: game.ship.x + 200 });
      startBattle(game, boat.id, "them");
      outcomes.add(game.wrecks.some((w) => w.id === boat.id));
    }
    expect(outcomes.size).toBe(2);
  },
);
it("warns before four and batters only moving ships, even without a single errand", () => {
  const g = clearTheSky(start());
  g.tick = ticksIn(15 / 24) - 1;
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({ text: expect.stringMatching(/four/i) }),
  );
  g.tick = ticksIn(16 / 24) - 1;
  const safe = structuredClone(g);
  safe.ship.anchored = true;
  step(g, []);
  step(safe, []);
  expect(weatherAt(g, g.ship).strength).toBe(3);
  expect(g.ship.hull).toBeLessThan(safe.ship.hull);
  expect(safe.ship.hull).toBe(100);
});
it("stops wandering and party boats after serving, pays the resort either way and slows a cheerful departure", () => {
  const a = start(),
    b = start();
  end(a, true);
  end(b, false);
  for (const g of [a, b]) {
    g.tick = ticksIn(1);
    const coin = g.coin;
    passClaims(g);
    expect(g.coin).toBeGreaterThan(coin);
    shore(g, "Checkout");
    obey(g, { type: "sail", set: 2 });
  }
  expect(a.coin).toBeLessThan(b.coin);
  expect(handlingOf(b).thrust).toBeLessThan(handlingOf(a).thrust);
  expect(boatLog(b).activity).toMatch(/cheerful/);
  expect(moodOn(a, shore(a, "Erubat"))).toBe("warm");
});
it("holds the admiral's broadside through a save until Go on starts the fight", () => {
  const g = start();
  g.memory.introduced = true;
  end(g, false);
  const away = g.world.regions[region + 1];
  if (!away) throw Error("no warlord");
  Object.assign(g.ship, { x: away.x, y: away.y, anchored: false });
  g.region = away.id;
  step(g, []);
  const scene = atSea(g);
  if (!scene) throw Error("no admiral");
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const go = { type: "conversation", scene: "next" } as const;
  while (g.memory.active && !conversation(g)?.answers.length) expect(obey(g, go)).toEqual([]);
  expect(conversation(g)?.answers[0]?.label).toBe("Fight");
  expect(obey(g, { ...go, choice: 0 })).toEqual([]);
  expect(g.seas[sea]?.facts.fight).toBeUndefined();
  const back = load(g);
  expect(conversation(back)).toMatchObject({
    text: "",
    answers: [],
    picture: {
      path: "outcomes/mai-tai-town/fight.jpg",
      description: expect.stringMatching(/Delphine/),
    },
  });
  expect(obey(back, { type: "conversation", scene: "close" })).toMatchObject([
    { type: "refused", why: "engaged" },
  ]);
  expect(back.battle).toBeNull();
  expect(obey(back, go)).toEqual([]);
  expect(back.seas[sea]?.facts.fight).toBe(true);
  step(back, []);
  expect(back.battle).toBeTruthy();
});
it("keeps the admiral in warlord waters and accepts a fresh round after eight personal visits", () => {
  const g = start();
  g.memory.introduced = true;
  end(g, false);
  const sailOut = () => {
    const away = g.world.regions[region + 1];
    if (!away) throw Error("no warlord");
    Object.assign(g.ship, { x: away.x, y: away.y, anchored: false });
    g.region = away.id;
    step(g, []);
  };
  expect(atSea(g)).toBeNull();
  sailOut();
  expect(read(g, atSea(g))).toContain("drop of it on the bar");
  step(g, []);
  expect(g.battle).toBeTruthy();
  expect(load(g).boats.some((b) => b.name.includes("Delphine"))).toBe(true);
  const back = start();
  back.memory.introduced = true;
  end(back, false);
  shore(back, "Arcadia");
  step(back, []);
  for (const i of islands(back))
    if (i.name !== "Last Call") {
      shore(back, i.name);
      answer(back, /again/);
    }
  expect(load(back).claims.things).toHaveLength(8);
  shore(back, "Last Call");
  answer(back, /Mix/);
  Object.assign(g, load(back));
  sailOut();
  expect(read(g, atSea(g), 1)).toContain("We're even");
  step(g, []);
  expect(atSea(load(g))).toBeNull();
  expect(g.battle).toBeNull();
});
it("a party boards and a missing hand can be called back from Lounger before its claim", () => {
  const g = start();
  g.ship.anchored = false;
  const messages = [];
  for (let hour = 1; hour <= 120; hour++) {
    g.tick = ticksIn(hour / 24);
    messages.push(...passClaims(g));
  }
  expect(messages).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("conga") }),
  );
  expect(g.ship.hull).toBeGreaterThan(0);
  g.ship.anchored = true;
  for (let hour = 121; hour <= 240; hour++) {
    g.tick = ticksIn(hour / 24);
    passClaims(g);
  }
  expect(boatLog(g).activity).toContain("Lounger");
  const pool = shore(g, "Lounger");
  answer(g, /Fetch/);
  expect(boatLog(load(g)).activity).not.toContain("Lounger");
  expect(holdingOn(g, pool)).toBeFalsy();
});

it("preserves every greeting after the choice, keeps both perks and adds the second line to the settled plinth", () => {
  const g = start();
  end(g, true);
  for (const i of islands(g)) expect(contactOn(g, i.id)?.line).toBeTruthy();
  const stone = shore(g, "Monument Island");
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== g.home) takeIsland(g, i.id, "agreement");
  answer(g, /Leave it blank/);
  expect(plinth(g)).toContain("FREE FRUNKLE");
  expect(plinth(g)).not.toContain("ABOUT FUCKING TIME");
  shore(g, "Proof");
  answer(g, /Free Frunkle/);
  expect(plinth(load(g)).at(-1)).toBe("ABOUT FUCKING TIME");
  expect(contactOn(g, stone)?.opening).toContain("ABOUT FUCKING TIME");
  expect(perksOf(g)).toHaveLength(2);
});
it("does not let anybody take the mint without sitting through the song", () => {
  const g = start();
  const island = shore(g, "Encore");
  const mint = claimCards(g)[0]?.card.choices.findIndex((a) => a.says.includes("mint"));
  expect(mint).toBe(0);
  expect(obey(g, { type: "respond", island, step: 0, choice: 0 })).toMatchObject([
    { type: "refused" },
  ]);
  expect(holdingOn(g, island)).toBeFalsy();
});
it("does not let a damaged save grant a second drink, a false rescue or a forged date", () => {
  for (const patch of [
    { secondDrink: true },
    { calendarDays: 1 },
    { free: "yes" },
    { foe: 0 },
    { done: true },
  ]) {
    const g = start();
    end(g, false);
    Object.assign(g.seas[sea]?.facts ?? {}, patch);
    expect(() => load(g)).toThrow(/seas/);
  }
});
it("keeps Frunkle out of fights started by the player", () => {
  const g = start();
  shore(g, "Proof");
  answer(g, /Free Frunkle/);
  const boat = addBoat(g, { x: g.ship.x + 200 });
  g.rng.s = 7;
  startBattle(g, boat.id, "you");
  expect(g.battle).not.toBeNull();
  expect(g.wrecks).toHaveLength(0);
});
it("keeps the hunt after retreat, then ends it when Delphine strikes", () => {
  const g = start();
  g.memory.introduced = true;
  end(g, false);
  const seaOut = g.world.regions[region + 1];
  if (!seaOut) throw Error("missing warlord");
  g.region = seaOut.id;
  Object.assign(g.ship, { x: seaOut.x, y: seaOut.y, anchored: false });
  step(g, []);
  read(g, atSea(g));
  step(g, []);
  END.flee(g);
  step(g, []);
  expect(atSea(g)).toBeNull();
  g.tick += ticksIn(1);
  expect(read(g, atSea(g))).toContain("drink");
  step(g, []);
  const foe = g.boats.find((b) => b.name === "Admiral Delphine");
  if (!foe) throw Error("no admiral");
  post(g, { at: { q: 0, r: 0 }, facing: 0 }, { at: { q: 1, r: 0 }, facing: 0 });
  foe.ship.hands = 0;
  expect(over(order(g, { do: "board", at: 1 }))).toEqual(["won"]);
  spoils(g, "release");
  step(g, []);
  expect(g.boats.some((b) => b.name === "Admiral Delphine")).toBe(false);
  g.tick += ticksIn(1);
  expect(atSea(g)).toBeNull();
});

it("keeps everyone aboard after pouring the drink away", () => {
  const g = start();
  end(g, false);
  for (let hour = 1; hour <= 120; hour++) {
    g.tick = ticksIn(hour / 24);
    passClaims(g);
  }
  expect(load(g).seas[sea]?.facts.missing).toBeFalsy();
});

it("keeps the hunt after beating an unrelated pirate", () => {
  const g = start();
  end(g, false);
  shore(g, "Twisted Pines Inn");
  const pirate = addBoat(g, { x: g.ship.x + 200 });
  startBattle(g, pirate.id, "you");
  const foe = g.battle?.fighters.find((f) => f.boat === pirate.id);
  if (!foe) throw Error("no pirate");
  foe.out = "struck";
  expect(over(order(g, { do: "brace" }))).toEqual(["won"]);
  expect(g.seas[sea]?.facts.done).toBeFalsy();
});

it("adds Frunkle's second line at each rim inscription only after release", () => {
  const g = start();
  const places = [
    "Tolgai",
    "Pechat",
    "Twisted Pines Inn",
    "Flicker",
    "Dud",
    "Between",
    "Lintel",
    "Upstanding",
    "The Light",
  ];
  for (const name of places) {
    const opening = contactOn(g, shore(g, name))?.opening ?? "";
    expect.soft(opening, name).toContain("FREE FRUNKLE");
    expect.soft(opening, name).not.toContain("ABOUT FUCKING TIME");
  }
  shore(g, "Proof");
  answer(g, /Free Frunkle/);
  const saved = load(g);
  for (const name of places) {
    const opening = contactOn(saved, shore(saved, name))?.opening ?? "";
    expect.soft(opening.match(/FREE FRUNKLE/g), name).toHaveLength(1);
    expect.soft(opening.match(/ABOUT FUCKING TIME/g), name).toHaveLength(1);
  }
});

it("calls Frunkle's rescue a wave for a Skeptic", () => {
  const g = start();
  invite(g, "Twisted Pines Inn");
  answer(g, /Mulch first/);
  shore(g, "Proof");
  answer(g, /Free Frunkle/);
  shore(g, "Nul");
  const boat = addBoat(g, { x: g.ship.x + 50 });
  for (let n = 0; n < 100; n++) {
    const events = frunkle(g, boat);
    if (!events) continue;
    expect(g.wrecks.some((w) => w.id === boat.id)).toBe(true);
    expect(events).toEqual([
      {
        type: "claim-log",
        text: "Something wrecked the ship that was coming for us. It was a wave, probably.",
      },
    ]);
    return;
  }
  throw Error("no rescue");
});
