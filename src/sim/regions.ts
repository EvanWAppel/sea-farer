import { BONUS_IDS, BONUSES, type BonusId, REGION } from "../content/holdings";
import type { PowerId } from "../content/powers";
import { type Band, DIFFICULTY, REGIONS, SHELF } from "../content/tuning";
import type { Game } from "./state";
import { bearingOf, sector } from "./waterway";
import { type Island, islandById, type Region, type Ring } from "./world";

/** Rim ids are consecutive in turnwise order, starting with the spring. */
export function withDifficulty(region: Omit<Region, "difficulty">, homeRegion: number): Region {
  if (region.ring === "stopover") {
    const difficulty =
      Math.hypot(region.x, region.y) > SHELF.ocean.outer
        ? Math.ceil(Math.abs(bearingOf(region)) / sector)
        : DIFFICULTY.inner;
    return { ...region, difficulty };
  }
  const steps = Math.abs(region.id - homeRegion);
  const difficulty =
    region.ring === "rim"
      ? Math.min(steps, REGIONS.rings[2].count - steps)
      : DIFFICULTY[region.ring];
  return { ...region, difficulty };
}

/** A stop shares the sailing rules of its circle, but never counts as a sea. */
export function onRim(region: Region): boolean {
  switch (region.ring) {
    case "rim":
      return true;
    case "stopover":
      return region.difficulty < DIFFICULTY.deep;
    case "hub":
    case "inner":
    case "deep":
      return false;
  }
}
export const countsAsSea = (region: Region | undefined) =>
  region !== undefined && region.ring !== "hub" && region.ring !== "stopover";

export function bandOf({ difficulty }: Pick<Region, "difficulty">): Band {
  if (difficulty <= DIFFICULTY.easyThrough) return "easy";
  return difficulty <= DIFFICULTY.middlingThrough ? "middling" : "hard";
}

/** Some tables and rules, including traffic and music, treat the hub separately. */
export type BandOrHub = Band | "hub";
export const bandOrHub = (region: Region): BandOrHub =>
  region.ring === "hub" ? "hub" : bandOf(region);

export function bandOrHubHere({ world, region }: Pick<Game, "world" | "region">): BandOrHub {
  const sea = world.regions[region];
  if (!sea) throw new Error(`no region ${region}`);
  return bandOrHub(sea);
}

/** The hub shares easy hulls, cargo, gossip and protection for the unarmed. */
export const easyAtHub = (waters: BandOrHub): Band => (waters === "hub" ? "easy" : waters);

/** What controlling this region gives. It belongs to the planet, not to chance. */
export function bonusOf(region: number): BonusId {
  return BONUS_IDS[region % BONUS_IDS.length] as BonusId;
}

/** An island by its id, which on every real planet is its place in the list, so look there first. */
export function landOf({ world }: Pick<Game, "world">, id: number): Island {
  const likely = world.islands[id];
  return likely?.id === id ? likely : islandById(world, id);
}

export const regionOf = (game: Pick<Game, "world">, island: number): number =>
  landOf(game, island).region;

/** The ring a region is in, for somewhere an island can be held. That is anywhere but the hub. */
export function outerRing({ world }: Pick<Game, "world">, region: number): Exclude<Ring, "hub"> {
  const ring = world.regions[region]?.ring;
  if (!ring || ring === "hub") throw new Error(`region ${region} is no place to hold an island`);
  return ring;
}

/** The band of a region where islands can be held. */
export function outerBand({ world }: Pick<Game, "world">, region: number): Band {
  const sea = world.regions[region];
  if (!sea || sea.ring === "hub") throw new Error(`region ${region} is no place to hold an island`);
  return bandOf(sea);
}

type Held = Pick<Game, "world" | "home" | "holdings">;

/** How many islands the player holds in a region, home included. */
export function heldIn(game: Held, region: number): number {
  const away = game.holdings.filter((h) => regionOf(game, h.island) === region).length;
  return away + Number(regionOf(game, game.home) === region);
}

/** Whether the player controls each region, by its id. For going through many islands at once. */
export function controlled(game: Held): boolean[] {
  const steady = game.world.regions.map(() => 0);
  const count = (island: number) => {
    const region = regionOf(game, island);
    steady[region] = (steady[region] ?? 0) + 1;
  };
  count(game.home);
  for (const { island, stage } of game.holdings) if (stage !== "unrest") count(island);
  return steady.map((n, i) => n >= REGION.hold && countsAsSea(game.world.regions[i]));
}

/** Whether the player controls a region. An island in unrest doesn't count. */
export function controls(game: Held, region: number): boolean {
  if (!countsAsSea(game.world.regions[region])) return false;
  // Asked every tick, so it makes nothing and stops as soon as it knows.
  let wanted: number = REGION.hold;
  if (regionOf(game, game.home) === region) wanted--;
  for (const { island, stage } of game.holdings) {
    if (stage === "unrest" || regionOf(game, island) !== region) continue;
    if (--wanted <= 0) return true;
  }
  return false;
}

/** Whether a power controls a region, by the same count as the player. */
export function holdsRegion(
  game: Pick<Game, "world" | "domains">,
  id: PowerId,
  region: number,
): boolean {
  if (!countsAsSea(game.world.regions[region])) return false;
  const theirs = game.domains.filter((d) => d.by === id && regionOf(game, d.island) === region);
  return theirs.length >= REGION.hold;
}

/** Whether the player controls this region and it gives this. */
export function hasBonus(game: Held, region: number, bonus: BonusId): boolean {
  return bonusOf(region) === bonus && controls(game, region);
}

/** How strong raids in this region are, next to what they would be. */
export function raidShare(game: Held, region: number): number {
  return hasBonus(game, region, "watch") ? BONUSES.watch.raids : 1;
}
