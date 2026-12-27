import { CLAIMING, EMPIRE, STAGE_WORDS, WORRY, WORST } from "../content/empire-words";
import { type Good, RECIPES } from "../content/goods";
import { COMFORTS, SHAKEN, TROUBLES } from "../content/holding-words";
import { BONUSES, BUILDINGS, CLAIM, GUARD, RAIDS, STAGES, type Stage } from "../content/holdings";
import { PORT } from "../content/text";
import { askingPrice, type Claim, claimsHere, depotHere, roomAt } from "../sim/holdings";
import type { Port } from "../sim/market";
import { portHere, toHand } from "../sim/port";
import * as raids from "../sim/raids";
import { bonusOf, controls, landOf, regionOf } from "../sim/regions";
import {
  appetiteOf,
  daysLeft,
  type Force,
  forcesOn,
  isHungry,
  isWorking,
  madeOn,
  troubleOn,
} from "../sim/stability";
import type { Game, Holding } from "../sim/state";
import { strengthOf } from "../sim/strength";
import type { Ring } from "../sim/world";
import { daysUntil, listGoods, namesOf, wordsFor } from "./words";

export const nameOf = (game: Pick<Game, "world">, island: number): string =>
  landOf(game, island).name;

/** Which ring an island is in. Nobody holds the hub. */
export function ringOf(game: Pick<Game, "world">, island: number): Exclude<Ring, "hub"> {
  const ring = game.world.regions[regionOf(game, island)]?.ring;
  if (!ring || ring === "hub") throw new Error(`island ${island} is no place to hold`);
  return ring;
}

const portOn = ({ world }: Pick<Game, "world">, island: number): Port | null =>
  world.ports.find((p) => p.island === island) ?? null;

/** Whether there is anything to go ashore for: a harbour, or an island that is yours. */
export const canLand = (game: Game): boolean => depotHere(game) !== null || portHere(game) !== null;

/** How many hands it would take for an island to feel safe, walls included. */
export function handsWanted(game: Game, { island, buildings }: Holding): number {
  return Math.ceil(GUARD[ringOf(game, island)] / (buildings.includes("fort") ? RAIDS.fort : 1));
}

export interface Raid {
  /** Days until it lands. */
  days: number;
  strength: number;
  defence: number;
  /** Chance from 0 to 1 that the island holds without the player. */
  odds: number;
}

export function raidOn(game: Game, holding: Holding): Raid | null {
  const { raid } = holding;
  if (!raid) return null;
  const defence = raids.defenceOf(game, holding);
  const odds = raids.holdOdds(defence, raid.strength);
  return { days: daysUntil(game, raid.lands), strength: raid.strength, defence, odds };
}

export interface Trouble {
  label: string;
  /** What is wrong and what fixes it, in a sentence. */
  says: string;
}

const isTrouble = (what: Force["what"]): what is keyof typeof TROUBLES => what in TROUBLES;

export const labelOf = (what: Force["what"]): string =>
  isTrouble(what) ? TROUBLES[what].label : COMFORTS[what].label;

/** The worst of what is wrong on an island, now or soon, or null if nothing is. */
export function worstOn(game: Game, holding: Holding): Trouble | null {
  const raid = raidOn(game, holding);
  if (raid && raid.odds < WORRY.odds)
    return { label: WORST.raid.label(raid.days), says: WORST.raid.says(raid.days) };
  const { lasts } = appetiteOf(game, holding);
  if (!isHungry(holding) && lasts < WORRY.food)
    return { label: WORST.food.label, says: WORST.food.says(lasts) };
  const what = troubleOn(game, holding)?.what;
  if (what && isTrouble(what)) {
    const { label, wrong, fix } = TROUBLES[what];
    return { label, says: WORST.trouble(wrong, fix) };
  }
  if (holding.stage === "calm") return null;
  return { label: WORST.shaken, says: WORST.trouble(SHAKEN.wrong, SHAKEN.fix) };
}

/**
 * Islands with the worst first: those about to lose to raiders, by when; then by stage, the ones
 * getting worse before the ones getting better, and by stability.
 */
export function worstFirst(game: Game): Holding[] {
  const key = (h: Holding) => {
    const raid = raidOn(game, h);
    const lands = raid && raid.odds < WORRY.odds ? raid.days : Number.MAX_VALUE;
    const drift = forcesOn(game, h).reduce((sum, f) => sum + f.by, 0);
    return [lands, 0 - STAGES.indexOf(h.stage), drift < 0 ? 0 : 1, h.stability] as const;
  };
  const keyed = game.holdings.map((holding) => ({ holding, key: key(holding) }));
  keyed.sort((a, b) => {
    const at = a.key.findIndex((v, i) => v !== b.key[i]);
    return at < 0 ? 0 : (a.key[at] as number) - (b.key[at] as number);
  });
  return keyed.map((k) => k.holding);
}

/** Everything the empire screen says about one island. */
export interface IslandReport {
  island: number;
  name: string;
  region: string;
  stability: number;
  stage: Stage;
  /** Days until it is lost if the player sails away now, or null if that is far off. */
  left: number | null;
  /** What moves its stability, in points a day, and what that comes to. */
  forces: { label: string; by: number }[];
  net: number;
  food: string;
  eats: string;
  hungry: boolean;
  hands: string;
  buildings: string;
  makes: string;
  workshop: string | null;
  raid: Raid | null;
  worst: Trouble | null;
}

function buildingsOn(game: Game, { buildings, building }: Holding): string {
  const names: string[] = buildings.map((id) => BUILDINGS[id].name);
  if (building)
    names.push(EMPIRE.building(BUILDINGS[building.id].name, daysUntil(game, building.ready)));
  return names.length > 0 ? names.join(", ") : EMPIRE.noBuildings;
}

/** The different goods an island's sites give. */
const goodsOn = (game: Game, island: number): Good[] => [...new Set(madeOn(game, island))];

function makingOn(game: Game, holding: Holding): string {
  if (!isWorking(holding)) return EMPIRE.idle;
  const { island, stores } = holding;
  const pays = portOn(game, island) ? [EMPIRE.pays] : [];
  const { grows, perDay } = appetiteOf(game, holding);
  const all = goodsOn(game, island);
  // It eats what it grows, and only the rest is put away.
  const goods = all.filter((g) => g !== "provisions" || grows >= perDay);
  const kept = goods.filter((g) => stores[g] < roomAt(holding));
  const made =
    all.length === 0
      ? EMPIRE.makesNothing
      : goods.length === 0
        ? EMPIRE.eaten
        : kept.length === 0
          ? EMPIRE.full
          : EMPIRE.goods(namesOf(kept));
  return [made, ...pays].join(". ");
}

function reportOn(game: Game, holding: Holding): IslandReport {
  const { island, garrison, job } = holding;
  const forces = forcesOn(game, holding);
  const { perDay, grows, lasts } = appetiteOf(game, holding);
  const wants = handsWanted(game, holding);
  const hungry = isHungry(holding);
  return {
    island,
    name: nameOf(game, island),
    region: game.world.regions[regionOf(game, island)]?.name ?? "",
    stability: holding.stability,
    stage: holding.stage,
    left: daysLeft(game, holding),
    forces: forces.map(({ what, by }) => ({ label: labelOf(what), by })),
    net: forces.reduce((sum, f) => sum + f.by, 0),
    food: hungry ? EMPIRE.foodless : EMPIRE.foodFor(lasts),
    eats: EMPIRE.eats(perDay, grows),
    hungry,
    hands: garrison >= wants ? EMPIRE.handsEnough(garrison) : EMPIRE.handsHere(garrison, wants),
    buildings: buildingsOn(game, holding),
    makes: makingOn(game, holding),
    workshop: job && `${RECIPES[job.recipe].name}. ${PORT.ready(daysUntil(game, job.ready))}`,
    raid: raidOn(game, holding),
    worst: worstOn(game, holding),
  };
}

export interface RegionReport {
  region: number;
  name: string;
  /** Islands that count toward it, home included, and those that don't for being in unrest. */
  counted: number;
  unrest: number;
  home: boolean;
  ours: boolean;
  bonus: { name: string; about: string };
}

/** Every region the player holds something in, home included: nearest to control first. */
export function regionReports(game: Game): RegionReport[] {
  const at = (island: number) => regionOf(game, island);
  const ids = [...new Set([at(game.home), ...game.holdings.map((h) => at(h.island))])];
  const reports = ids.map((region) => {
    const here = game.holdings.filter((h) => at(h.island) === region);
    const unrest = here.filter((h) => h.stage === "unrest").length;
    const home = at(game.home) === region;
    const { name, about } = BONUSES[bonusOf(region)];
    return {
      region,
      name: game.world.regions[region]?.name ?? "",
      counted: here.length - unrest + Number(home),
      unrest,
      home,
      ours: controls(game, region),
      bonus: { name, about },
    };
  });
  return reports.sort((a, b) => b.counted - a.counted || a.region - b.region);
}

export interface EmpireReport {
  islands: IslandReport[];
  regions: RegionReport[];
}

/** The whole empire. Looking ahead for every island is slow, so ask once and keep it. */
export function empireReport(game: Game): EmpireReport {
  return {
    islands: worstFirst(game).map((h) => reportOn(game, h)),
    regions: regionReports(game),
  };
}

/** The line on the HUD: how many islands, and the worst trouble on any. Null with none held. */
export function empireLine(
  game: Game,
): { count: string; worst: string | null; bad: boolean } | null {
  if (game.holdings.length === 0) return null;
  const count = EMPIRE.line(game.holdings.length);
  for (const holding of worstFirst(game)) {
    const worst = worstOn(game, holding);
    if (!worst) continue;
    const bad = holding.stage !== "calm" || holding.raid !== null;
    return { count, worst: EMPIRE.worst(nameOf(game, holding.island), worst.label), bad };
  }
  return { count, worst: null, bad: false };
}

/** An island you hold and are anchored at, in a line for its card. */
export function standingOf(game: Game, holding: Holding): string {
  const worst = worstOn(game, holding);
  return `${STAGE_WORDS[holding.stage]}. ${worst?.says ?? WORST.none}`;
}

/** One way of claiming the island here: what it costs and gives, and what is in the way. */
export interface Offer {
  how: Claim["how"];
  island: number;
  name: string;
  costs: string;
  gives: string;
  /** How the people who would mind look next to the player's ship. */
  defenders: string | null;
  bar: string | null;
}

// Raids and assaults are another branch's (T-405), and so is counting a port's defenders. Until it
// is merged there is no `militiaOf` to ask. Import it by name then.
const { militiaOf } = raids as object as {
  militiaOf?: (game: Game, island: number) => number;
};

function defendersOf(game: Game, island: number): string {
  if (!militiaOf) return CLAIMING.unknown;
  return wordsFor(militiaOf(game, island) / strengthOf(game.ship), CLAIMING.looks);
}

function costOf(game: Game, { how, island }: Claim): string {
  const { ways } = CLAIMING;
  if (how === "outpost") return ways.outpost.costs(listGoods(CLAIM.outpost));
  if (how === "force") return ways.force.costs;
  const goodwill = portOn(game, island)?.goodwill ?? 0;
  return ways.agreement.costs(askingPrice(goodwill), goodwill < 100);
}

function giftsOf(game: Game, { how, island }: Claim): string {
  const goods = goodsOn(game, island);
  const made = goods.length > 0 ? EMPIRE.goods(namesOf(goods)) : CLAIMING.nothing;
  if (how === "outpost") return `${made}.`;
  const all = `${made}; ${CLAIMING.gift}; ${CLAIMING.port}.`;
  return how === "force" ? `${all} ${CLAIMING.later}.` : all;
}

function barOn(game: Game, { bar, island }: Claim): string | null {
  if (!bar) return null;
  const port = portOn(game, island);
  const goodwill = port?.goodwill ?? 0;
  const missing = Object.entries(CLAIM.outpost).map(([good, n]) => {
    return [good, Math.max(0, n - toHand(game, good as Good))] as const;
  });
  return CLAIMING.bars[bar]({
    goodwill,
    lacks: namesOf(port?.lacks ?? []),
    coin: Math.max(0, askingPrice(goodwill) - game.coin),
    missing: listGoods(Object.fromEntries(missing)),
  });
}

/** Every way to claim something here. With two islands in reach, each way means the nearer one. */
export function offersHere(game: Game): Offer[] {
  const claims = claimsHere(game);
  return claims
    .filter((c, i) => claims.findIndex((o) => o.how === c.how) === i)
    .map((c) => ({
      how: c.how,
      island: c.island,
      name: CLAIMING.ways[c.how].name(nameOf(game, c.island)),
      costs: costOf(game, c),
      gives: giftsOf(game, c),
      defenders: c.how === "force" ? defendersOf(game, c.island) : null,
      bar: barOn(game, c),
    }));
}

/** The island held that the ship is anchored at, if the stores here are its own. */
export function ashoreOn(game: Game): Holding | null {
  return depotHere(game)?.holding ?? null;
}

/** Where raiders are headed, soonest first. */
export function raided(game: Game): number[] {
  return game.holdings
    .flatMap(({ island, raid }) => (raid ? [{ island, lands: raid.lands }] : []))
    .sort((a, b) => a.lands - b.lands)
    .map((r) => r.island);
}
