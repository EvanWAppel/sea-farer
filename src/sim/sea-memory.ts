import { SEA_CLAIMS, type SeaClaims } from "../content/claiming";
import { CONTACTS } from "../content/contacts";
import { UR_GAMESH } from "../content/ur-gamesh";
import { landOf } from "./regions";
import type { Game } from "./state";
import type { Island, World } from "./world";

export interface SeaMemory {
  bought: number[];
  heard: number[];
  won: number[];
  second: number[];
  answers: Record<number, number>;
  reason: number | null;
  letter: number | null;
  sent: number | null;
  replied: boolean;
  left: boolean;
  seen: boolean;
  pressed: boolean;
  arrived: boolean;
  settled: number | null;
  facts: Record<string, boolean | number | string>;
}
export function blankSea(): SeaMemory {
  return {
    bought: [],
    heard: [],
    won: [],
    second: [],
    answers: {},
    reason: null,
    letter: null,
    sent: null,
    replied: false,
    left: false,
    seen: false,
    pressed: false,
    arrived: false,
    settled: null,
    facts: {},
  };
}
export const loyalEverywhere = (game: Game) => SEA_CLAIMS.some((s) => s.loyalEverywhere?.(game));
export const written = (world: World, region: number) =>
  SEA_CLAIMS.find(
    (s) =>
      s.sea === world.regions[region]?.name &&
      (!s.home || landOf({ world }, world.home).name === s.home),
  );
/** The original Ur-Gamesh entry also holds the single shared speech cursor. */
export function seaMemory(g: Game, name: string): SeaMemory | undefined {
  return name === UR_GAMESH ? g.memory : g.seas[name];
}
export function remember(g: Game, sea: Pick<SeaClaims, "sea">) {
  if (sea.sea === UR_GAMESH) return g.memory;
  const memory = g.seas[sea.sea] ?? blankSea();
  g.seas[sea.sea] = memory;
  return memory;
}
export function localMemory(g: Game, id: number) {
  const land = landOf(g, id),
    sea = written(g.world, land.region);
  const original = CONTACTS.find((c) => c.island === land.name);
  const contact = original && (sea?.contact?.(g, original) ?? original);
  if (!sea || !contact) return;
  for (const source of SEA_CLAIMS) {
    const standIn = source.standIn && g.seas[source.sea] && source.standIn(g, contact);
    if (standIn)
      return {
        sea,
        contact: standIn,
        replacement: true,
        history: undefined,
        m: seaMemory(g, sea.sea),
      };
  }
  return { sea, contact, history: sea.memories?.[contact.name], m: seaMemory(g, sea.sea) };
}
export function conflictAt(world: World, land: Island) {
  const s = written(world, land.region);
  return s?.conflict?.island === land.name ? s.conflict : undefined;
}
export function unfinished(g: Game, id: number) {
  for (const sea of SEA_CLAIMS) {
    const terms = sea.unfinished?.(g, id);
    if (terms) return terms;
  }
}
export const tradePaused = (g: Game, id: number) => unfinished(g, id)?.waiting === false;
export function challengeAt(g: Game, island: number) {
  const land = g.world.islands.find((i) => i.id === island);
  const sea = land && written(g.world, land.region);
  if (!sea?.challenge || sea.conflict?.island !== land?.name || g.seas[sea.sea]?.facts.victory)
    return;
  if (g.claims.conflicts.some((c) => c.island === island && c.result === null))
    return sea.challenge;
}
export function resultOf(g: Game, sea: SeaClaims) {
  const host = sea.conflict?.island;
  if (!host) return null;
  return (
    g.claims.conflicts.find((c) => g.world.islands.find((i) => i.id === c.island)?.name === host)
      ?.result ?? null
  );
}
export function perksOf(g: Game) {
  return SEA_CLAIMS.flatMap((sea) => {
    const result = resultOf(g, sea);
    const perk = result && sea.perks?.[String(result)];
    return perk && (!perk.active || perk.active(g)) ? [perk] : [];
  });
}
