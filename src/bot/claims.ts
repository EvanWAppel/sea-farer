import { GOODS } from "../content/goods";
import { CLAIM, GUARD, REGION } from "../content/holdings";
import type { PowerId } from "../content/powers";
import { SITE_KINDS } from "../content/sites";
import { HULL, RIG } from "../content/tuning";
import { mostHands } from "../sim/fittings";
import type { Game } from "../sim/game";
import { dist } from "../sim/geometry";
import { domainOn, holdingOn } from "../sim/holdings";
import { militiaOf } from "../sim/raids";
import { countsAsSea, heldIn, outerBand, regionOf } from "../sim/regions";
import { strengthOf } from "../sim/strength";
import type { Island } from "../sim/world";
import { safe } from "./bot";
import { isFairTarget } from "./envoys";
import { entries, type Landlord, landAt, offer, type Project } from "./outlook";

/** What there is for the taking, and which of it to take next. */

/** How much stronger than whoever is ashore a ship should be: nine in ten such fights are won. */
export const DARES = 1.5;
/** The same for a free port, which has nobody to send for. */
const BRAVES = 1.35;

export const fromHome = (game: Game, id: number) => dist(landAt(game, id), landAt(game, game.home));

/** How many units farther it would go for an island in home's region, which counts toward control. */
const NEIGHBOUR = 1500;

/** A way to take an island, and how far it is worth going for it, less being better. */
export interface Prize {
  project: Project;
  region: number;
  cost: number;
  /** Whose it is now. */
  by: PowerId | null;
}

/** The best island to claim next: near home, and good for something. In a war, one it is being fought for. */
export function nextClaim(game: Game, me: Landlord): Project | null {
  const prizes = prizesOf(game, me).sort((a, b) => a.cost - b.cost);
  if (!me.want.campaign) return prizes[0]?.project ?? null;
  // The region that takes the least to finish, and only one that can be.
  const open = openRegions(game, prizes);
  const fought = open.filter((wanted) => wanted.some((p) => p.by !== null && p.by === me.war?.on));
  const [best] = (fought.length > 0 ? fought : open).sort((a, b) => priceOf(a) - priceOf(b));
  const project = best?.[0]?.project;
  if (!project) return null;
  // What all of them take is one load, and saves going back for the rest.
  const loads = best.filter((p) => p.project.needs === project.needs).length;
  const needs = entries(project.needs).map(([g, n]) => [g, n * loads] as const);
  return { ...project, needs: Object.fromEntries(needs) };
}

/** What a region comes to, as units it would go for it. */
export const priceOf = (wanted: readonly Prize[]): number =>
  wanted.reduce((sum, p) => sum + p.cost + ISLAND, 0);

/** What it would take in each region that it doesn't control and could, best first. */
export function openRegions(game: Game, prizes: readonly Prize[]): Prize[][] {
  return game.world.regions.filter(countsAsSea).flatMap(({ id }) => {
    const short = REGION.hold - heldIn(game, id);
    const wanted = prizes.filter((p) => p.region === id).slice(0, Math.max(0, short));
    return short > 0 && wanted.length === short ? [wanted] : [];
  });
}

/** What each island short of a region counts for next to distance, and somebody at war for taking theirs. */
const ISLAND = 4000;
const ENMITY = 3000;

/** How much more an island's goods count for when it means to keep it for good. */
const LASTING = 1.6;

/** How strong the ship is with everybody aboard who would fit, and nothing wrong with it. */
export const atBest = ({ ship }: Pick<Game, "ship">): number =>
  strengthOf({ ...ship, hands: mostHands(ship), hull: HULL.max, rig: RIG.max });

/** Every island it knows of and could claim, by itself or in a war with somebody. */
export function prizesOf(game: Game, me: Landlord, foe: PowerId | null = null): Prize[] {
  const { world, home, coin } = game;
  const { ways, campaign } = me.want;
  const prizes: Prize[] = [];
  for (const land of world.islands) {
    const { id, region } = land;
    const consider = (project: Project, cost: number) => {
      prizes.push({ project, region, cost, by: domainOn(game, id)?.by ?? null });
    };
    if (!land.seen || id === home || !safe(land, game) || holdingOn(game, id)) continue;
    if (game.wary.some((w) => w.island === id && game.tick < w.until)) continue;
    if (world.regions[region]?.ring === "hub") continue;
    const far = fromHome(game, id) - (region === regionOf(game, home) ? NEIGHBOUR : 0);
    const by = domainOn(game, id)?.by;
    if (by) {
      const isFair = by === foe || isFairTarget(game, me, id);
      if (
        campaign &&
        ways.includes("force") &&
        isFair &&
        atBest(game) > militiaOf(game, id) * DARES
      )
        consider({ what: "claim", how: "force", island: id, needs: {} }, far + ENMITY);
      continue;
    }
    if (world.ports.some((p) => p.island === id)) {
      const price = offer(me, id);
      if (ways.includes("agreement") && price !== null && coin >= price + 25)
        consider({ what: "claim", how: "agreement", island: id, needs: {} }, far - 2500);
      const militia = me.notes[id]?.militia;
      if (ways.includes("force") && militia && strengthOf(game.ship) > militia * BRAVES)
        consider({ what: "claim", how: "force", island: id, needs: {} }, far - 1500);
      continue;
    }
    if (ways.includes("outpost"))
      consider(
        { what: "claim", how: "outpost", island: id, needs: CLAIM.outpost },
        far - worthOf(game, land) * (campaign ? LASTING : 1),
      );
  }
  return prizes;
}

/** How many units farther it would go for this island than for one with nothing on it, by the hub. */
function worthOf(game: Game, { id, region }: Island): number {
  const guards = GUARD[outerBand(game, region)] - GUARD.easy;
  const goods = game.world.sites
    .filter((s) => s.known && s.island === id)
    .map((s) => SITE_KINDS[s.kind].good);
  const makes = goods.map((g) => (g === "provisions" ? 7 : GOODS[g].value));
  return makes.length === 0 ? guards * -500 : Math.max(...makes) * 450 - guards * 500;
}
