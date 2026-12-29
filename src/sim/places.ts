import { HUB_NICK, ISLAND_NICKS, type NickForm, REGION_NICKS } from "../content/nicknames";
import { THEME_IDS, THEME_MOST, THEMES, type ThemeId } from "../content/themes";
import { NICKNAMES } from "../content/tuning";
import { pick, type Rng, seedRng } from "./rng";
import { weighted } from "./sites";
import type { Ring } from "./world";

/**
 * What a planet has beyond its shape: what each region is like, and what the crew calls everything.
 * Both come from generators of their own, made from the seed, so that giving them to a planet moves
 * nothing else on it, and an older planet gets exactly what a new one of the same seed would.
 */

/** A theme for each region, in order, and none for the hub. No ring gets too much of one. */
export function themesFor(seed: string, rings: readonly Ring[]): (ThemeId | null)[] {
  const rng = seedRng(`themes:${seed}`);
  const given: (ThemeId | null)[] = [];
  for (const ring of rings) {
    if (ring === "hub") {
      given.push(null);
      continue;
    }
    const sharing = (id: ThemeId) => given.filter((t, i) => t === id && rings[i] === ring).length;
    const open = THEME_IDS.filter((id) => sharing(id) < THEME_MOST[ring]);
    // Only a planet with more regions than the game makes can run out.
    const from = open.length > 0 ? open : THEME_IDS;
    const chances = Object.fromEntries(from.map((id) => [id, THEMES[id].odds[ring]]));
    given.push(weighted<ThemeId>(rng, chances));
  }
  return given;
}

/** A way to get names nothing has yet, each made one of these ways. */
function coiner<K extends string>(rng: Rng, forms: Record<K, NickForm>, used: Set<string>) {
  const chances = Object.fromEntries(
    Object.entries<NickForm>(forms).map(([id, form]) => [id, form.weight]),
  ) as Record<K, number>;
  return (): string => {
    // There are several names for every place a save can hold, so this ends long before it gives up.
    for (let tries = 0; tries < NICKNAMES.tries; tries++) {
      const form = forms[weighted<K>(rng, chances)];
      const first = pick(rng, form.first);
      const last = pick(rng, form.last);
      const nick = `${first}${form.join}${last}`;
      if (first === last || used.has(nick)) continue;
      used.add(nick);
      return nick;
    }
    throw new Error("not enough nicknames");
  };
}

/**
 * What the crew calls each region and each island, in order. `homes` is the region each island is
 * in, and `official` is every name the chart has for a place on this planet. No two places share a
 * name, none is called what the chart calls any place, and the hub's are the same everywhere.
 */
export function nicksFor(
  seed: string,
  rings: readonly Ring[],
  homes: readonly number[],
  official: readonly string[],
): { regions: string[]; islands: string[] } {
  const rng = seedRng(`nicks:${seed}`);
  // A few names can be made from the chart's words as well as from the crew's: "Old Turnip".
  const used = new Set<string>(official);
  const water = coiner(rng, REGION_NICKS, used);
  const rock = coiner(rng, ISLAND_NICKS, used);
  // Only the first hub and the first island in it are the hub's, should a save have two.
  const hub = rings.indexOf("hub");
  const regions = rings.map((_, i) => (i === hub ? HUB_NICK.region : water()));
  const stopper = homes.indexOf(hub);
  const islands = homes.map((_, i) => (i === stopper ? HUB_NICK.island : rock()));
  return { regions, islands };
}
