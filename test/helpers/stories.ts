import { thePlanet } from "../../src/sim/frozen";
import { addStories } from "../../src/sim/story";

/** Refuse to run any test while there is something wrong in `src/content/story-places.ts`. */
export function setup(): void {
  addStories(thePlanet().world);
}
