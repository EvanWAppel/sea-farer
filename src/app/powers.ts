import {
  BEFORE,
  BEGAN,
  type Broken,
  DEALING,
  DEEDS,
  type DeedId,
  ENVOY,
  FLAG,
  GIFTS,
  OWNED,
  POWER_WORDS,
  VOICES,
} from "../content/power-words";
import {
  OPINION,
  POWERS,
  type PowerId,
  REASONS,
  type ReasonId,
  type TermsKind,
  VIEW,
} from "../content/powers";
import { isEnemy } from "../sim/boats";
import { bePaidPrice, gift, mightOf, payPrice, playersMight, standing } from "../sim/dealings";
import { domainOn, holdingOn } from "../sim/holdings";
import { offenceOf } from "../sim/meeting";
import { isShut, portHere } from "../sim/port";
import { powerOf } from "../sim/powers";
import { controlled, holdsRegion, landOf } from "../sim/regions";
import { type Boat, type Demand, type Game, type Proposal, ticksIn } from "../sim/state";
import { copyOf } from "./trial";
import { daysUntil, listed, wordsFor } from "./words";

/** Everything the page says about the other powers and what there is between them and the player. */

export const shortOf = (id: PowerId): string => POWERS[id].short;

/** Which power holds an island, if one does. */
export const ownerOf = (game: Game, island: number): PowerId | null =>
  domainOn(game, island)?.by ?? null;

const islandsOf = (game: Game, id: PowerId): number[] =>
  game.domains.filter((d) => d.by === id).map((d) => d.island);

/** Their islands that the player has seen, or been shown. */
const seenOf = (game: Game, id: PowerId): number[] =>
  islandsOf(game, id).filter((island) => landOf(game, island).seen);

/** How many regions a power controls. */
const regionsOf = (game: Game, id: PowerId): number =>
  game.world.regions.filter((r) => holdsRegion(game, id, r.id)).length;

const yourRegions = (game: Game): number => controlled(game).filter(Boolean).length;

/** Something the player did that moved a power's opinion, and what was left of that at some tick. */
export interface Deed {
  power: PowerId;
  what: DeedId;
  by: number;
  at: number;
}

/** What is left of a deed by now. It wears off as opinions do. */
export const leftOf = ({ by, at }: Deed, tick: number): number =>
  by * Math.exp((-OPINION.fades * (tick - at)) / ticksIn(1));

/** One line of why a power thinks what it does, in whole points. They add up to the total shown. */
export interface Reason {
  label: string;
  by: number;
}

/** As many of the player's deeds as are listed by name. */
const MOST_DEEDS = 4;

/** Where an opinion came from: how they began, what the player did that anybody remembers, and the rest. */
export function reasonsFor(game: Game, id: PowerId, deeds: readonly Deed[]): Reason[] {
  const mine = deeds
    .filter((d) => d.power === id)
    .map((d) => ({ label: DEEDS[d.what] as string, by: Math.round(leftOf(d, game.tick)) }))
    .filter((r) => Math.abs(r.by) > 0)
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by))
    .slice(0, MOST_DEEDS);
  const reasons = [{ label: BEGAN as string, by: VIEW.starts[id] as number }, ...mine];
  const rest = Math.round(powerOf(game, id).view) - reasons.reduce((sum, r) => sum + r.by, 0);
  return rest === 0 ? reasons : [...reasons, { label: BEFORE, by: rest }];
}

export interface PowerReport {
  id: PowerId;
  name: string;
  about: string;
  gone: boolean;
  /** How things stand on paper, in a word or two and in full. */
  kind: TermsKind;
  terms: string;
  paper: string[];
  holds: string;
  yours: string;
  might: string;
  view: number;
  thinks: string;
  reasons: Reason[];
  /** What it costs to be large, if it costs anything. */
  crowd: string | null;
  /** Who it is at war with, the player included. */
  wars: string;
  waiting: boolean;
}

/** What is agreed between a power and the player, and until when. */
function paperOf(game: Game, id: PowerId): string[] {
  const { kind, until, tribute } = powerOf(game, id).terms;
  const terms = POWER_WORDS.termsAbout[kind](daysUntil(game, until ?? game.tick));
  if (!tribute) return [terms];
  const { by, coin, until: ends } = tribute;
  return [terms, POWER_WORDS.tribute[by](coin, daysUntil(game, ends))];
}

function crowdWords(game: Game): string | null {
  const { free, each } = OPINION.crowd;
  const regions = yourRegions(game);
  if (game.holdings.length === 0 || regions <= free) return null;
  return POWER_WORDS.crowd(regions, (regions - free) * each);
}

function warsOf(game: Game, id: PowerId): string {
  const { wars, terms } = powerOf(game, id);
  const foes = wars.map(shortOf);
  if (terms.kind === "war") foes.unshift(POWER_WORDS.you);
  return foes.length > 0 ? listed(foes) : POWER_WORDS.noWars;
}

export function reportOn(game: Game, id: PowerId, deeds: readonly Deed[]): PowerReport {
  const { view, terms, wants } = powerOf(game, id);
  const islands = islandsOf(game, id).length;
  return {
    id,
    name: POWERS[id].name,
    about: POWERS[id].about,
    gone: islands === 0,
    kind: terms.kind,
    terms: POWER_WORDS.terms[terms.kind],
    paper: paperOf(game, id),
    holds: POWER_WORDS.holding(islands, regionsOf(game, id)),
    yours: POWER_WORDS.yours(game.holdings.length + 1, yourRegions(game)),
    might: wordsFor(mightOf(game, id) / playersMight(game), POWER_WORDS.might),
    view,
    thinks: terms.kind === "unaware" ? "" : wordsFor(view, POWER_WORDS.views),
    reasons: terms.kind === "unaware" ? [] : reasonsFor(game, id, deeds),
    crowd: terms.kind === "unaware" ? null : crowdWords(game),
    wars: warsOf(game, id),
    waiting: wants !== null,
  };
}

/** One thing to do, what it comes to, and whether it can be done. */
export interface Deal {
  name: string;
  says: string;
  can: boolean;
}

/** Points of opinion this much coin would be worth to them now. */
function worthOf(game: Game, id: PowerId, coin: number): number {
  const after = copyOf(game);
  after.coin = Math.max(after.coin, coin);
  const was = powerOf(after, id).view;
  gift(after, id, coin);
  return powerOf(after, id).view - was;
}

export function giftsFor(game: Game, id: PowerId): (Deal & { coin: number })[] {
  return GIFTS.map((coin) => ({
    coin,
    name: DEALING.give(coin),
    says:
      game.coin < coin ? DEALING.poor(coin - game.coin) : DEALING.worth(worthOf(game, id, coin)),
    can: game.coin >= coin,
  }));
}

/** Who would mind the player being good to them. */
export function mindedBy(game: Game, id: PowerId): string | null {
  const wars = powerOf(game, id).wars.filter(
    (other) => powerOf(game, other).terms.kind !== "unaware",
  );
  return wars.length > 0 ? DEALING.enemies(listed(wars.map(shortOf))) : null;
}

const LETTERS = ["truce", "pact", "pay", "be-paid"] as const satisfies readonly Proposal[];

/** Whether this very thing is what is agreed, and not something else that rules it out. */
function isInForce(game: Game, id: PowerId, what: Proposal): boolean {
  const { kind, tribute } = powerOf(game, id).terms;
  if (what === "pay") return tribute?.by === "you";
  return what === "be-paid" ? tribute?.by === "them" : kind === what;
}

/** Why not, in words. Where there is nothing to ask for, nobody would be refusing it. */
function whyNot(game: Game, id: PowerId, what: Proposal, why: ReasonId, coin: number): string {
  const reason = REASONS[why]({ coin });
  if (why === "settled") return isInForce(game, id, what) ? reason : DEALING.arranged;
  return why === "peace" ? reason : DEALING.no(reason);
}

/** What could be put to a power, what it would cost, and why it would say no if it would. */
export function lettersTo(game: Game, id: PowerId): (Deal & { what: Proposal })[] {
  const { kind } = powerOf(game, id).terms;
  if (kind === "unaware") return [];
  const letters: readonly Proposal[] = kind === "neutral" ? ["peace", ...LETTERS] : LETTERS;
  return letters.map((what) => {
    const why = standing(game, id, what);
    const war = powerOf(game, id).terms.kind === "war";
    const coin = what === "be-paid" ? bePaidPrice(game, id) : payPrice(game, id);
    const says = why ? whyNot(game, id, what, why, coin) : DEALING.terms[what](coin, war);
    return { what, name: DEALING.names[what], says, can: why === null };
  });
}

/** What the player would be going back on by fighting them. */
export function broken(game: Game, id: PowerId): Broken | null {
  const { kind, tribute } = powerOf(game, id).terms;
  if (kind === "truce" || kind === "pact") return kind;
  return tribute?.by === "you" ? "tribute" : null;
}

/** What a war with them would mean, for asking twice. `less` is what starting it costs with them. */
export function warWords(game: Game, id: PowerId, less: number = OPINION.declared): string {
  const ports = new Set(game.world.ports.map((p) => p.island));
  const theirs = seenOf(game, id).filter((island) => ports.has(island)).length;
  const { tribute } = powerOf(game, id).terms;
  return DEALING.warAbout(shortOf(id), theirs, less, broken(game, id), tribute !== null);
}

/** Whose a boat is, and what attacking or robbing it would come to with them. */
export interface Flag {
  id: PowerId;
  whose: string;
  attack: string;
  rob: string;
}

export function flagOf(game: Game, boat: Boat): Flag | null {
  const { flag: id } = boat;
  if (!id) return null;
  const them = shortOf(id);
  const [attacked, robbed] = [offenceOf(game, boat, "attacked"), offenceOf(game, boat, "robbed")];
  // What it is here for matters more than whether there is a war on.
  const coming = game.fleets.some(
    (f) => f.id === boat.fleet && f.why === "attack" && holdingOn(game, f.to),
  );
  const whose = coming ? FLAG.coming : isEnemy(game, boat) ? FLAG.war : FLAG.sails;
  return {
    id,
    whose: whose(them),
    attack: attacked === 0 ? FLAG.free(them) : FLAG.cost(them, attacked),
    rob: robbed === 0 ? FLAG.free(them) : FLAG.costIf(them, robbed),
  };
}

export interface Envoy {
  id: PowerId;
  title: string;
  /** What they say, and what saying yes and no come to. */
  asks: string;
  yes: string;
  no: string;
  /** Why the player can't say yes, if they can't. */
  bar: string | null;
  waits: string;
}

export function envoyFrom(game: Game, id: PowerId, { what, coin, until }: Demand): Envoy {
  const { yes, no } = ENVOY.means[what];
  return {
    id,
    title: ENVOY.title(shortOf(id)),
    asks: VOICES[id].asks[what],
    yes: yes(coin),
    no: no(),
    bar: game.coin < coin ? ENVOY.poor(game.coin) : null,
    waits: ENVOY.waits(daysUntil(game, until)),
  };
}

/** Whose an island is and what that means here, for its card. Null for one nobody else holds. */
export function ownerWords(
  game: Game,
  island: number,
): { by: PowerId; says: string; brief: string; shut: boolean; claim: string } | null {
  const by = ownerOf(game, island);
  if (!by) return null;
  const them = shortOf(by);
  const port = game.world.ports.some((p) => p.island === island);
  const shut = port && isShut(game, island);
  const says = shut ? OWNED.shut(them) : port ? OWNED.port(them) : OWNED.island(them);
  const claim = powerOf(game, by).terms.kind === "war" ? OWNED.claimAtWar : OWNED.claim;
  return { by, says, brief: OWNED.brief(them, shut), shut, claim };
}

/** Why there is no going ashore at the port here, if that is because of who has it. */
export function shutOut(game: Game): string | null {
  const port = portHere(game);
  const by = port && isShut(game, port.island) ? ownerOf(game, port.island) : null;
  return by && OWNED.refused(shortOf(by));
}
