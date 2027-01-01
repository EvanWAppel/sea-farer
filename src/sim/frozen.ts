import { ARCADIA } from "../content/arcadia";
import { SEA_CHARTS, type SeaClaims } from "../content/claiming";
import { CONTACTS } from "../content/contacts";
import type { Good } from "../content/goods";
import { PLANET_DATA } from "../content/planet-data";
import * as seas from "../content/seas";
import { MARKS, type MarkId } from "../content/tales";
import { ISLANDS } from "../content/tuning";
import { dist, TAU } from "./geometry";
import { openPort, sellOil } from "./market";
import type { Realms } from "./powers";
import { withDifficulty } from "./regions";
import type { Hazard, Relic } from "./rim";
import { homeCoal, type Site, shore } from "./sites";
import { addStopovers } from "./stopovers";
import { raiseRock } from "./story";
import type { Island, Region, WindPattern, World } from "./world";

/**
 * A planet that is kept as it was made, so that the generator can change and it won't (D-071, T-1007).
 * This is what `src/content/planet-data.ts` holds: all that is the same for everybody, and nothing
 * that a game changes, nor anything that follows from the rest.
 */
export interface Frozen {
  /** The name it was made from. */
  from: string;
  home: number;
  wind: WindPattern;
  /** An island is known by its place in the list. So are sites, hazards and relics. */
  regions: Omit<Region, "id" | "difficulty">[];
  islands: Omit<Island, "id" | "seen" | "reach">[];
  sites: (Pick<Site, "kind" | "region" | "island" | "x" | "y" | "max"> & { home?: true })[];
  ports: { island: number; makes: Good[]; lacks: Good[]; oil?: true }[];
  landmarks: { id: MarkId; island: number }[];
  hazards: Pick<Hazard, "kind" | "region" | "x" | "y" | "reach" | "phase">[];
  relics: Pick<Relic, "kind" | "region" | "x" | "y">[];
  realms: Realms;
}

/** The planet with nobody having been there yet, as the generator would hand it over. */
export function thaw(frozen: Frozen): World {
  const home = frozen.islands[frozen.home];
  if (!home) throw new Error("no home island");
  return {
    regions: frozen.regions.map((region, id) => withDifficulty({ id, ...region }, home.region)),
    islands: frozen.islands.map((island, id) => ({
      id,
      ...island,
      reach: Math.max(...island.coast),
      seen: false,
    })),
    home: frozen.home,
    wind: frozen.wind,
    slack: 1,
    sites: frozen.sites.map(({ home = false, ...site }, id) => ({
      id,
      ...site,
      stock: site.max,
      unease: 0,
      shutUntil: null,
      // Home's own are known from the start.
      known: home,
      home,
    })),
    ports: frozen.ports.map(({ island, makes, lacks, oil }) => {
      const port = openPort(island, makes, lacks);
      if (oil) sellOil(port);
      return port;
    }),
    landmarks: frozen.landmarks.map((landmark) => ({ ...landmark, told: false })),
    hazards: frozen.hazards.map((hazard, id) => ({
      id,
      ...hazard,
      known: false,
      met: false,
      held: null,
    })),
    relics: frozen.relics.map((relic, id) => ({
      id,
      ...relic,
      until: null,
      known: false,
      toward: 0,
    })),
  };
}

/** The planet everybody plays on. Read afresh each time, so that no game can change another's. */
export function thePlanet(): { world: World; realms: Realms } {
  const frozen = JSON.parse(PLANET_DATA) as Frozen;
  const world = thaw(frozen);
  (world.islands[world.home] as Island).name = ARCADIA;
  // D-154 reserves island IDs 153–192 and the sites after the home seam.
  // Append islets, contact rocks and charts next. Only then may combining
  // shores leave gaps. See docs/SEAS.md for the order and the save rules.
  homeCoal(world);
  addStopovers(world, frozen.islands);
  const entries: SeaClaims[] = Object.values(seas);
  for (const entry of entries) {
    if (!entry.former) continue;
    const sea = world.regions.find((r) => r.name === entry.former);
    if (!sea) throw Error(`Missing sea for ${entry.sea}`);
    sea.name = entry.sea;
    for (const { name, nick, x, y, radius } of entry.islets ?? [])
      world.islands.push({
        id: world.islands.length,
        region: sea.id,
        name,
        nick,
        x: sea.x + x,
        y: sea.y + y,
        reach: radius,
        coast: Array(ISLANDS.coastPoints).fill(radius),
        seen: false,
      });
  }
  // A local name can supersede the landmark name without moving the landmark.
  for (const { id, island } of world.landmarks)
    (world.islands[island] as Island).name = MARKS[id].name;
  for (const contact of CONTACTS) {
    if (contact.rock) {
      Object.assign(raiseRock(world, contact.rock), {
        name: contact.island,
        nick: contact.nick ?? contact.island,
      });
      continue;
    }
    if (!contact.former) continue;
    const island = world.islands.find((i) => i.name === contact.former);
    if (!island) throw Error(`Missing island for ${contact.name}`);
    island.name = contact.island;
    if (contact.nick) island.nick = contact.nick;
  }
  // Apply charts that also run on older saves last, so the appended IDs agree.
  for (const sea of SEA_CHARTS) if (!sea.former) sea.chart?.(world, raiseRock);
  for (const sea of SEA_CHARTS) if (sea.former) sea.chart?.(world, raiseRock);
  for (const entry of entries) if (entry.combineShores) combineShores(world, entry.combineShores);
  return { world, realms: frozen.realms };
}

// Move the sites and any named landmark together. Keep all surviving island ids.
function combineShores(world: World, share: NonNullable<SeaClaims["combineShores"]>) {
  const mark =
    "landmark" in share ? world.landmarks.find((m) => m.id === share.landmark) : undefined;
  const spare = world.islands.find((i) =>
    "from" in share ? i.name === share.from : i.id === mark?.island,
  );
  const host = world.islands.find((i) => i.name === share.onto);
  if (
    !spare ||
    !host ||
    spare === host ||
    spare.region !== host.region ||
    world.ports.some((p) => p.island === spare.id) ||
    world.landmarks.some((m) => m.island === spare.id && m !== mark)
  )
    throw Error("Missing or occupied shore");
  const sites = world.sites.filter((s) => s.island === spare.id);
  if (!sites.length) throw Error("Missing shore site");
  for (const site of sites) {
    const near = world.sites.filter((s) => s.island === host.id);
    const existing = near[0];
    // A pair of ordinary sites sit opposite one another. Give a landmark the widest gap.
    const gap = (p: { x: number; y: number }) => Math.min(...near.map((s) => dist(p, s)));
    const at =
      !mark && existing
        ? shore(host, Math.atan2(host.y - existing.y, host.x - existing.x))
        : host.coast
            .map((_, n) => shore(host, (n * TAU) / host.coast.length))
            .sort((a, b) => gap(b) - gap(a))[0];
    if (!at) throw Error("Missing shore");
    Object.assign(site, at, { island: host.id });
  }
  world.islands = world.islands.filter((i) => i !== spare);
  if (mark) mark.island = host.id;
}
