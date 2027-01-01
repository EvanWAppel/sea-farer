import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { rules as court } from "../../src/content/seas/much-obliged-words";
import { pleasure } from "../../src/content/seas/pleasure";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark, type Game, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea } from "../../src/sim/sea-memory";
import { visitTalk } from "../../src/sim/sea-talk";
import { pursuit } from "../../src/sim/seas/afterglow";
import { wall } from "../../src/sim/seas/inherent-vice";
import { fleet, sail } from "../../src/sim/seas/much-obliged-water";
import { conversation } from "../../src/sim/ur-people";
import { invite, pourOut, respondAt, visitIsland, winRide } from "../helpers/warlords";

const load = (g: Game) => parseSave(writeSave(g));
const meet = (g: Game, name: string) => contactOn(g, visitIsland(g, name).id);
function offer(g: Game, name: string) {
  const id = visitIsland(g, name).id;
  const card = claimCards(g).find((c) => c.island === id);
  if (!card) throw Error(name);
  return card.card;
}
function release(g: Game) {
  const choice = offer(g, "Proof").choices.findIndex((a) => a.says === "Free Frunkle");
  respondAt(g, "Proof", choice);
  return load(g);
}

it("keeps the local wording of Frunkle's signs and adds the reply even to the prescription", () => {
  const g = embark("notice");
  const sites = ["Nothing Wrong", "Glare", "Going Going", "Blot"];
  for (const site of sites) expect(meet(g, site)?.opening).not.toContain("ABOUT FUCKING TIME");
  const h = release(g);
  for (const site of sites) {
    const text = meet(h, site)?.opening;
    expect(text, site).toContain(
      site === "Nothing Wrong" ? "FRUNKLE. FREE. Three times daily, with food." : "FREE FRUNKLE",
    );
    expect.soft(text?.match(/ABOUT FUCKING TIME/g), site).toHaveLength(1);
  }
  expect(visitTalk(h)?.speech.lines.join(" ")).toContain("ABOUT FUCKING TIME");
  expect(offer(h, "Blot").turns?.[0]).toContain("ABOUT FUCKING TIME");
  expect(offer(h, "Motive").choices.some((a) => a.after?.includes("ABOUT FUCKING TIME"))).toBe(
    true,
  );
});

it("adds the reply on the ninth ballot and keeps it for a later visit", () => {
  const g = release(embark("vote"));
  const seat = visitIsland(g, "Vacancies");
  expect(visitTalk(g)?.speech.lines.join(" ")).not.toContain("FRUNKLE");
  for (const i of g.world.islands)
    if (i.region === seat.region && i !== seat && i.name !== "Datum")
      takeIsland(g, i.id, "agreement");
  expect.soft(offer(g, "Vacancies").choices[0].after).toContain("FREE FRUNKLE ABOUT FUCKING TIME");
  respondAt(g, "Vacancies");
  expect(visitTalk(load(g))?.speech.lines.join(" ")).toContain("FREE FRUNKLE ABOUT FUCKING TIME");
});

it("a Skeptic labels the dead, the beetle, Peg and Mittens and still hears them", () => {
  const g = embark("probably");
  const labels = [
    ["Late", "Tired, probably"],
    ["Scuttle", "A beetle, probably"],
    ["Lintel", "Somebody in a sheet, probably"],
    ["Darn", "A cat, probably"],
  ] as const;
  invite(g, "Twisted Pines Inn");
  respondAt(g, "Twisted Pines Inn", 0);
  const h = load(g);
  for (const [island, label] of labels) {
    const c = meet(h, island);
    expect.soft(c?.description, island).toBe(label);
    expect.soft(c?.opening, island).toContain(label);
    expect(c && "greeting" in c && c.greeting).toBeTruthy();
  }
  expect(h.seas["The Afterglow"]).toBeUndefined();
  expect(h.seas["The Small Hours"]).toBeUndefined();
  expect(offer(h, "Brake").more).toContain("steam, probably");
  expect(offer(h, "Alibi").turns?.join(" ")).toContain(
    "You're a Skeptic now, so you can tell that everybody in this town is lying. Probably.",
  );
});

it("takes Plongar hubward when he knows the captain can ride the edge", () => {
  const g = embark("run");
  winRide(g, 1);
  invite(g, "Well Away");
  const h = load(g);
  for (const place of h.world.islands.filter((i) => i.region === h.region)) {
    const start = load(h);
    respondAt(start, "Well Away", 0, place.name);
    const chase = pursuit(load(start));
    if (!chase) throw Error("no chase");
    const { x, y } = start.ship;
    const end = Math.hypot(
      chase.x + chase.left * Math.cos(chase.angle),
      chase.y + chase.left * Math.sin(chase.angle),
    );
    expect.soft(end, place.name).toBeLessThan(Math.hypot(x, y));
  }
});

it("passes Loosi's letter to Plongar and news from Plongar to Magda, in order", () => {
  const g = embark("post");
  winRide(g, 0);
  const h = load(g);
  invite(h, "Well Away");
  const answer = (g: Game, name: string, choice: number) => {
    const island = visitIsland(g, name).id;
    const cmd = { type: "respond", island, step: "conflict", choice } as const;
    const events = obey(g, cmd);
    if (g.claims.reply) events.push(...obey(g, cmd));
    return events
      .filter((e) => e.type === "claim-log")
      .map((e) => e.text)
      .join(" ");
  };
  expect(answer(h, "Well Away", 1)).toContain(
    "Loosi wrote to say I'd like you. She says that about her sauce.",
  );
  const k = load(h);
  invite(k, "Between");
  answer(k, "Between", 0);
  expect(answer(k, "Between", 0)).toContain(
    "There's been a letter about you, from Plongar to Magda Mostly.",
  );
});

function papers(forge: boolean) {
  const g = embark("papers");
  invite(g, "Blankograd");
  respondAt(g, "Blankograd", forge ? 1 : 0);
  for (const stop of forge ? ["Nul", "Kopirka", "Pechat"] : ["Slukh", "Nakhod", "Ochered"])
    respondAt(g, "Blankograd", 0, stop);
  if (!forge) respondAt(g, "Blankograd");
  return load(g);
}

it("brings the Firebrand to the motel, Corm, the Bureau and Lucky", () => {
  const g = papers(true);
  const motel = meet(g, "Twisted Pines Inn")?.opening;
  expect(motel).toContain("Matches, in the tray. Now the other matches.");
  expect(motel).toContain("I'd like to shake your hand.");
  expect(meet(g, "Wicker")?.opening).toContain("Corm asks you to smoke outside.");
  visitIsland(g, "Datum");
  expect(obey(g, { type: "conversation", scene: "ashore" })).toEqual([]);
  expect(obey(g, { type: "conversation", scene: "next", choice: 0 })).toEqual([]);
  expect(conversation(g)?.text).toContain(
    "They’ve heard about you. They clap a little longer, out of nerves.",
  );
  expect(wall(g).join(" ")).toContain("SHOES DEFINED");
});

it("makes Loosi hold on longer for a Bureaucrat", () => {
  const g = papers(false);
  invite(g, "Slurp");
  for (let i = 0; i < 5; i++) respondAt(g, "Slurp");
  expect(offer(g, "Slurp").text).not.toContain("turned in");
  respondAt(g, "Slurp");
  expect(offer(g, "Slurp").text).toContain("turned in");
});

it.each(["hunt", "bureaucrat"] as const)("carries %s through the warlords' terms", (cause) => {
  const g = cause === "hunt" ? embark("hunt") : papers(false);
  if (cause === "hunt") {
    pourOut(g);
    expect(wall(load(g)).join(" ")).toContain("BARTENDER LAST SEEN WEEPING");
  }
  const h = load(g);
  for (const name of ["Twisted Pines Inn", "Between", "Well Away", "Flue", "Bated"])
    invite(h, name);
  expect(offer(h, "Twisted Pines Inn").choices[0].costs?.coin).toBeGreaterThan(0);
  expect(offer(h, "Well Away").choices[1]?.says).toContain("Sign");
  respondAt(h, "Between");
  expect(offer(h, "Between").choices[0].says).toContain("Sign");
  respondAt(h, "Flue", 1);
  for (let i = 0; i < 3; i++) respondAt(h, "Flue", 2);
  expect(offer(h, "Flue").choices[2]?.says).toBe("Grug do it again if chimney nice.");
  visitIsland(h, "Bated");
  expect(visitTalk(h)?.speech.lines.join(" ")).toContain("Another ship will join me if we fight");
});

it.each(["Handrail", "Bureaucrat"])(
  "Skathe wants a charge or brings an escort after %s",
  (title) => {
    const g = title === "Bureaucrat" ? papers(false) : embark("charge");
    if (title === "Handrail") winRide(g, 0);
    invite(g, "Last Call");
    respondAt(g, "Last Call");
    respondAt(g, "Last Call");
    const h = load(g);
    invite(h, "Highwater");
    const fight = load(h);
    respondAt(fight, "Highwater");
    expect(fight.battle?.fighters.filter((f) => f.side === "them")).toHaveLength(2);
    respondAt(h, "Highwater", 1);
    expect(offer(h, "Highwater").choices[0].says).toBe("Lead the charge");
  },
);

it("lets a Skeptic pick out Frank at Blink", () => {
  const g = embark("frank");
  invite(g, "Twisted Pines Inn");
  respondAt(g, "Twisted Pines Inn", 0);
  const h = load(g);
  expect(meet(h, "Blink")?.opening).toMatch(/The one on the (left|right) is Frank,/);
  expect(offer(h, "Blink").choices.map((a) => a.says)).toContain("Have Frank sign");
});

it("introduces Captain Sarnai to Skathe when she comes aboard for her holiday", () => {
  const g = embark("holiday");
  respondAt(
    g,
    "Gants",
    offer(g, "Gants").choices.findIndex((a) => a.says === "Take Sarnai on"),
  );
  invite(g, "Last Call");
  respondAt(g, "Last Call");
  respondAt(g, "Last Call");
  const h = load(g);
  invite(h, "Highwater");
  respondAt(h, "Highwater", 1);
  expect(offer(h, "Highwater").choices[0].after).toContain(
    "Skathe and Captain Sarnai approve of each other at once. It is a little alarming.",
  );
});

it("keeps a Kopekiyan's papers, the date over Miss Tepid's bed and the Company's rates", () => {
  function raid(g: Game) {
    const place = visitIsland(g, "Blink");
    g.ship.anchored = false;
    g.ship.speed = 1;
    g.ship.hold.oil = 12;
    passClaims(g);
    const next = Number(g.seas["Finders Keepers"]?.facts.next);
    g.tick = next;
    passClaims(g);
    const c = claimCards(g).find((c) => c.card.choices.some((a) => a.says === "Board"));
    if (!c) throw Error(place.name);
    const choice = c.card.choices.findIndex((a) => a.says === "Board");
    obey(g, { type: "respond", island: c.island, step: c.step, choice });
    return { next, cost: g.seas["Finders Keepers"]?.facts.cost };
  }
  const g = papers(false);
  const tender = visitIsland(g, "Tender");
  expect(pleasure.landing?.(g, tender.id)?.lines.join(" ")).toContain(
    "Miss Tepid has it copied out over her bed.",
  );
  const plain = raid(embark("papers"));
  const price = raid(papers(true));
  expect(price.cost).toBeGreaterThan(Number(plain.cost));
  const papersRaid = raid(g);
  expect(papersRaid.cost).toEqual(plain.cost);
  expect(papersRaid.next).toBeGreaterThan(plain.next);
});

function enterCourt(g: Game, radius: number) {
  const land = visitIsland(g, "Forty Kings");
  const sea = g.world.regions[land.region];
  if (!sea) throw Error("No court");
  g.seas["Much Obliged"] = { ...blankSea(), arrived: true };
  Object.assign(g.ship, { x: sea.x + radius, y: sea.y, anchored: false });
}

function challenged(g: Game, seed: number) {
  enterCourt(g, court.patrolRadius);
  g.rng.s = seed;
  sail(g);
  return g.seas["Much Obliged"]?.facts.hail === "knight";
}

it("drops the chains for a Bureaucrat and makes the knights hesitate over a Firebrand", () => {
  const official = papers(false);
  enterCourt(official, court.chainRadius[0]);
  expect(sail(official)).toContainEqual({
    type: "claim-log",
    text: "They know who you are. The chain drops.",
  });
  // The same patrol roll falls between the two challenge rates.
  expect(challenged(embark("papers"), 0)).toBe(true);
  expect(challenged(papers(true), 0)).toBe(false);
});

it.each([0, 1] as const)("brings the outcome of the Ride to Agnes (%i)", (choice) => {
  const g = embark("tow");
  winRide(g, choice);
  const h = load(g);
  visitIsland(h, "Bated");
  const lines = visitTalk(h)?.speech.lines;
  const hm = "It says here that you go racing along the edge of the disc. Hm.";
  const hard =
    "People have written to me about you. Another ship will join me if we fight. If we don't, it will be a longer tow.";
  expect(lines).toContain(choice === 1 ? hm : hard);
  expect(lines).not.toContain(choice === 1 ? hard : hm);
});

it("finds Ogdo's unopened declaration after the mandate and the capture of Datum", () => {
  const g = embark("declaration");
  invite(g, "Ordan");
  const tena = g.seas.Tena;
  if (!tena) throw Error("missing Tena");
  tena.facts.victory = true;
  respondAt(g, "Ordan", 1);
  const h = load(g);
  expect(fleet(h)).toBe(fleet(embark("declaration")) + 1);
  expect(challenged(embark("declaration"), 1)).toBe(false);
  expect(challenged(load(h), 1)).toBe(true);
  h.ship.kind = "frigate";
  invite(h, "Datum");
  expect(visitTalk(h)?.speech.lines.join(" ")).not.toContain("Ogdo");
  respondAt(h, "Datum");
  const s = h.world.regions[h.region];
  if (!s) throw Error("missing seat");
  for (const [x, y] of [
    [400, 400],
    [1200, -800],
  ] as const) {
    Object.assign(h.ship, { anchored: false, x: s.x + x, y: s.y + y });
    passClaims(h);
  }
  expect(offer(h, "Datum").choices[0].says).toBe("Go to the office");
  respondAt(h, "Datum");
  expect(visitTalk(load(h))?.speech.lines.join(" ")).toContain(
    "Ogdo’s declaration of war is in Drab’s tray. Nobody has opened it.",
  );
});

it("puts a visit to Room 6 on the roll at the lighthouse", () => {
  const g = embark("room");
  invite(g, "Twisted Pines Inn");
  const first = offer(g, "Twisted Pines Inn").choices.findIndex(
    (a) => a.says === "I'M GOING FIRST!",
  );
  respondAt(g, "Twisted Pines Inn", first);
  const h = load(g);
  visitIsland(h, "The Light");
  expect(visitTalk(h)?.speech.lines.join(" ")).toContain(
    "The bed, in Greenwood. I don't want to talk about it. It was *lovely*, and I don't want to talk about it.",
  );
});
