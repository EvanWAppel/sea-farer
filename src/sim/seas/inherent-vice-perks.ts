import type { Answer, SeaClaims, Step, TalkKind } from "../../content/claiming";
import { GOODS } from "../../content/goods";
import * as registry from "../../content/seas";
import {
  ALIBI,
  places as p,
  people,
  rules as r,
  SEA,
  words as w,
} from "../../content/seas/inherent-vice-words";
import { UR_SHOP } from "../../content/ur-goods";
import { dist } from "../geometry";
import type { SeaTools } from "../sea-tools";
import { type Game, type GameEvent, ticksIn } from "../state";
import type { Island } from "../world";
import { checkFront } from "./inherent-vice-water";

function written(world: Game["world"], id: number): SeaClaims | undefined {
  return Object.values(registry).find((s) => s.sea === world.regions[id]?.name);
}

const log = (text: string): GameEvent => ({ type: "claim-log", text });
const memory = (g: Game) => g.seas[SEA]?.facts;
const bill = (region: number) => `bill:${region}`;
function lead(g: Game, land: Island) {
  const sea = written(g.world, land.region);
  const original = sea?.contacts?.find((c) => c.island === land.name);
  if (!original) return;
  const contact = sea?.contact?.(g, original) ?? original;
  const problem = sea?.problems.find((c) => c.island === land.name);
  const entry = g.claims.problems.find((c) => c.island === land.id);
  const step = problem?.steps[entry?.step ?? 0];
  // Reuse the contact's current request. Never read out a conflict answer.
  const request =
    step && "choices" in step && !entry?.claimed ? step.choices[0].says : contact.description;
  return [contact.name, request].join(" · ");
}
function report(says: string, result: string): Answer {
  return {
    says,
    who: people.Lucky,
    after: `${w.found} ${result}`,
    act(g) {
      const f = memory(g);
      if (!f) throw Error("missing account");
      f[bill(g.region)] = g.tick + ticksIn(r.days);
      return [log(result)];
    },
  };
}
export function enquiries(g: Game, _tools: SeaTools, here?: Island) {
  const f = memory(g);
  if (
    f?.end !== "closed" ||
    bill(g.region) in f ||
    here?.name === ALIBI ||
    g.world.regions[g.region]?.ring === "hub"
  )
    return [];
  const nearest = g.world.islands.toSorted((a, b) => dist(a, g.ship) - dist(b, g.ship));
  const markets = nearest.flatMap((i) => {
    const port = g.world.ports.find((port) => port.island === i.id);
    return port?.lacks.length ? [{ buyer: i, market: port }] : [];
  });
  const match =
    markets.find(({ market }) => market.lacks.some((good) => g.ship.hold[good] > 0)) ?? markets[0];
  if (!match) return [];
  const { buyer, market } = match;
  const good = market?.lacks.find((good) => g.ship.hold[good] > 0) ?? market?.lacks[0];
  if (!good) return [];
  const choices: [Answer, ...Answer[]] = [
    report(p.buyer, [buyer.name, GOODS[good].name].join(" · ")),
  ];
  for (const island of nearest) {
    const parts = written(g.world, island.region)?.wares?.[island.name];
    const part = parts?.find((s) =>
      typeof s === "string"
        ? s === "lamp" || s === "strakes"
        : "gives" in s && "gear" in s.gives && (!s.available || s.available(g)),
    );
    if (!part) continue;
    choices.push(
      report(
        p.part,
        [island.name, typeof part === "string" ? UR_SHOP.names[part] : part.name].join(" · "),
      ),
    );
    break;
  }
  if (here) {
    const info = lead(g, here);
    if (info) choices.push(report(p.contact, info));
  }
  const card: Step = { text: p.looking, speaker: people.Lucky, choices, where: "anywhere" };
  return [{ island: ALIBI, card }];
}

export function alongside(g: Game) {
  const f = memory(g);
  if (
    f?.end !== "open" ||
    g.ship.anchored ||
    f[`visit:${g.region}`] ||
    g.world.regions[g.region]?.name === SEA
  )
    return;
  return {
    kind: "encounter" as const,
    speaker: people.Lucky.name,
    scene: p.visit,
    lines: [w.along, w.barrel, w.get, w.leaving, p.food],
  };
}
export function talked(
  g: Game,
  kind: TalkKind,
  _id: number | undefined,
  _choice: number | null,
  { passQueues }: SeaTools,
) {
  const f = memory(g);
  if (!f || kind !== "encounter") return;
  f[`visit:${g.region}`] = true;
  const until = g.tick + ticksIn(r.delay),
    events: GameEvent[] = [];
  while (g.tick < until) {
    g.tick++;
    events.push(...passQueues(g));
  }
  g.ship.hold.provisions = Math.max(0, g.ship.hold.provisions - r.bite);
  return events;
}
export function insight(g: Game, id: number) {
  const f = memory(g);
  if (f?.end !== "open" || f[`met:${id}`]) return;
  const land = g.world.islands.find((i) => i.id === id);
  if (!land) return;
  const hint = lead(g, land);
  if (!hint) return;
  f[`met:${id}`] = true;
  const events = [log(`${people.Dot.name} · ${hint}`)];
  if (!f.spoken) {
    events.unshift(log(w.insight));
    f.spoken = true;
  }
  return events;
}
export function markup(g: Game, id: number) {
  return memory(g)?.[`met:${id}`] ? -r.discount : 0;
}
export function accounts(g: Game) {
  const events = checkFront(g);
  const m = g.seas[SEA];
  if (!m || m.settled === null) return events;
  const f = m.facts;
  if (f.end === "closed") {
    for (const region of g.world.regions) {
      const key = bill(region.id),
        due = f[key];
      if (typeof due !== "number" || g.tick < due) continue;
      events.push(log(w.bill));
      f[key] = true;
      f.owed = Number(f.owed ?? 0) + r.bill;
    }
  }
  if (f.end === "open") {
    const earned = Math.floor(((g.tick - m.settled) * r.wage) / ticksIn(1));
    if (earned > Number(f.earned ?? 0)) {
      f.owed = Number(f.owed ?? 0) + earned - Number(f.earned ?? 0);
      f.earned = earned;
    }
  }
  if (typeof f.owed === "number" && f.owed > 0) {
    const payment = Math.min(g.coin, f.owed);
    g.coin -= payment;
    f.owed -= payment;
  }
  return events;
}
