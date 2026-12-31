import { EVENTS, type EventId, type Happening, type Place } from "../../src/content/events";
import { type Band, DISC } from "../../src/content/tuning";
import type { Game } from "../../src/sim/game";
import { dist, polar, type Vec } from "../../src/sim/geometry";
import { domainOn } from "../../src/sim/holdings";
import { bandOrHub } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { islandById, regionAt } from "../../src/sim/world";
import { command } from "./captains";
import { anchorBy, freshGame } from "./game";
import { emptyIslands, hold } from "./holdings";

/** Somewhere at sea in this ring with no land for a good way around. */
export function openWater(game: Game, ring: Band, rim = false): Vec {
  const { world } = game;
  for (const sea of world.regions.filter(
    (r) =>
      (rim ? r.ring === "rim" : ring !== "hard" || r.ring === "inner") && bandOrHub(r) === ring,
  ))
    for (let a = 0; a < 6; a += 0.25) {
      const d = polar(a + Math.atan2(-sea.y, -sea.x), 3100);
      const at = { x: sea.x + d.x, y: sea.y + d.y };
      if (regionAt(world, at).id !== sea.id) continue;
      if (world.islands.every((i) => dist(i, at) > i.reach + 1000)) return at;
    }
  throw new Error(`no open water in the ${ring} ring`);
}

/** Put the ship at sea there, stopped, with nothing in the water but a trader if one is wanted. */
export function atSea<T extends Game>(game: T, ring: Band, trader = false, rim = false): T {
  Object.assign(game.ship, { ...openWater(game, ring, rim), anchored: false, sail: 0, speed: 0 });
  game.region = regionAt(game.world, game.ship).id;
  Object.assign(game, { boats: [], beasts: [], work: null });
  game.world.hazards = [];
  if (trader) {
    const ship = { ...structuredClone(game.ship), x: game.ship.x + 500 };
    const usual = { name: "Late Heron", coin: 9, bound: null, shy: 0 };
    game.boats = [{ id: 1, kind: "trader", ship, mood: "sailing", ...usual }];
    game.nextBoat = 2;
  }
  return game;
}

/** Put the ship at one of the places that things happen. */
export function goTo<T extends Game>(game: T, place: Place, ring: Band = "hard"): T {
  if (place === "sea" || place === "ship") return atSea(game, ring, place === "ship");
  if (place === "rim") return atSea(game, "hard", false, true);
  const { world, domains } = game;
  const free = emptyIslands(game).filter((i) => !domainOn(game, i.id));
  const port = world.ports.find((p) => !domains.some((d) => d.island === p.island));
  const [first] = free;
  if (!first || !port) throw new Error("nowhere to go");
  if (place === "island") hold(game, first.id);
  const id = { home: game.home, port: port.island, empty: first.id, island: first.id }[place];
  const island = islandById(world, id);
  anchorBy(game, island);
  Object.assign(game, { region: island.region, work: null });
  return game;
}

/** A game in which this could happen, and could now. */
export function bringAbout(id: EventId): Game {
  const { at, when = {} }: Happening = EVENTS[id];
  const game = freshGame("events");
  const [place] = at;
  if (!place) throw new Error(`${id} has nowhere to happen`);
  // By day or by night, some time after anything it follows from.
  game.tick = ticksIn(40 + (when.night ? 0.8 : 0.2));
  game.nextEvent = game.tick;
  const band = when.bands?.[0];
  goTo(game, place, band);
  const { ship } = game;
  if (when.edge) {
    const scale = (DISC.radius - 3000) / Math.hypot(ship.x, ship.y);
    ship.x *= scale;
    ship.y *= scale;
  }
  Object.assign(ship, { kind: "cutter", hands: when.hands?.least ?? 3 });
  if (when.rig) ship.rig = when.rig.most ?? 100;
  if (when.provisions) ship.hold.provisions = when.provisions.most ?? 0;
  game.coin = when.coin?.least ?? 20;
  if (when.role) game.people = [{ name: "Ada Pell", role: when.role, trait: "hums", owed: 0 }];
  if (when.captains) command(game);
  for (const { id: more } of emptyIslands(game)
    .filter((i) => !domainOn(game, i.id))
    .slice(1, when.islands?.least ?? 0))
    hold(game, more);
  for (const p of game.powers)
    if (p.id === when.talks || when.view?.[p.id]) p.terms.kind = "neutral";
  const [bureau] = game.powers;
  if (when.war && bureau) bureau.terms = { kind: "war", until: null, tribute: null };
  if (when.hub) {
    const answer = when.hub === "settled" ? "keep" : when.hub;
    Object.assign(game.hub, { stage: "settled", answer, settled: game.tick });
  }
  const { follows } = when;
  if (follows) {
    const told = { at: game.tick - ticksIn(follows.days), as: follows.as[0] as string };
    game.told[follows.event as EventId] = told;
  }
  return game;
}
