import type { LandmarkId } from "../content/tales";
import type { Rng } from "./rng";
import type { World } from "./world";

/** A hand-made place, on an island of its own. */
export interface Landmark {
  id: LandmarkId;
  island: number;
  /** Whether the player has had what there is to have there. */
  told: boolean;
}

/** Choose islands for this planet's landmarks, name them, and shape them if they can be. */
export function placeLandmarks(
  _rng: Rng,
  _land: Pick<World, "regions" | "islands" | "home" | "sites" | "ports">,
): Landmark[] {
  return [];
}
