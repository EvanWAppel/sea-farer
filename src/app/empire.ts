import { CLAIM_WORDS } from "../content/claiming";
import {
  against,
  CLAIMING,
  EMPIRE,
  type Means,
  OFFICES,
  STAGE_WORDS,
  WORRY,
  WORST,
} from "../content/empire-words";
import type { Good } from "../content/goods";
import { COMFORTS, SHAKEN, TROUBLES } from "../content/holding-words";
import {
  BONUSES,
  BUILDINGS,
  CLAIM,
  GUARD,
  RAIDS,
  STABILITY,
  STAGES,
  type Stage,
  SUPPLY,
} from "../content/holdings";
import { ANSWERS } from "../content/hub";
import { ATTACK, FORCE } from "../content/power-words";
import { OPINION, POWER_IDS, type PowerId } from "../content/powers";
import { isArmed } from "../sim/battle";
import { awayFromShip, purchasePrice, storyOn } from "../sim/claiming";
import {
  askingPrice,
  type Claim,
  claimsHere,
  type Depot,
  depotHere,
  depotOn,
  holdingOn,
  missingForOutpost,
  premium,
  roomAt,
  takeIsland,
} from "../sim/holdings";
import type { Port } from "../sim/market";
import { duesIn, duesOf, isTended, officeIn, officePay, payLasts, whyShut } from "../sim/offices";
import { openPortHere } from "../sim/port";
import { powerOf } from "../sim/powers";
import { defenceOf, guardOff, holdOdds, militiaOf } from "../sim/raids";
import { bonusOf, controls, countsAsSea, holdsRegion, outerBand, regionOf } from "../sim/regions";
import { patrolOver } from "../sim/routes";
import { written } from "../sim/sea-memory";
import {
  appetiteOf,
  daysLeft,
  type Force,
  forcesOn,
  isHungry,
  islandsMinded,
  isWorking,
  madeOn,
  strainOn,
  troubleOn,
} from "../sim/stability";
import type { Game, Holding } from "../sim/state";
import { strengthNow } from "../sim/strength";
import { callersAt } from "./callers";
import { joinersAgainst } from "./company";
import { visitHere } from "./contact";
import { asPercent } from "./orders";
import { officialName, officialRegion } from "./places";
import { broken, ownerOf, shortOf, warWords } from "./powers";
import { queueLine } from "./queue";
import { official, remote } from "./the-united";
import { daysUntil, listed, listGoods, namesOf, wordsFor } from "./words";

const portOn = ({ world }: Pick<Game, "world">, island: number): Port | null =>
  world.ports.find((p) => p.island === island) ?? null;

/** A harbour, a holding or a visit to a contact on an open shore. */
export const canLand = (game: Game): boolean =>
  !awayFromShip(game) &&
  (depotHere(game) !== null || openPortHere(game) !== null || visitHere(game) !== null);

/** How many hands it would take for an island to feel safe, walls included. */
export function handsWanted(game: Game, { island, buildings }: Holding): number {
  return Math.ceil(
    GUARD[outerBand(game, regionOf(game, island))] / (buildings.includes("fort") ? RAIDS.fort : 1),
  );
}

export interface Raid {
  /** Days until it lands. */
  days: number;
  strength: number;
  defence: number;
  /** How much of that is captains of the player's on patrol. */
  patrol: number;
  /** Chance from 0 to 1 that the island holds without the player. */
  odds: number;
  /** The power it belongs to, or null for raiders, who only come to steal. */
  by: PowerId | null;
}

export function raidOn(game: Game, holding: Holding): Raid | null {
  const { raid } = holding;
  if (!raid) return null;
  const defence = defenceOf(game, holding);
  const odds = holdOdds(defence, raid.strength);
  return {
    days: daysUntil(game, raid.lands),
    strength: raid.strength,
    defence,
    patrol: patrolOver(game, regionOf(game, holding.island)),
    odds,
    by: raid.by ?? null,
  };
}

/** What there is to meet raiders with. In a list of islands, a fort counts once each has or is building one. */
export function meansAt(game: Game, islands: readonly number[]): Means {
  const fort = islands.every((id) => {
    const holding = holdingOn(game, id);
    return holding?.buildings.includes("fort") || holding?.building?.id === "fort";
  });
  return { armed: isArmed(game.ship), fort };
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
  if (raid?.by && raid.odds < WORRY.odds) {
    const { by, days, strength, defence, odds } = raid;
    const chances = ATTACK.odds(strength, defence, asPercent(odds));
    return {
      label: ATTACK.label(shortOf(by), days, asPercent(odds)),
      says: `${ATTACK.says(shortOf(by), days, chances)} ${against(meansAt(game, [holding.island]))}`,
    };
  }
  if (raid && raid.odds < WORRY.odds) {
    const { label, odds, says } = WORST.raid;
    const how = wordsFor(raid.odds, odds);
    return {
      label: label(raid.days),
      says: says(raid.days, how, meansAt(game, [holding.island])),
    };
  }
  const { lasts } = appetiteOf(game, holding);
  if (!isHungry(holding, game) && lasts < WORRY.food)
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
  /** What comes of sailing away now. Null with a raid on its way, which is anybody's guess. */
  leaving: string | null;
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
  /** Captains who call there, or look after it. */
  captains: string[];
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

/** What an island puts away, and how much of it in a day. It eats what it grows first. */
function keptOn(game: Game, holding: Holding): { goods: Good[]; perDay: number } {
  const { grows, perDay } = appetiteOf(game, holding);
  const goods = goodsOn(game, holding.island).filter((g) => g !== "provisions" || grows >= perDay);
  return { goods, perDay: goods.length > 0 ? SUPPLY.makes - grows : 0 };
}

function makingOn(game: Game, holding: Holding): string {
  if (!isWorking(holding)) return EMPIRE.idle;
  const { island } = holding;
  const stores = holding.link === null ? holding.stores : game.stores;
  const pays = portOn(game, island) ? [EMPIRE.pays] : [];
  const { goods, perDay } = keptOn(game, holding);
  const fits = goods.filter((g) => stores[g] < roomAt(holding, game));
  const made =
    goodsOn(game, island).length === 0
      ? EMPIRE.makesNothing
      : goods.length === 0
        ? EMPIRE.eaten
        : fits.length === 0
          ? EMPIRE.full
          : EMPIRE.goods(namesOf(fits), perDay);
  return [made, ...pays].join(". ");
}

/** What each hand stationed on an island eats in a day there. */
export function eachEats(game: Game, holding: Holding): number {
  const more = { ...holding, garrison: holding.garrison + 1 };
  return appetiteOf(game, more).perDay - appetiteOf(game, holding).perDay;
}

function leavingOf(game: Game, holding: Holding): string | null {
  const left = daysLeft(game, holding);
  const paid = payLasts(game);
  if (left !== null && left > paid && isTended(game, regionOf(game, holding.island)))
    return OFFICES.left(paid);
  // Looking ahead counts patrols, but nothing that anybody would bring.
  if (left !== null) return EMPIRE.left(left);
  return holding.raid ? null : EMPIRE.safe;
}

function reportOn(game: Game, holding: Holding): IslandReport {
  const { island, garrison } = holding;
  if (remote(game, island)) {
    const text = official(holding.raid ? "attack" : isHungry(holding, game) ? "food" : "well");
    return {
      island,
      name: [officialName(game, island), text].join(" · "),
      region: officialRegion(game, regionOf(game, island)),
      stability: STABILITY.max,
      stage: "calm",
      leaving: null,
      forces: [],
      net: 0,
      food: text,
      eats: "",
      hungry: false,
      hands: "",
      buildings: buildingsOn(game, holding),
      makes: "",
      workshop: null,
      captains: callersAt(game, island),
      raid: null,
      worst: null,
    };
  }
  const forces = forcesOn(game, holding);
  const { perDay, grows, given, lasts } = appetiteOf(game, holding);
  const wants = handsWanted(game, holding);
  const hungry = isHungry(holding, game);
  return {
    island,
    name: officialName(game, island),
    region: officialRegion(game, regionOf(game, island)),
    stability: holding.stability,
    stage: holding.stage,
    leaving: leavingOf(game, holding),
    forces: forces.map(({ what, by }) => ({ label: labelOf(what), by })),
    net: forces.reduce((sum, f) => sum + f.by, 0),
    food: given > 0 ? OFFICES.food : hungry ? EMPIRE.foodless : EMPIRE.foodFor(lasts),
    eats: EMPIRE.eats(perDay, grows),
    hungry,
    hands: garrison >= wants ? EMPIRE.handsEnough(garrison) : EMPIRE.handsHere(garrison, wants),
    buildings: buildingsOn(game, holding),
    makes: makingOn(game, holding),
    workshop: queueLine(game, depotOn(game, island) as Depot),
    captains: callersAt(game, island),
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
  /** Whether it looks after itself, and if not, why not. Null if that isn't on offer yet. */
  office: string | null;
}

/** How the office of a region is getting on, or what one would do. */
export function officeWords(game: Game, region: number): string | null {
  const office = officeIn(game, region);
  if (!office) return controls(game, region) ? OFFICES.none : null;
  const { island, ready } = office;
  if (ready !== null) return OFFICES.coming(officialName(game, island), daysUntil(game, ready));
  const why = whyShut(game, region);
  if (why && why !== "lost") return OFFICES.shut[why];
  return OFFICES.open(duesIn(game)[region] as number);
}

/** Every region the player holds something in, home included: nearest to control first. */
export function regionReports(game: Game): RegionReport[] {
  const at = (island: number) => regionOf(game, island);
  const ids = [...new Set([at(game.home), ...game.holdings.map((h) => at(h.island))])];
  const seas = ids.filter((id) => countsAsSea(game.world.regions[id]));
  const reports = seas.map((region) => {
    const here = game.holdings.filter((h) => at(h.island) === region);
    const unrest = here.filter((h) => h.stage === "unrest").length;
    const home = at(game.home) === region;
    const { name, about } = BONUSES[bonusOf(region)];
    return {
      region,
      name: officialRegion(game, region),
      counted: here.length - unrest + Number(home),
      unrest,
      home,
      ours: controls(game, region),
      bonus: { name, about },
      office: officeWords(game, region),
    };
  });
  return reports.sort((a, b) => b.counted - a.counted || a.region - b.region);
}

export interface EmpireReport {
  islands: IslandReport[];
  regions: RegionReport[];
  /** How many of those are the player's, next to what opens the hub, */
  control: string;
  /** what the ones that look after themselves send and cost, if any do, */
  bill: string | null;
  /** and what the machine pays, if it does. */
  machine: string | null;
}

/** The whole empire. Looking ahead for every island is slow, so ask once and keep it. */
export function empireReport(game: Game): EmpireReport {
  const regions = regionReports(game);
  const ours = regions.filter((r) => r.ours).length;
  const open = regions.filter((r) => isTended(game, r.region)).length;
  return {
    islands: worstFirst(game).map((h) => reportOn(game, h)),
    regions,
    control: (game.hub.stage === "sealed" ? OFFICES.toWin : OFFICES.control)(ours),
    bill: open > 0 ? OFFICES.bill(open, duesOf(game), officePay(game), payLasts(game)) : null,
    machine: game.hub.answer === "keep" ? OFFICES.machine(ANSWERS.keep.coin) : null,
  };
}

/** How many islands the player can keep an eye on, next to how many they have to. */
export function comfortOf(game: Game): { says: string; isOver: boolean } {
  const { held, most } = islandsMinded(game);
  const strain = strainOn(game);
  const isOver = strain > 0;
  const tended = game.holdings.length - held;
  const says = isOver ? EMPIRE.over(held, most, asPercent(strain)) : EMPIRE.comfort(held, most);
  return { says: tended > 0 ? `${says} ${EMPIRE.tended(tended)}` : says, isOver };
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
    if (remote(game, holding.island))
      return { count, worst: reportOn(game, holding).name, bad: false };
    const bad = holding.stage !== "calm" || holding.raid !== null;
    return { count, worst: EMPIRE.worst(officialName(game, holding.island), worst.label), bad };
  }
  return { count, worst: null, bad: false };
}

/** An island you hold and are anchored at, in a line for its card. */
export function standingOf(game: Game, holding: Holding): string {
  const worst = worstOn(game, holding);
  const callers = callersAt(game, holding.island).map((c) => `${c}.`);
  return [`${STAGE_WORDS[holding.stage]}.`, worst?.says ?? WORST.none, ...callers].join(" ");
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
  /** Who would join in on either side of an attack, if anybody would. */
  company: string | null;
  bar: string | null;
  /** The power it belongs to, if one holds it, */
  by: PowerId | null;
  /** and if taking it would start a war, what to say when asking again. */
  war: string | null;
}

function defendersOf(game: Game, island: number): string {
  return wordsFor(militiaOf(game, island) / strengthNow(game), CLAIMING.looks);
}

function companyAt(game: Game, island: number): string | null {
  const { you, them } = joinersAgainst(game, guardOff(game, island));
  return [them, you].filter(Boolean).join(" ") || null;
}

function costOf(game: Game, { how, island }: Claim): string {
  const { ways } = CLAIMING;
  if (how === "outpost") return ways.outpost.costs(listGoods(CLAIM.outpost));
  if (how === "force") {
    const costs = written(game.world, regionOf(game, island))?.peaceful
      ? [CLAIMING.showOfForce]
      : [ways.force.costs, ...grudges(game, island)];
    if (storyOn(game.world, island)) costs.push(CLAIM_WORDS.force);
    return costs.join(". ");
  }
  if (premium(game, island)) return ways.agreement.costs(purchasePrice(game, island), false);
  const goodwill = portOn(game, island)?.goodwill ?? 0;
  return ways.agreement.costs(askingPrice(goodwill), goodwill < 100);
}

/** What the powers would make of an attack on an island: its owner, or whoever controls the region. */
function grudges(game: Game, island: number): string[] {
  const by = ownerOf(game, island);
  const { assaulted, breach, meddled } = OPINION;
  if (by) {
    const war = powerOf(game, by).terms.kind === "war";
    const breaks = broken(game, by);
    const cheats = breaks ? [FORCE.breaks(breach, breaks)] : [];
    const whose = (war ? FORCE.atWar : FORCE.war)(shortOf(by));
    return [whose, ...cheats, FORCE.offends(assaulted)];
  }
  const region = regionOf(game, island);
  const names = POWER_IDS.filter((id) => holdsRegion(game, id, region)).map(shortOf);
  return names.length > 0 ? [FORCE.meddles(listed(names), meddled)] : [];
}

/** The island as it would be just after claiming it, once settled. The game itself is left alone. */
function onceClaimed(game: Game, { how, island }: Claim): { after: Game; holding: Holding } {
  // Without the ports, so that none of them hands anything over.
  const world = { ...game.world, ports: [] };
  const after = {
    ...game,
    world,
    holdings: [...game.holdings],
    claims: structuredClone(game.claims),
    ...structuredClone({ memory: game.memory, seas: game.seas }),
  };
  takeIsland(after, island, how);
  const holding = after.holdings.at(-1) as Holding;
  Object.assign(holding, { stage: "calm", stability: STABILITY.max });
  return { after, holding };
}

function madeOnceClaimed(game: Game, claim: Claim): string {
  if (goodsOn(game, claim.island).length === 0) return CLAIMING.nothing;
  const { after, holding } = onceClaimed(game, claim);
  const { goods, perDay } = keptOn(after, holding);
  return goods.length > 0 ? EMPIRE.goods(namesOf(goods), perDay) : EMPIRE.eaten;
}

function giftsOf(game: Game, claim: Claim): string {
  const { how } = claim;
  const made = madeOnceClaimed(game, claim);
  const port = portOn(game, claim.island) !== null;
  const all = port ? `${made}; ${CLAIMING.gift}; ${CLAIMING.port}.` : `${made}.`;
  return how === "force" ? `${all} ${CLAIMING.later}.` : all;
}

function barOn(game: Game, { bar, island }: Claim): string | null {
  if (!bar) return null;
  const port = portOn(game, island);
  const goodwill = port?.goodwill ?? 0;
  return CLAIMING.bars[bar]({
    goodwill,
    lacks: namesOf(port?.lacks ?? []),
    coin: Math.max(
      0,
      (premium(game, island) ? purchasePrice(game, island) : askingPrice(goodwill)) - game.coin,
    ),
    missing: listGoods(missingForOutpost(game, island)),
  });
}

/** What to say again before an attack that would start a war. Null if it wouldn't. */
function warOver(game: Game, island: number): string | null {
  const by = ownerOf(game, island);
  return by && powerOf(game, by).terms.kind !== "war"
    ? warWords(game, by, OPINION.assaulted)
    : null;
}

/** Every way to claim something here. With two islands in reach, each way means the nearer one. */
export function offersHere(game: Game): Offer[] {
  if (awayFromShip(game)) return [];
  const claims = claimsHere(game);
  return claims
    .filter((c, i) => claims.findIndex((o) => o.how === c.how) === i)
    .map((c) => {
      const battle = c.how === "force" && !written(game.world, regionOf(game, c.island))?.peaceful;
      return {
        how: c.how,
        island: c.island,
        name: (c.how === "agreement" && premium(game, c.island)
          ? CLAIM_WORDS.buy
          : CLAIMING.ways[c.how].name)(officialName(game, c.island)),
        costs: costOf(game, c),
        gives: giftsOf(game, c),
        defenders: battle ? defendersOf(game, c.island) : null,
        company: battle ? companyAt(game, c.island) : null,
        bar: barOn(game, c),
        by: ownerOf(game, c.island),
        war: battle ? warOver(game, c.island) : null,
      };
    });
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
