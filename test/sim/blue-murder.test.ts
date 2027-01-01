import { expect, it } from "vitest";
import { askAshore, contactOn } from "../../src/app/contact";
import { openingOf, sceneOf } from "../../src/app/replay";
import { testSeas } from "../../src/app/testing";
import { FIELD } from "../../src/content/battle";
import { RAIDING } from "../../src/content/captains";
import { greetingFor } from "../../src/content/reception";
import { blueMurder } from "../../src/content/seas/blue-murder";
import { passage, rules } from "../../src/content/seas/blue-murder-words";
import { NO_EFFECTS } from "../../src/content/trades";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { boardOdds, canFlee, movesFor } from "../../src/sim/battle";
import { driftOf, passCaptains } from "../../src/sim/captains";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { thePlanet } from "../../src/sim/frozen";
import { embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { depotHere, holdingOn, takeIsland } from "../../src/sim/holdings";
import { passCollectors } from "../../src/sim/industry";
import { loseShip } from "../../src/sim/loss";
import { marketHere } from "../../src/sim/market";
import { link, tradeBoat } from "../../src/sim/network";
import { passQueues } from "../../src/sim/queue";
import { sailOn } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { aboard } from "../../src/sim/sea-talk";
import { seaTools } from "../../src/sim/sea-tools";
import { coracles, diaries, rocks, tide } from "../../src/sim/seas/blue-murder";
import { passHoldings } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { effectsOf } from "../../src/sim/trades";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, atSea, conversation, type Scene } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { revolt } from "../helpers/holdings";

const sea = "Blue Murder";
const town = "Mai Tai Town";
const host = "Highwater";
function start(seed = "EBBA") {
  const region = thePlanet()
    .world.regions.filter((r) => r.ring === "rim")
    .at(-5);
  if (!region) throw Error("rim");
  const g = embarkInSea(seed, region.id);
  g.memory.introduced = true;
  return g;
}
const copy = (g: Game) => parseSave(writeSave(g), true);
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  if (g.ship.anchored) obey(g, { type: "anchor", down: false });
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
function talk(g: Game, scene: Scene | null, choice = 0) {
  if (!scene) throw Error("no scene");
  if (!g.memory.active) expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines = [];
  while (g.memory.active) {
    const p = conversation(copy(g));
    if (!p) throw Error("no speech");
    lines.push(p.text);
    expect(
      obey(g, { type: "conversation", scene: "next", ...(p.answers.length ? { choice } : {}) })[0]
        ?.type,
    ).not.toBe("refused");
  }
  return lines.join(" ");
}
function card(g: Game, name: string) {
  const c = claimCards(g).find(
    (c) => g.world.islands.find((i) => i.id === c.island)?.name === name,
  );
  if (!c) throw Error(name);
  return c;
}
function answer(g: Game, name: string, which: string | number = 0) {
  const c = card(g, name);
  const choice =
    typeof which === "number" ? which : c.card.choices.findIndex((a) => a.says === which);
  expect(choice).toBeGreaterThanOrEqual(0);
  const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}

it("offers eight islands five seas widdershins and charges past the player on any first landing", () => {
  const g = start();
  const islands = g.world.islands.filter((i) => i.region === g.region);
  expect(islands).toHaveLength(8);
  expect(testSeas()).toContainEqual({
    name: sea,
    id: g.region,
    difficulty: 5,
    distance: "five seas widdershins",
  });
  expect(islands.map((i) => i.name).sort()).toEqual([
    "Froth",
    host,
    "Leftover",
    "Refrain",
    "Soak",
    "Thrice",
    "Upstanding",
    "Wicker",
  ]);
  const portraits: Record<string, string> = {
    Highwater: "skathe",
    Leftover: "ossel",
    Thrice: "witches",
    Froth: "edda",
    Soak: "peat",
    Upstanding: "dulcie",
    Wicker: "corm",
    Refrain: "cuthwin",
  };
  for (const i of islands) {
    const a = copy(g);
    land(a, i.name);
    expect(contactOn(a, i.id)?.portrait).toBe(`contacts/blue-murder/${portraits[i.name]}.jpg`);
    expect(talk(a, atLanding(a))).toContain("Whose side are we on?");
    land(a, host);
    expect(atLanding(a)).toBeNull();
  }
});

it("solves the ordinary problems, gets the spare sign, and needs the real singing lesson for Refrain", () => {
  const g = start();
  for (const [name, steps] of [
    ["Leftover", 1],
    ["Froth", 2],
    ["Soak", 1],
    ["Wicker", 2],
    ["Upstanding", 1],
  ] as const) {
    const id = land(g, name);
    for (let n = 0; n < steps; n++) answer(g, name);
    expect(holdingOn(copy(g), id)).toBeTruthy();
  }
  expect(g.claims.things).toContain("The other ENGAGED sign");
  const id = land(g, "Refrain");
  expect(answer(g, "Refrain")).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Tena"),
  });
  expect(holdingOn(g, id)).toBeNull();
  land(g, "Suun");
  answer(g, "Suun", "Learn throat singing");
  for (const s of ["Gargle", "Try again", "What is it for?"]) answer(g, "Suun", s);
  land(g, "Refrain");
  answer(g, "Refrain");
  expect(holdingOn(copy(g), id)).toBeTruthy();
});

function open(ending?: number) {
  const g = start();
  if (ending !== undefined) {
    land(g, "Last Call");
    for (const i of g.world.islands.filter((i) => i.region === g.region && i.name !== "Last Call"))
      takeIsland(g, i.id, "agreement");
    answer(g, "Last Call");
    answer(g, "Last Call", ending);
    expect(g.seas[town]?.facts.ending).toBe(ending ? "poured" : "served");
  }
  land(g, host);
  talk(g, atLanding(g));
  for (const i of g.world.islands.filter((i) => i.region === g.region && i.name !== host)) {
    expect(g.claims.conflicts.some((c) => c.result === null)).toBe(false);
    if (i.name === "Leftover") {
      land(g, i.name);
      answer(g, i.name);
    } else takeIsland(g, i.id, i.name === "Refrain" ? "force" : "agreement");
  }
  land(g, host);
  return copy(g);
}

it("shows the picnic after cutting the lid, the crabs on the beach and the packing on either voyage", () => {
  const g = start();
  land(g, "Wicker");
  answer(
    g,
    "Wicker",
    "Good morning. I was just passing, and I couldn't help noticing. That's the finest picnic basket I've ever seen.",
  );
  const lunch = card(g, "Wicker").card.choices[0];
  expect(lunch.says).toBe("Cut a lid and have lunch");
  expect(lunch.after).toContain("mustard");
  expect.soft(lunch.picture?.path).toBe("outcomes/blue-murder/picnic.jpg");

  const voyage = open(0);
  const crabs = card(voyage, host).card.choices.find((a) => a.says === "YOU AND WHOSE ARMY?");
  expect(crabs?.after).toContain("in ranks");
  expect.soft(crabs?.picture?.path).toBe("outcomes/blue-murder/crabs.jpg");
  answer(voyage, host, "Explain a holiday");
  const aboard = card(voyage, host).card.choices.find((a) => a.says === "Take her aboard");
  expect(aboard?.after).toContain("nine axes and a turnip");
  expect.soft(aboard?.picture?.path).toBe("outcomes/blue-murder/packed.jpg");
  answer(voyage, host, "Send her by boat");
  voyage.tick += ticksIn(rules.voyage);
  passClaims(voyage);
  expect(blueMurder.message?.(voyage)?.face?.portrait).toBe("outcomes/blue-murder/packed.jpg");
});

it("withholds the holiday if a finished town loses an island", () => {
  const g = open(0);
  const id = land(g, "Checkout");
  revolt(g, id);
  land(g, host);
  expect(card(copy(g), host).card.choices.map((a) => a.says)).not.toContain("Explain a holiday");
});
it("keeps Skathe aboard at an intermediate anchorage", () => {
  const g = open(0);
  answer(g, host, "Explain a holiday");
  answer(g, host, "Take her aboard");
  land(g, "Arcadia");
  obey(g, { type: "anchor", down: true });
  expect(perksOf(copy(g)).map((p) => p.name)).not.toContain("Day Off");
  expect(g.seas[sea]?.facts.guest).toBe(g.losses);
});
it("can save a storehouse started one tick before Day Off", () => {
  const g = open(0);
  answer(g, host, "Explain a holiday");
  answer(g, host, "Take her aboard");
  const id = land(g, "Last Call");
  obey(g, { type: "anchor", down: true });
  talk(g, atSea(g));
  g.tick = ticksIn(6) - 1;
  expect(obey(g, { type: "build", building: "storehouse" })).toEqual([]);
  const remaining = (g: Game) => Number(holdingOn(g, id)?.building?.ready) - g.tick;
  const duration = remaining(copy(g));
  step(g, []);
  expect(remaining(copy(g))).toBe(duration);
});
it("offers only a fight and a one-use crab army without the town, then lets Skathe lose", () => {
  const g = open();
  const c = card(g, host);
  expect(c.card.turns?.join(" ")).toContain("WISH YOU WERE HERE");
  expect(c.card.choices.map((a) => a.says)).toEqual(["Fight Skathe", "YOU AND WHOSE ARMY?"]);
  expect(c.card.choices[0].picture).toBeUndefined();
  answer(g, host, 1);
  expect(card(copy(g), host).button).toBeUndefined();
  expect(talk(g, atLanding(g))).toContain("Ranks!");
  expect(atLanding(g)).toBeNull();
  answer(g, host);
  expect(talk(g, atSea(g))).toContain("worse");
  const [a, b] = g.battle?.fighters ?? [];
  const foe = g.boats.find((i) => i.id === b?.boat);
  if (!a || !b || !foe) throw Error("missing battle");
  b.at = { q: a.at.q + 1, r: a.at.r };
  foe.ship.hands = 1;
  const events = obey(g, { type: "battle", act: { do: "board", at: 1 } });
  expect(events).toContainEqual(expect.objectContaining({ type: "battle-over", how: "won" }));
  obey(g, { type: "spoils", choose: "release", take: {} });
  expect(blueMurder.message?.(g)?.face?.portrait).toBe("outcomes/blue-murder/asleep.jpg");
  expect(talk(g, atSea(g))).toContain("Three days!");
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Seeing Blue"]);
  expect(holdingOn(g, c.island)).toBeTruthy();
  expect(contactOn(g, land(g, "Soak"))?.line).toContain("second bit");
  expect(talk(g, atLanding(g))).toContain("toe");
});

it.each([0, 1])(
  "explains only earned pieces, can put her ashore, lands her in town and keeps its ending %i",
  (ending) => {
    const g = open(ending);
    const id = land(g, host);
    const explain = () => {
      answer(g, host, "Explain a holiday");
      const lines = card(copy(g), host).card.turns?.join(" ");
      expect(lines).toContain("There are chairs.");
      expect(lines).not.toContain("You can sleep in the day.");
      if (ending) answer(g, host, "Lead the charge");
      answer(g, host, "Take her aboard");
    };
    explain();
    expect(contactOn(g, id)?.name).toBe("Ebba");
    expect(contactOn(g, id)?.portrait).toBe("contacts/blue-murder/ebba.jpg");
    expect(greetingFor("Ebba", "warm").tile).toBeNull();
    answer(g, host, "Put her ashore");
    expect(contactOn(g, id)?.name).toBe("Queen Skathe");
    answer(g, host, "Explain a holiday");
    answer(g, host, "Take her aboard");
    expect(holdingOn(g, id)).toBeNull();
    land(g, "Arcadia");
    expect(talk(g, atSea(g))).toContain("Nobody's shouted");
    expect(atSea(copy(g))).toBeNull();
    land(g, "Last Call");
    obey(g, { type: "anchor", down: true });
    expect(holdingOn(g, id)).toBeTruthy();
    expect(talk(g, atSea(g))).toContain("deckchair");
    expect(perksOf(copy(g)).map((p) => p.name)).toContain("Day Off");
    expect(g.seas[sea]?.facts.blessing).toBe(true);
    expect(contactOn(g, id)?.name).toBe("Ebba");
    g.tick += ticksIn(15);
    passClaims(g);
    expect(contactOn(copy(g), id)?.name).toBe(ending ? "Ebba" : "Queen Skathe");
  },
);

it("makes exactly one free evening per seed without drawing on the play stream", () => {
  const g = start();
  const before = g.rng.s;
  const seen = new Set();
  for (let n = 0; n < 100; n++) {
    const free = diaries(String(n));
    const shared = free[0].filter((d) => free.every((row) => row.includes(d)));
    expect(shared).toHaveLength(1);
    seen.add(shared[0]);
  }
  expect(seen.size).toBeGreaterThan(1);
  const id = land(g, "Thrice");
  const free = diaries(g.seed);
  expect(g.rng.s).toBe(before);
  const choices = card(g, "Thrice").card.choices;
  const good = choices.findIndex((a) => free.every((row) => row.includes(a.says)));
  answer(g, "Thrice", (good + 1) % choices.length);
  expect(holdingOn(g, id)).toBeNull();
  answer(g, "Thrice", good);
  expect(holdingOn(copy(g), id)).toBeTruthy();
});

it("lets a boat carry her, keeps time for the post, and shuts only our islands every seventh day", () => {
  const g = open(0);
  answer(g, host, "Explain a holiday");
  answer(g, host, "Send her by boat");
  expect(holdingOn(g, land(g, host))).toBeNull();
  g.tick += ticksIn(5);
  passClaims(g);
  expect(perksOf(copy(g)).map((p) => p.name)).toContain("Day Off");
  expect(effectsOf(g).repair).toBeGreaterThan(1);
  const h = g.holdings[0];
  if (!h) throw Error("no holding");
  link(g, h.island, g.home);
  land(g, "Arcadia");
  expect(depotHere(g)).toBeTruthy();
  expect(tradeBoat(g, h)).toBeTruthy();
  g.jobs.push({ level: 2, ticks: 20 });
  g.industry.push({
    island: g.home,
    warehouses: 0,
    collectors: [{ good: "timber", next: ticksIn(6) }],
  });
  g.tick = ticksIn(6);
  expect(depotHere(g)).toBeNull();
  expect(tradeBoat(g, h)).toBeNull();
  const wood = g.stores.timber;
  passCollectors(g);
  expect(g.stores.timber).toBe(wood);
  passQueues(g);
  expect(g.jobs[0]?.ticks).toBe(20);
  const stability = h.stability;
  passHoldings(g, 1);
  expect(h.stability).toBe(stability);
  expect(h.making).toBe(0);
  expect(h.meal).toBeLessThan(1);
  land(g, "Last Call");
  expect(marketHere(g)).toBeNull();
  const other = g.world.ports.find((p) => !holdingOn(g, p.island));
  if (!other) throw Error("no foreign port");
  land(g, g.world.islands.find((i) => i.id === other.island)?.name ?? "");
  expect(marketHere(g)).toBeTruthy();
  g.tick += ticksIn(1);
  land(g, "Arcadia");
  expect(depotHere(g)).toBeTruthy();
  expect(tradeBoat(g, h)).toBeTruthy();
});

it("allows another trip after a wreck and requires ownership only at departure", () => {
  const g = open(0);
  answer(g, host, 1);
  answer(g, host, "Take her aboard");
  loseShip(g, "lost-over-rim");
  land(g, host);
  expect(card(g, host).card.choices[1]?.says).toBe("Explain a holiday");
  answer(g, host, 1);
  answer(g, host, "Take her aboard");
  const hotel = land(g, "Last Call");
  g.holdings = g.holdings.filter((h) => h.island !== hotel);
  obey(g, { type: "anchor", down: true });
  expect(perksOf(g).map((p) => p.name)).toContain("Day Off");
});

it("slows both Skathe and her escort after a charge and keeps their distinct ranges", () => {
  const g = open(1);
  g.tick = ticksIn(0.75);
  answer(g, host);
  const saved = copy(g);
  const foes = saved.battle?.fighters.filter((f) => f.side === "them");
  expect(
    foes?.map((f) => {
      const ship = saved.boats.find((b) => b.id === f.boat)?.ship;
      if (!ship) throw Error("missing foe");
      return [ship.kind, ship.rig, Math.round(dist(ship, saved.ship))];
    }),
  ).toEqual([
    ["frigate", rules.rig, rules.fight],
    ["sloop", rules.rig, rules.escort],
  ]);
});

it("brings an escort for a wary queen, breaks off at the turn and permits another challenge", () => {
  const g = open(1);
  g.tick = ticksIn(0.749);
  answer(g, host, 0);
  expect(g.battle?.fighters.filter((f) => f.side === "them")).toHaveLength(2);
  talk(g, atSea(g));
  obey(g, { type: "battle", act: { do: "end" } });
  expect(g.battle).toBeNull();
  expect(g.seas[sea]?.settled).toBeNull();
  land(g, host);
  expect(card(copy(g), host).card.choices[0]?.says).toBe("Fight Skathe");
});

it("bares the same rocks twice daily and sends coracles out at six", () => {
  const g = start();
  const region = g.world.regions[g.region];
  if (!region) throw Error("missing sea");
  const rock = rocks(region)[0];
  if (!rock) throw Error("missing rock");
  land(g, host);
  talk(g, atLanding(g));
  Object.assign(g.ship, rock, { anchored: false });
  for (const t of [0, 0.5]) {
    g.tick = ticksIn(t);
    expect(tide(g).low).toBe(true);
    expect(blueMurder.onSail?.(g)).toContainEqual(expect.objectContaining({ type: "claim-log" }));
    g.tick += ticksIn(0.25);
    expect(tide(g).low).toBe(false);
    expect(coracles(g, region).length).toBeGreaterThan(0);
    expect(blueMurder.onSail?.(g)).toEqual([]);
  }
});

it("sells permanent level-six paint and gives the crew stronger boarding and no retreat with Seeing Blue", () => {
  const g = open();
  const edda = land(g, "Froth");
  const sale = salesOn(g, edda)[0];
  if (!sale) throw Error("missing paint");
  g.xp = xpFor(6);
  expect(obey(g, sale.command)[0]?.type).toBe("claim-log");
  expect(obey(g, sale.command)[0]).toEqual({ type: "refused", why: "fitted" });
  const m = copy(g).seas[sea];
  if (!m) throw Error("paint not saved");
  expect(m.facts[`paint:${g.called}`]).toBe(true);
  const { events } = seaTools().challenge(g, "Duel", "sloop", ["muskets"], rules.fight);
  const joined = events.find((e) => e.type === "battle-joined");
  if (!joined) throw Error("no battle");
  expect(openingOf(joined, []).fighters[0]?.look).toBe("painted");
  expect(sceneOf(g).fighters[0]?.look).toBe("painted");
  expect(sceneOf(g).fighters[1]?.look).not.toBe("painted");
  const [a, b] = g.battle?.fighters ?? [];
  if (!a || !b) throw Error("missing duel");
  b.at = { q: a.at.q + 1, r: a.at.r };
  const before = boardOdds(g, 0, 1);
  if (before === null) throw Error("out of reach");
  const f = g.seas[sea]?.facts;
  if (!f) throw Error("missing record");
  f.end = "beaten";
  expect(boardOdds(g, 0, 1)).toBeGreaterThan(before);
  const full = movesFor(g, a);
  g.ship.hull = 1;
  expect(movesFor(g, a)).toBe(full);
  Object.assign(a, { at: { q: -FIELD.radius, r: 0 }, facing: 3, moves: 4, most: 4 });
  expect(canFlee(g, 0)).toBe(false);
});

it("uses a low-water path to meet the druid from Highwater and keeps the ship in place", () => {
  const g = start();
  land(g, host);
  talk(g, atLanding(g));
  const { x, y } = g.ship;
  g.tick = ticksIn(0.5);
  const id = card(g, "Leftover").island;
  answer(g, "Leftover");
  expect(holdingOn(copy(g), id)).toBeTruthy();
  expect(g.ship).toMatchObject({ x, y });
  g.tick = ticksIn(0.75);
  expect(
    claimCards(g).some((c) => c.island === g.world.islands.find((i) => i.name === "Thrice")?.id),
  ).toBe(false);
});

it("keeps Day Off off other voyages and eases the loss of a captain's loyalty", () => {
  const g = open(0);
  answer(g, host, "Explain a holiday");
  answer(g, host, "Take her aboard");
  land(g, "Last Call");
  obey(g, { type: "anchor", down: true });
  talk(g, atSea(g));
  g.ship.gear = [];
  const original = { ...NO_EFFECTS };
  expect(effectsOf(g).repair).toBeGreaterThan(1);
  expect(NO_EFFECTS).toEqual(original);
  land(g, "Gants");
  const recruit = card(g, "Gants").card.choices.findIndex((a) => a.act);
  answer(g, "Gants", recruit);
  const captain = g.captains[0];
  if (!captain) throw Error("no captain");
  captain.order = null;
  const before = captain.loyalty;
  const loss = driftOf(captain);
  expect(loss).toBeLessThan(0);
  g.tick += ticksIn(1);
  passCaptains(g, 1);
  expect(captain.loyalty).toBeGreaterThan(before + loss);
  expect(captain.loyalty).toBeLessThan(before);
});

it("suppresses Delphine's hail only during the voyage, with one line per sea, even across reloads", () => {
  const g = open(1);
  const resort = g.seas[town];
  if (!resort) throw Error("no resort");
  resort.left = true;
  expect(aboard(g)?.kind).toBe("encounter");
  answer(g, host, 1);
  answer(g, host, "Lead the charge");
  answer(g, host, "Take her aboard");
  expect(aboard(g)).toBeUndefined();
  expect(effectsOf(g).rail).toBeGreaterThan(1);
  for (const [name, line] of Object.entries(passage)) {
    const region = g.world.regions.find((r) => r.name === name);
    if (!region) throw Error(name);
    g.region = region.id;
    expect(talk(g, atSea(g))).toContain(line);
    expect(atSea(g)).toBeNull();
  }
  land(g, host);
  answer(g, host, "Put her ashore");
  expect(aboard(g)?.kind).toBe("encounter");
});

it("remembers the ship Edda painted and can paint a second one", () => {
  const g = start();
  g.xp = xpFor(6);
  land(g, "Froth");
  const purchase = { type: "sea-buy", item: "blue-paint" } as const;
  expect(obey(g, purchase)[0]?.type).toBe("claim-log");
  const first = g.called;
  g.called = "The Second";
  expect(obey(g, purchase)[0]?.type).toBe("claim-log");
  g.called = first;
  expect(obey(copy(g), purchase)[0]).toMatchObject({ why: "fitted" });
});

it("keeps the captain in port on the seventh day, then mends faster, and never starves the flagship", () => {
  const g = open(0);
  answer(g, host, "Explain a holiday");
  answer(g, host, "Take her aboard");
  land(g, "Last Call");
  obey(g, { type: "anchor", down: true });
  talk(g, atSea(g));
  land(g, "Gants");
  answer(g, "Gants", "Take Sarnai on");
  const c = g.captains[0];
  if (!c) throw Error("missing captain");
  c.island = g.home;
  c.order = null;
  c.ship.hull = 40;
  g.tick = ticksIn(6);
  sailOn(g, c, 1);
  expect(c.ship.hull).toBe(40);
  const ordinary = { ...g, testing: false };
  g.ship.hold.provisions = 0;
  g.ship.meal = 1;
  ordinary.tick += TICKS_PER_SECOND - 1;
  step(ordinary, []);
  expect(ordinary.ship.hungry).toBe(false);
  g.tick = ticksIn(7);
  sailOn(g, c, 1);
  expect(c.ship.hull).toBeGreaterThan(40 + RAIDING.mends);
});

it("records the army's next engagement and shows the island scene", () => {
  const g = start();
  const id = land(g, "Soak");
  talk(g, atLanding(g));
  expect(blueMurder.onTalk?.(g, "first", id, null, seaTools())).toContainEqual({
    type: "claim-log",
    text: "Same again tonight.",
  });
  expect(contactOn(g, id)?.opening).toContain("peaceful bog");
});

it("borrows a local boat until the blessing arrives, then shuts Edda's shop on Day Off", () => {
  const g = open(0);
  const local = g.holdings.filter(
    (h) => g.world.islands.find((i) => i.id === h.island)?.region === g.region,
  );
  for (const h of local) link(g, h.island, g.home);
  const idle = () => local.filter((h) => !tradeBoat(g, h));
  expect(idle()).toHaveLength(0);
  answer(g, host, 1);
  answer(g, host, "Send her by boat");
  expect(idle()).toHaveLength(1);
  expect(copy(g).seas[sea]?.facts.ferry).toBe(idle()[0]?.island);
  g.tick = ticksIn(5);
  passClaims(g);
  expect(idle()).toHaveLength(0);
  const id = land(g, "Froth");
  expect(salesOn(g, id)).toHaveLength(1);
  g.tick = ticksIn(6);
  expect(salesOn(g, id)).toHaveLength(0);
});

it("leaves Last Call's host and harbour in place when the queen stays at the bar", () => {
  const g = open(1);
  answer(g, host, 1);
  answer(g, host, "Lead the charge");
  expect(card(g, host).card.turns?.join(" ")).not.toContain("There are chairs.");
  answer(g, host, "Take her aboard");
  const hotel = land(g, "Last Call");
  const local = contactOn(g, hotel)?.name;
  const harbour = askAshore(g);
  obey(g, { type: "anchor", down: true });
  talk(g, atSea(g));
  expect(contactOn(g, hotel)?.name).toBe(local);
  expect(askAshore(g)).toBe(harbour);
  expect(card(g, host).card.text).toContain("taken the bar");
  answer(g, host);
  expect(card(copy(g), host).card.speaker?.name).toBe("Queen Skathe");
});

it("hides an unaccepted offer after losing one of the seven", () => {
  const g = open(0);
  const id = land(g, "Soak");
  g.holdings = g.holdings.filter((h) => h.island !== id);
  const fort = land(g, host);
  expect(claimCards(g).some((c) => c.island === fort)).toBe(false);
});

it("keeps every rock offshore, freezes decorative motion, and sends the rested queen out only in the morning", () => {
  const g = open(0);
  const region = g.world.regions[g.region];
  if (!region) throw Error("missing sea");
  for (const at of rocks(region))
    for (const i of g.world.islands)
      expect(dist(at, i) - i.reach).toBeGreaterThan(rules.rockRadius);
  answer(g, host, 1);
  g.tick = ticksIn(1);
  answer(g, host, "Send her by boat");
  expect(g.tick % ticksIn(1)).toBe(0);
  g.tick += ticksIn(4);
  passClaims(g);
  expect(g.seas[sea]?.settled).toBe(g.tick);
  g.tick = ticksIn(5.25);
  expect(coracles(g, region)).toHaveLength(0);
  g.tick = ticksIn(19.25);
  const still = coracles(g, region, true);
  expect(still).toHaveLength(rules.coracles);
  g.tick++;
  expect(coracles(g, region, true)).toEqual(still);
  g.tick = ticksIn(19.75);
  expect(coracles(g, region)).toHaveLength(0);
  g.tick = ticksIn(5 + rules.year);
  expect(contactOn(copy(g), land(g, host))?.name).toBe("Ebba");
});

it("can lose and retry without losing the invitation or gaining a blessing", () => {
  const g = open();
  answer(g, host);
  talk(g, atSea(g));
  const mine = g.battle?.fighters[0];
  if (!mine) throw Error("no fight");
  mine.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(talk(g, atSea(g))).toContain("very wet");
  expect(g.seas[sea]?.facts.blessing).toBeUndefined();
  land(g, host);
  answer(g, host);
  expect(copy(g).battle?.stage).toBe("fight");
});

it("can save between taking the queen's spoils and the escort's", () => {
  const g = open(1);
  answer(g, host);
  talk(g, atSea(g));
  for (const f of g.battle?.fighters ?? []) if (f.side === "them") f.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(copy(g).battle?.stage).toBe("spoils");
  obey(g, { type: "spoils", choose: "release", take: {} });
  expect(copy(g).battle?.stage).toBe("spoils");
  obey(g, { type: "spoils", choose: "release", take: {} });
  expect(copy(g).battle).toBeNull();
  expect(g.seas[sea]?.facts.blessing).toBe(true);
});

it("rejects a guest in a sea with no invitation", () => {
  const g = start();
  land(g, host);
  talk(g, atLanding(g));
  const m = g.seas[sea];
  if (!m) throw Error("missing memory");
  m.facts.guest = g.losses;
  expect(() => copy(g)).toThrow();
});

it("sends all three letters, and reports on the morning tide on her return", () => {
  const g = open(0);
  answer(g, host, 1);
  answer(g, host, "Take her aboard");
  land(g, "Last Call");
  obey(g, { type: "anchor", down: true });
  talk(g, atSea(g));
  for (const word of ["boot", "chair", "wave"]) {
    g.tick += ticksIn(rules.letterDays);
    expect(talk(g, atSea(g))).toContain(word);
    expect(atSea(copy(g))).toBeNull();
  }
  g.tick += ticksIn(rules.stay);
  land(g, host);
  expect(talk(g, atLanding(g))).toContain("mornings");
  expect(atLanding(copy(g))).toBeNull();
});

it("gives Oswin and the pilgrim their own voices, and keeps the two singers within a turn", () => {
  const g = start();
  land(g, "Froth");
  answer(g, "Froth");
  expect(card(g, "Froth").card.speaker?.name).toBe("Oswin");
  expect(card(g, "Froth").card.speaker?.portrait).toBe("contacts/blue-murder/oswin.jpg");
  expect(card(g, "Froth").card.choices[0].who?.portrait).toBe("contacts/blue-murder/nap.jpg");
  land(g, "Soak");
  expect(card(g, "Soak").card.choices[0].who?.name).toBe("A pilgrim");
  expect(card(g, "Soak").card.choices[0].who?.portrait).toBe("contacts/blue-murder/pilgrim.jpg");
  const origin = land(g, "Gants");
  answer(g, "Gants", "Take Sarnai on");
  land(g, "Suun");
  for (const s of ["Learn throat singing", "Gargle", "Try again", "What is it for?"])
    answer(g, "Suun", s);
  land(g, "Refrain");
  const hand = g.ship.logbook?.crew[0];
  if (!hand) throw Error("no crew");
  hand.origin = origin;
  const reply = card(g, "Refrain").card.choices[0];
  expect(reply.after?.split(/\s+/).length).toBeLessThanOrEqual(62);
  expect([reply.after, reply.log].join(" ")).toContain("Tenerai");
  expect([reply.after, reply.log].join(" ")).toContain("Sarnai");
});
