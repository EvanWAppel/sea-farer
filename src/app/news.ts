import {
  against,
  amid,
  days,
  ISLAND_NEWS,
  STAGE_WORDS,
  start,
  WORRY,
} from "../content/empire-words";
import { FLEET_NOTICE } from "../content/fleet-words";
import { RECIPES } from "../content/goods";
import { HOLDING_NOTICE, stageNotice, TROUBLES } from "../content/holding-words";
import { BUILDINGS } from "../content/holdings";
import { ATTACK } from "../content/power-words";
import { holdingOn } from "../sim/holdings";
import { localIsland } from "../sim/industry";
import { bonusOf, outerBand, regionOf } from "../sim/regions";
import { troubleOn } from "../sim/stability";
import type { Game, GameEvent } from "../sim/state";
import { meansAt, type Raid, raidOn, worstOn } from "./empire";
import { asPercent } from "./orders";
import { crewName, crewRegion, officialName, officialRegion } from "./places";
import { shortOf } from "./powers";
import { official, remote } from "./the-united";
import { listed, listGoods } from "./words";

/** Things that happen on islands you hold, and to the regions they are in. */
export type IslandEvent = Extract<
  GameEvent,
  {
    type:
      | "claimed"
      | "holding-lost"
      | "stage"
      | "holding-hungry"
      | "built"
      | "made-at"
      | "raid-coming"
      | "raid"
      | "region-won"
      | "region-lost"
      | "office-open"
      | "office-shut"
      | "office-pay";
  }
>;

export interface News {
  text: string;
  /** Bad enough to slow the game down for. */
  urgent: boolean;
  /** Islands worth pointing out on the chart. */
  show: number[];
}

/** Events with the same kind are told together. */
export function kindOf(event: IslandEvent): string {
  switch (event.type) {
    case "stage":
      return `stage ${event.stage} ${event.worse}`;
    case "raid":
      return `raid ${event.held}`;
    case "holding-lost":
      return `lost ${event.why}`;
    // Raiders come to steal. Powers come to stay, and say whose they are.
    case "raid-coming":
      return event.by ? "attack" : event.type;
    case "office-shut":
      return `${event.type} ${event.why}`;
    default:
      return event.type;
  }
}

/** The pay of the offices is about nowhere, or everywhere. */
const placeOf = (event: IslandEvent) =>
  event.type === "office-pay" ? -1 : "region" in event ? event.region : event.island;

/** The latest event of each kind about each place, in the order they first came up. */
export function byKind(events: readonly IslandEvent[]): Map<string, IslandEvent[]> {
  const kinds = new Map<string, IslandEvent[]>();
  for (const event of events) {
    const others = kinds.get(kindOf(event)) ?? [];
    const at = others.findIndex((e) => placeOf(e) === placeOf(event));
    if (at < 0) others.push(event);
    else others[at] = event;
    kinds.set(kindOf(event), others);
  }
  return kinds;
}

/** Whether an event is still worth telling. A raid that has landed, or lost its island, isn't coming. */
export function isNews(game: Game, event: IslandEvent): boolean {
  if (event.type !== "raid-coming") return true;
  const raid = holdingOn(game, event.island)?.raid;
  return raid != null && raid.by === event.by;
}

const BAD = new Set<IslandEvent["type"]>([
  "holding-hungry",
  "raid-coming",
  "region-lost",
  "office-shut",
]);

function isUrgent(event: IslandEvent): boolean {
  if (event.type === "stage") return event.worse;
  if (event.type === "raid") return !event.held;
  if (event.type === "office-pay") return event.days < WORRY.pay;
  if (event.type === "holding-lost") return event.why !== null;
  return BAD.has(event.type);
}

/** One notice for events that are all of one kind. */
export function newsOf(game: Game, events: readonly IslandEvent[]): News {
  const [first] = events;
  if (!first) throw new Error("no news is not news");
  if (events.some((e) => "island" in e && remote(game, e.island))) {
    const text = events
      .map((e) => {
        if (!("island" in e) || !remote(game, e.island)) return sentence(game, e);
        const kind =
          e.type === "holding-hungry"
            ? "food"
            : e.type === "raid" || e.type === "raid-coming"
              ? "attack"
              : "well";
        return [officialName(game, e.island), official(kind)].join(" · ");
      })
      .join(" ");
    return { text, urgent: false, show: [] };
  }
  const show = first.type === "raid-coming" ? events.map(placeOf) : [];
  const what = events.length === 1 ? sentence(game, first) : summary(game, events, first);
  const text = [what, shipsLost(events)].filter(Boolean).join(" ");
  return { text, urgent: isUrgent(first), show };
}

/** The ships that went with islands that have been lost. */
function shipsLost(events: readonly IslandEvent[]): string {
  const ships = events.flatMap((e) => (e.type === "holding-lost" ? (e.ships ?? []) : []));
  const names = listed(ships.map((name) => `the ${name}`));
  return ships.length > 0 ? FLEET_NOTICE.lostShips(start(names), ships.length > 1) : "";
}

/**
 * What a place is called in a notice. One that stops the game has to be acted on, so its name is the
 * chart's, to find the place by. The rest is the log talking, and uses the crew's.
 */
function nameIn(
  game: Game,
  event: Extract<IslandEvent, { region: number } | { island: number }>,
): string {
  const official = isUrgent(event);
  if ("region" in event) return (official ? officialRegion : crewRegion)(game, event.region);
  return (official ? officialName : crewName)(game, event.island);
}

/** A raid as it stands now: a notice can be put together some time after the first warning. */
function raidNow(game: Game, { island }: { island: number }): Raid {
  const holding = holdingOn(game, island);
  const raid = holding && raidOn(game, holding);
  if (!raid) throw new Error(`no raid on its way to island ${island}`);
  return raid;
}

/** What happened in one place, what is wrong and what fixes it. */
function sentence(game: Game, event: IslandEvent): string {
  if (event.type === "region-won")
    return HOLDING_NOTICE.regionWon(nameIn(game, event), bonusOf(event.region));
  if (event.type === "region-lost")
    return HOLDING_NOTICE.regionLost(nameIn(game, event), bonusOf(event.region));
  if (event.type === "office-open") return HOLDING_NOTICE.officeOpen(nameIn(game, event));
  if (event.type === "office-shut")
    return HOLDING_NOTICE.officeShut(nameIn(game, event), event.why);
  if (event.type === "office-pay") return HOLDING_NOTICE.officePay(days(event.days));
  const { island } = event;
  const name = nameIn(game, event);
  const band = outerBand(game, regionOf(game, island));
  const holding = holdingOn(game, island);
  switch (event.type) {
    case "claimed":
      return ISLAND_NEWS.claimed[event.how](name);
    case "holding-lost":
      if (event.why === null) return ISLAND_NEWS.letGo(name);
      if (event.why === "revolt") return HOLDING_NOTICE.revolt(name, band);
      return ATTACK.lost(name, shortOf(event.why));
    case "stage": {
      const { stage, worse } = event;
      const what = holding && troubleOn(game, holding)?.what;
      const trouble = what && what in TROUBLES ? (what as keyof typeof TROUBLES) : null;
      return stageNotice({
        island: name,
        band,
        local: localIsland(game, island),
        stage,
        worse,
        trouble,
        turn: game.tick + island,
      });
    }
    case "holding-hungry":
      return HOLDING_NOTICE.hungry(name, band);
    case "built":
      return HOLDING_NOTICE.built(name, event.building);
    case "made-at":
      return HOLDING_NOTICE.made(name, RECIPES[event.recipe].name);
    case "raid-coming": {
      const { by, days, strength, defence, odds } = raidNow(game, event);
      const means = meansAt(game, [island]);
      if (!by) return ISLAND_NEWS.raidComing(name, days, strength, defence, means);
      const chances = ATTACK.odds(strength, defence, asPercent(odds));
      return `${ATTACK.coming(shortOf(by), name, days)} ${chances} ${against(means)}`;
    }
    case "raid":
      return event.held
        ? ISLAND_NEWS.raidHeld(name, event.hands)
        : ISLAND_NEWS.raidLost(name, event.hands, listGoods(event.lost));
  }
}

/** Several places at once: what happened to all of them, and where to find out more. */
function summary(game: Game, events: readonly IslandEvent[], { type }: IslandEvent): string {
  const names = listed(
    events.map((e) => {
      if ("region" in e) return nameIn(game, e);
      return "island" in e ? named(game, e, nameIn(game, e)) : "";
    }),
  );
  const [first] = events as [IslandEvent];
  switch (type) {
    case "claimed":
      return ISLAND_NEWS.claimed.many(names);
    case "holding-lost": {
      const { why } = first as Extract<IslandEvent, { type: "holding-lost" }>;
      if (why === null) return ISLAND_NEWS.letGo(names);
      return why === "revolt" ? ISLAND_NEWS.revolts(names) : ATTACK.lostMany(names, shortOf(why));
    }
    case "stage": {
      const { stage, worse } = first as Extract<IslandEvent, { type: "stage" }>;
      if (!worse || stage === "calm") return ISLAND_NEWS.better(names, STAGE_WORDS[stage]);
      return `${ISLAND_NEWS.worse[stage](names)} ${ISLAND_NEWS.seeAll}`;
    }
    case "holding-hungry":
      return ISLAND_NEWS.hungry(names);
    case "built":
      return ISLAND_NEWS.built(names);
    case "made-at":
      return ISLAND_NEWS.made(names);
    case "raid-coming": {
      const means = meansAt(game, events.map(placeOf));
      if (kindOf(first) !== "attack") return ISLAND_NEWS.raidsComing(names, means);
      return `${ATTACK.several(names)} ${against(means)}`;
    }
    case "raid":
      return kindOf(first) === "raid true"
        ? ISLAND_NEWS.raidsHeld(names)
        : ISLAND_NEWS.raidsLost(names);
    case "region-won":
      return ISLAND_NEWS.regionsWon(names);
    case "region-lost":
      return ISLAND_NEWS.regionsLost(names);
    case "office-open":
      return ISLAND_NEWS.officesOpen(names);
    case "office-shut":
      return ISLAND_NEWS.officesShut(names);
    case "office-pay":
      return sentence(game, first);
  }
}

/** An island in a list, with whatever sets it apart from the others. */
function named(game: Game, event: IslandEvent, name: string): string {
  if (event.type === "raid-coming") {
    const { by, days, strength, odds } = raidNow(game, event);
    if (!by) return ISLAND_NEWS.raidOn(name, days);
    return ATTACK.one(name, shortOf(by), days, strength, asPercent(odds));
  }
  if (event.type === "built") return ISLAND_NEWS.buildingOn(BUILDINGS[event.building].name, name);
  if (event.type !== "stage" || !event.worse) return name;
  const holding = holdingOn(game, event.island);
  const worst = holding && worstOn(game, holding);
  return worst ? `${name} (${amid(worst.label)})` : name;
}
