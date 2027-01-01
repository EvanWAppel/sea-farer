import { STRENGTH } from "../content/battle";
import type { Gear } from "../content/goods";
import { HULLS } from "../content/hulls";
import type { Effects } from "../content/trades";
import { HULL, RIG } from "../content/tuning";
import { fittingOf } from "./fittings";
import { gunsServed } from "./guns";
import type { Ship } from "./sailing";
import type { Game } from "./state";
import { effectsAboard, effectsOf } from "./trades";

/** Whether a ship has anything to start a fight with. */
export const isArmed = ({ gear }: { gear: readonly Gear[] }): boolean =>
  gear.some((id) => fittingOf(id).slot === "arms");

const TELLING = Object.entries(STRENGTH.effects) as [keyof typeof STRENGTH.effects, number][];

/**
 * How a ship would do in a fight, as one rough number. A sound skiff with three muskets is 3. At one
 * and a half times the other's, a ship wins about five times in six.
 */
export function strengthOf(
  ship: Pick<Ship, "kind" | "hands" | "hull" | "rig"> & { gear: readonly Gear[]; xp?: number },
  effects: Effects = effectsAboard(ship),
  purpose: "simulation" | "warning" = "simulation",
): number {
  const { hands, gear } = ship;
  const { tough, maxHands } = HULLS[ship.kind];
  const { unarmed, guns, chaser, wreck } = STRENGTH;
  const muskets = gear.includes("muskets");
  const served = gunsServed(ship, "guns") + gunsServed(ship, "chaser") * chaser;
  const extra = Math.max(0, Math.min(1, (hands / maxHands - guns.short) / (1 - guns.short)));
  // In the two warnings a served gun counts for as much at half crew even with muskets.
  const short = purpose === "warning" ? guns.without : guns.withMuskets;
  const mixed = short + extra * (guns.full - short);
  const each = (muskets ? mixed : guns.without) * (maxHands / tough);
  const condition = wreck + (1 - wreck) * ((ship.hull / HULL.max + ship.rig / RIG.max) / 2);
  const fitted = TELLING.reduce((by, [key, power]) => by * effects[key] ** power, 1);
  return (hands * (muskets ? 1 : unarmed) + served * each) * condition * fitted;
}

/** How strong the player is, with everybody and everything strange aboard. */
export const strengthNow = (game: Pick<Game, "ship" | "trades" | "people" | "perks">): number =>
  strengthOf(game.ship, effectsOf(game));

/** How sound a hull and rig must be, from 0 to 1, for a ship to have this share of its best strength. */
export function soundnessFor(share: number): number {
  return (share - STRENGTH.wreck) / (1 - STRENGTH.wreck);
}
