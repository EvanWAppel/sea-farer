import { BOATS, TRAFFIC } from "../../content/boats";
import type { Answer, SeaClaims, Step } from "../../content/claiming";
import { GOOD_IDS, GOODS } from "../../content/goods";
import {
  enoch,
  flint,
  funeral,
  grieve,
  notices,
  parts,
  pictures,
  places,
  queen,
  rules as r,
  SEA,
  scenes,
  words as w,
  why,
} from "../../content/seas/not-amused-words";
import { dist, polar, TAU, type Vec } from "../geometry";
import type { SeaTools } from "../sea-tools";
import { type Boat, dayOf, type Game, type GameEvent, secondsOf, ticksIn } from "../state";

const facts = (g: Game) => g.seas[SEA]?.facts;
const log = (text: string): GameEvent => ({ type: "claim-log", text });
function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error(SEA);
  return m;
}
function land(g: Game, id: number) {
  const i = g.world.islands.find((i) => i.id === id);
  if (!i) throw Error("Missing island");
  return i;
}
export const chart: NonNullable<SeaClaims["chart"]> = (world, add) => {
  const stop = world.regions.find((s) => s.name === SEA);
  if (!stop) throw Error(SEA);
  for (const [name, former] of Object.entries(places)) {
    const i = world.islands.find((i) => i.region === stop.id && i.name === former);
    if (!i) throw Error(former);
    i.name = name;
  }
  Object.assign(add(world, { x: stop.x + r.palace, y: stop.y }, r.palaceId), {
    name: "Composure",
    nick: w.nick,
  });
};

const speakers = { Composure: queen, Crape: enoch, "Long Face": grieve, "Hold Still": flint };
type Place = keyof typeof speakers;
export const landing: NonNullable<SeaClaims["landing"]> = (g, id) => {
  const f = facts(g);
  const place = land(g, id).name as Place;
  const index = Number(f?.funeral ?? 0);
  const part = funeral[index];
  // A call at the dye works needn't take the player to the service.
  if (place !== "Crape" && part) {
    return {
      speaker: w.title,
      scene: index === 0 ? notices.quay : notices.gate,
      lines: index === 0 ? [w.welcome, part.text] : [part.text],
      answers: part.answers.map((label, n) =>
        n === part.straight
          ? { label, reply: index + 1 === funeral.length ? [w.onions] : [] }
          : { label, reply: [w.crack], backAboard: true },
      ),
    };
  }
  if (!f?.[`met${id}`] && !g.claims.forced.includes(id) && !g.seas[SEA]?.bought.includes(id))
    return { scene: scenes[place], lines: [speakers[place].first] };
};
export const onTalk: NonNullable<SeaClaims["onTalk"]> = (g, kind, id, choice) => {
  if (kind !== "landing" || id === undefined) return;
  const f = memory(g).facts;
  const index = Number(f.funeral ?? 0);
  if (choice === null) f[`met${id}`] = true;
  else f.funeral = funeral[index]?.straight === choice ? index + 1 : 0;
};
export const welcome: NonNullable<SeaClaims["welcome"]> = (g, person, _perks, id) => {
  const m = g.seas[SEA],
    f = m?.facts;
  const place = person.island as Place;
  const publicLaw = f?.end === "public";
  const palace = place === "Composure";
  if (palace && f?.funeral !== funeral.length) return { line: notices.gate, opening: notices.quay };
  const opening = [
    person.opening,
    palace && publicLaw ? w.blinds : scenes[place],
    !publicLaw && f?.funeral === funeral.length && w.distant,
    palace && f?.end === "private" && w.light,
    place === "Long Face" && f?.end && (publicLaw ? w.school : w.badge),
  ]
    .filter(Boolean)
    .join(" ");
  return {
    opening,
    ...(place === "Crape" &&
      m?.answers[id] !== undefined &&
      !g.claims.forced.includes(id) && { line: enoch.gone }),
  };
};
export const visit: NonNullable<SeaClaims["visit"]> = (g, id) => {
  const place = land(g, id).name as Place;
  if (place === "Composure" && facts(g)?.funeral !== funeral.length) return;
  const entries = [[w.king, speakers[place].king]] as [string, string][];
  if (place === "Composure") entries.push([w.law, comic(g) ? w.laugh : queen.law]);
  if (place === "Hold Still") entries.push([w.key, flint.key]);
  const news = place === "Long Face" ? [w.widow, w.quill] : place === "Crape" ? [w.lenny] : [];
  return {
    label: w.ask,
    lines: news.length ? news : [place === "Hold Still" ? notices.vault : queen.greeting],
    answers: [
      ...entries.map(([label, line]) => ({ label, reply: [line] })),
      { label: w.leave, reply: [] },
    ],
  };
};

function pasture(g: Game, { atCoast }: SeaTools) {
  if (!g.ship.anchored) return;
  return g.world.islands.find(
    (i) => (i.id === g.home || g.holdings.some((h) => h.island === i.id)) && atCoast(i, g.ship),
  );
}
export function canOffer(g: Game, id: number, step: number, tools: SeaTools) {
  if (step !== 1) return true;
  const island = land(g, id);
  if (island.name === "Crape") return !!pasture(g, tools);
  const shelf = tools.watersOf(g.world).shelves[island.region];
  return !!shelf && !tools.isWithin(shelf, g.ship.x, g.ship.y);
}
export function deliver(g: Game, _id: number, tools: SeaTools): Step | undefined {
  const i = pasture(g, tools);
  if (i)
    return {
      text: w.ashore,
      where: { island: i.name },
      choices: [
        {
          says: w.sheepHere,
          after: i.id === g.home ? w.bow : w.sheep,
          take: [w.yellow],
          picture: pictures.sheep,
        },
      ],
    };
}
export const answer: NonNullable<SeaClaims["onAnswer"]> = (g, { island, step, choice }, tools) => {
  const m = memory(g);
  if (step === "conflict") {
    m.facts.end = choice === 0 ? "public" : "private";
    // Leave room among the three notices for the laugh, the burial and the perk.
    if (choice === 0) return [log(w.laugh), log(m.pressed ? w.burial : `${w.burial} ${w.spare}`)];
  }
  if (step !== 1) return [];
  if (land(g, island).name === "Crape") {
    const i = pasture(g, tools);
    if (!i) throw Error("Missing pasture");
    m.facts.sheep = i.id;
    return [log(i.id === g.home ? w.bow : w.sheep)];
  }
  const until = g.tick + ticksIn(r.hour),
    events: GameEvent[] = [];
  while (g.tick < until) {
    g.tick++;
    events.push(...tools.passQueues(g));
  }
  return events;
};
export const prepare: NonNullable<NonNullable<SeaClaims["conflict"]>["prepare"]> = (
  g,
  conflict,
  _perks,
  shore,
) => {
  const m = memory(g);
  if (shore !== conflict.island || m.facts.funeral !== funeral.length) return;
  const index = Number(m.facts.voice ?? 0);
  const part = parts[index];
  if (!part) return { ...conflict, scene: m.pressed ? notices.vault : w.vault };
  const photo = g.world.islands.some(
    (i) => i.name === "Hold Still" && m.answers[i.id] !== undefined,
  );
  const right: Answer = {
    says: part.right,
    act: (game) => {
      memory(game).facts.voice = index + 1;
      return [];
    },
  };
  const wrong: Answer = { says: part.wrong, after: queen.wrong, act: () => [log(w.retry)] };
  const turns =
    index === 0
      ? [...(photo ? [queen.photo] : []), queen.confession, part.question]
      : [part.question];
  return {
    text: part.question,
    ...(index === 0 && { scene: w.coffin }),
    turns,
    hideButton: true,
    choices: index === 1 ? [right, wrong] : [wrong, right],
  };
};

export const owned = (g: Game, name = g.called) => !!facts(g)?.[`sails:${name}`];
export const raised = (g: Game) => owned(g) && facts(g)?.raised === g.called;
export function fit(g: Game, tools: SeaTools, sea: SeaClaims) {
  const f = tools.remember(g, sea).facts;
  f[`sails:${g.called}`] = true;
  f.raised = g.called;
  return [log(w.raised)];
}
export const activities: NonNullable<SeaClaims["activities"]> = (g) => {
  if (!owned(g)) return [];
  const up = raised(g);
  return [
    {
      island: "Crape",
      card: {
        text: up ? w.raised : w.lowered,
        where: "anywhere",
        deferAfterClaim: true,
        speaker: { name: w.sails, description: w.sails, portrait: "" },
        choices: [
          {
            says: up ? w.lower : w.raise,
            after: up ? w.lowered : w.raised,
            act(game) {
              const f = memory(game).facts;
              if (up) delete f.raised;
              else f.raised = game.called;
              return [log(up ? w.lowered : w.raised)];
            },
          },
        ],
      },
    },
  ];
};
const stopsShips = (b: Boat) =>
  BOATS[b.kind].tolls || (b.kind === "patrol" && b.captain === undefined);
export function passage(g: Game, b: Boat) {
  return raised(g) && stopsShips(b) && facts(g)?.[`witness${b.id}`] !== dayOf(g);
}
export function salute(g: Game): GameEvent[] {
  const f = memory(g).facts;
  if (raised(g) && g.boats.some((b) => dist(g.ship, b.ship) <= TRAFFIC.hail && passage(g, b))) {
    if (f.hats) return [];
    f.hats = true;
    return [log(w.hats)];
  }
  delete f.hats;
  return [];
}
export function fire(g: Game) {
  if (!raised(g)) return;
  const f = memory(g).facts;
  delete f.raised;
  for (const b of g.boats)
    if (
      stopsShips(b) &&
      (dist(b.ship, g.ship) <= TRAFFIC.sight || g.battle?.fighters.some((i) => i.boat === b.id))
    )
      f[`witness${b.id}`] = dayOf(g);
}
export const comic = (g: Game) => facts(g)?.end === "public";
export function report(g: Game, id: number) {
  const f = facts(g);
  const sheep = f?.sheep === id ? (id === g.home ? w.bow : w.sheep) : undefined;
  const reason = g.seas[SEA]?.reason;
  if (reason != null && land(g, id).name === "Coalhole")
    return [sheep, w.switch(why[reason + 1]?.[0] ?? "")].filter(Boolean).join(" ");
  return sheep;
}
export const anchor: NonNullable<SeaClaims["onAnchor"]> = (g, id, tools) => {
  const f = memory(g).facts;
  if (f.end !== "private" || f[`told${id}`]) return;
  const here = land(g, id);
  const port = g.world.ports.reduce((best, p) =>
    dist(here, land(g, p.island)) < dist(here, land(g, best.island)) ? p : best,
  );
  const market = tools.termsFor(g, port);
  const good = GOOD_IDS.find((k) => market.stock[k] && market.usual[k]);
  if (!good) return;
  f[`told${id}`] = true;
  return [
    log(w.quote(land(g, port.island).name, GOODS[good].name, tools.priceOf(market, good).buy)),
  ];
};

export function hearses(g: Game, centre: Vec) {
  const off = polar((secondsOf(g) * TAU) / r.hearsePeriod, r.hearseOrbit);
  return [
    { x: centre.x + off.x, y: centre.y + off.y },
    { x: centre.x - off.x, y: centre.y - off.y },
  ];
}
export function dye(g: Game) {
  return g.world.islands.find((i) => i.name === "Crape");
}
export function inFog(g: Game) {
  if (g.world.regions[g.region]?.name !== SEA) return false;
  const i = dye(g);
  return !!i && dist(g.ship, i) < r.fog;
}
export const effects: NonNullable<SeaClaims["effects"]> = (g, e) => {
  if (raised(g)) e.speed *= r.speed;
  if (inFog(g)) e.sight *= r.sight;
};
export function sail(g: Game): GameEvent[] {
  const f = memory(g).facts,
    events: GameEvent[] = [];
  const centre = g.world.regions[g.region];
  if (!centre || g.ship.anchored) return events;
  if (inFog(g) && !f.fog) {
    events.push(log(w.fog));
    f.fog = true;
  }
  if (!inFog(g)) delete f.fog;
  if (hearses(g, centre).some((p) => dist(p, g.ship) < r.clearance)) {
    if (!f.yielding) events.push(log(w.hearse));
    f.yielding = true;
    g.ship.speed = 0;
  } else delete f.yielding;
  return events;
}
export function valid(g: Game) {
  const f = facts(g);
  if (!f) return false;
  const local = g.world.islands.filter((i) => g.world.regions[i.region]?.name === SEA);
  return Object.entries(f).every(([key, v]) => {
    if (key === "funeral" || key === "voice")
      return (
        typeof v === "number" &&
        Number.isInteger(v) &&
        v >= 0 &&
        v <= (key === "voice" ? parts : funeral).length
      );
    if (key === "sheep") return g.world.islands.some((i) => i.id === v);
    if (key === "end")
      return (
        (v === "private" || v === "public") &&
        g.claims.conflicts.some(
          (c) => c.result === v && local.some((i) => i.id === c.island && i.name === "Composure"),
        )
      );
    if (key === "raised") return typeof v === "string" && f[`sails:${v}`] === true;
    if (key === "fog" || key === "yielding" || key === "hats" || key.startsWith("sails:"))
      return v === true;
    if (/^witness\d+$/.test(key)) return Number.isInteger(v) && Number(v) > 0;
    if (key.startsWith("met")) return v === true && local.some((i) => key === `met${i.id}`);
    return v === true && g.world.islands.some((i) => key === `told${i.id}`);
  });
}
