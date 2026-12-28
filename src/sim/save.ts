import { CLAIM } from "../content/holdings";
import { HULL, RIG, START } from "../content/tuning";
import { christen } from "./boats";
import { noGoods } from "./cargo";
import { faultInLand, faultInPlaces, findFault, isRecord, type Rec } from "./faults";
import { sealed } from "./hub";
import { learntBefore } from "./lessons";
import { makePorts } from "./market";
import { seatPowers } from "./powers";
import { seedRng } from "./rng";
import { lookAround, makeSites } from "./sites";
import type { Game } from "./state";
import { makeOddities, type World } from "./world";

/** Raise this whenever the shape of Game changes, and add a step to MIGRATIONS. */
export const SAVE_VERSION = 9;

/** The first version that teaches anybody anything. */
const TEACHES = 9;

const APP = "sea-farer";

/**
 * Each entry turns a save of that version into the next one, whatever later versions look like.
 * They run before the save is checked, so they must leave nonsense as nonsense for findFault to
 * name, not trip over it.
 */
const MIGRATIONS: Record<number, (game: unknown) => unknown> = {
  1: growPlanet,
  2: addOthers,
  3: addHoldings,
  4: addFleet,
  5: addPowers,
  6: addCaptains,
  7: addEdge,
  8: addEvents,
};

/** Version 2 made the disc 1.4 times bigger, and put things on it (D-012). */
function growPlanet(old: unknown): unknown {
  const SCALE = 1.4;
  if (!isRecord(old) || !isRecord(old.world) || !isRecord(old.ship)) return old;
  const { world, ship } = old;
  if (!Array.isArray(world.regions) || !Array.isArray(world.islands)) return old;
  const grow = (v: unknown) => (typeof v === "number" ? v * SCALE : v);
  const place = (v: unknown) => (isRecord(v) ? { ...v, x: grow(v.x), y: grow(v.y) } : v);
  const islands = world.islands.map((i) =>
    isRecord(i) && Array.isArray(i.coast)
      ? { ...(place(i) as Rec), reach: grow(i.reach), coast: i.coast.map(grow), seen: false }
      : i,
  );
  const fresh = { hull: HULL.max, hands: START.hands, hungry: false, meal: 0, gear: [] };
  const game = {
    ...old,
    ship: { ...(place(ship) as Rec), ...fresh, hold: noGoods({ provisions: START.provisions }) },
    world: { ...world, regions: world.regions.map(place), islands, sites: [] as unknown },
    stores: noGoods(),
    job: null,
    work: null,
    trades: [],
  };
  // Only a sound planet can have sites put on it. An unsound one is reported by the caller.
  if (faultInLand(game.world, old.home)) return game;
  const planet = game.world as unknown as World;
  planet.sites = makeSites(seedRng(`sites:${old.seed}`), planet);
  for (const island of planet.islands) if (island.id === old.home) island.seen = true;
  // It looks with everything aboard, and there were no people yet.
  lookAround({ ...game, people: [], beasts: [] } as unknown as Game);
  return game;
}

/** Version 3 put other people on the planet: ports, boats, coin, and more than one kind of ship. */
function addOthers(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world) || !isRecord(old.ship)) return old;
  const { world, ship } = old;
  // As with sites: an unsound planet gets none, and is reported by the caller.
  const ports = faultInLand(world, old.home)
    ? []
    : makePorts(seedRng(`ports:${old.seed}`), world as unknown as World);
  return {
    ...old,
    ship: { ...ship, kind: "skiff", rig: RIG.max },
    world: { ...world, ports },
    coin: START.coin,
    boats: [],
    nextBoat: 1,
    quiet: 0,
    meeting: null,
    battle: null,
  };
}

/** Version 4 let the player hold islands, and gave ports an opinion of them. */
function addHoldings(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world) || !Array.isArray(old.world.ports)) return old;
  const ports = old.world.ports.map((p) => (isRecord(p) ? { ...p, goodwill: CLAIM.starts } : p));
  return { ...old, world: { ...old.world, ports }, stake: null, holdings: [], wary: [] };
}

/** Version 5 let the player keep several ships, change what is fitted, and know some of the crew. */
function addFleet(old: unknown): unknown {
  if (!isRecord(old)) return old;
  return { ...old, called: christen(String(old.seed)), laidUp: [], locker: [], people: [] };
}

/** Version 6 gave the planet other owners. They leave alone whatever the player already has. */
function addPowers(old: unknown): unknown {
  if (!isRecord(old)) return old;
  // As with sites: an unsound planet gets none, and is reported by the caller.
  if (faultInLand(old.world, old.home) || !Array.isArray(old.holdings)) return old;
  return { ...old, fleets: [], nextFleet: 1, ...seatPowers(old as unknown as Game) };
}

/** Version 7 let somebody else sail the player's other ships. */
function addCaptains(old: unknown): unknown {
  return isRecord(old) ? { ...old, captains: [], nextCaptain: 1 } : old;
}

/** Islands that are somebody's, in a save that hasn't been checked yet. */
function heldIn({ holdings, domains }: Rec): Set<number> {
  const all = [holdings, domains].flatMap((list) => (Array.isArray(list) ? list : []));
  return new Set(all.flatMap((h) => (isRecord(h) ? [h.island as number] : [])));
}

/** Version 8 gave the planet a middle and an edge: the hub, landmarks, what is in the water, and offices. */
function addEdge(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world)) return old;
  const { world } = old;
  // As with sites: an unsound planet gets none, and is reported by the caller.
  const odd =
    faultInLand(world, old.home) || faultInPlaces(old, world)
      ? { landmarks: [], hazards: [], relics: [] }
      : makeOddities(String(old.seed), world as unknown as World, heldIn(old));
  const planet = { ...world, slack: 1, ...odd };
  const offices = { home: null, open: [] };
  return { ...old, world: planet, offices, hub: sealed(), beasts: [], nextBeast: 1, tale: null };
}

/** Version 9 let things happen, and taught whoever was new. `parseSave` sees what is known already. */
function addEvents(old: unknown): unknown {
  if (!isRecord(old)) return old;
  return { ...old, told: {}, nextEvent: old.tick, taught: [] };
}

export class SaveError extends Error {}

/** The whole of a save. `played` is when, for whoever keeps it: it is no part of the game. */
export function writeSave(game: Game, played?: number): string {
  return JSON.stringify({ app: APP, version: SAVE_VERSION, played, game });
}

/** Read a save, which may be a file from anywhere. Throws SaveError with a reason to show. */
export function parseSave(text: string): Game {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch (cause) {
    throw new SaveError("That file isn't a Sea Farer save.", { cause });
  }
  if (!isRecord(file) || file.app !== APP || !Number.isInteger(file.version))
    throw new SaveError("That file isn't a Sea Farer save.");
  let version = file.version as number;
  if (version > SAVE_VERSION)
    throw new SaveError("That save comes from a newer version of Sea Farer.");
  let game = file.game;
  for (; version < SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveError(`That save is too old to open (version ${version}).`);
    game = migrate(game);
  }
  const fault = findFault(game);
  if (fault) throw new SaveError(`That save is damaged (${fault}).`);
  const opened = game as Game;
  // What its player has learnt can only be read off a game that makes sense.
  if ((file.version as number) < TEACHES) opened.taught = learntBefore(opened);
  return opened;
}
