import { VIEW } from "../content/view";
import { type Camera, toScreen } from "../render/camera";
import { shipMarks } from "../render/captains";
import { dist, type Vec } from "../sim/geometry";
import { isPassing } from "../sim/sites";
import type { Boat, Command, Game } from "../sim/state";
import { islandById, regionAt } from "../sim/world";

type Picked =
  | { type: "select"; id: number | null }
  | { type: "outside" }
  | Extract<Command, { type: "course" }>;

/** Clicks on owned ships take priority. Repeated clicks cycle a shared harbour mark. */
export function chartClick(
  game: Game,
  camera: Camera,
  ship: Vec,
  boats: readonly Boat[],
  at: Vec,
  selected: number | null | undefined,
  count: number,
  resources = true,
): Picked | null {
  const home = islandById(game.world, game.home).region;
  const inside = (p: Vec) => regionAt(game.world, p).id === home;
  const near = shipMarks(game, camera, ship, boats)
    .filter((m) => dist(m, at) <= VIEW.pick.boat && inside(m.position))
    .sort((a, b) => dist(a, at) - dist(b, at));
  const first = near[0];
  if (first && (first.id !== selected || near.length > 1)) {
    const same = near.filter((m) => dist(m, first) === 0);
    const next = same[same.findIndex((m) => m.id === selected) + 1] ?? first;
    return { type: "select", id: next.id };
  }
  if (selected === undefined) return null;
  const to = {
    x: camera.x + (at.x - camera.width / 2) / camera.zoom,
    y: camera.y + (at.y - camera.height / 2) / camera.zoom,
  };
  if (!inside(to)) return { type: "outside" };
  // Match the nearest known resource under the pointer, including a depleted one.
  const site =
    resources &&
    game.world.sites
      .filter((s) => s.known && s.region === home && !isPassing(game, s))
      .map((s) => ({ s, gap: dist(toScreen(camera, s), at) }))
      .filter(({ gap }) => gap <= VIEW.pick.site)
      .sort((a, b) => a.gap - b.gap)[0]?.s;
  if (site)
    return {
      type: "course",
      id: selected,
      to: { x: site.x, y: site.y },
      site: site.id,
      speed: count >= 2 ? 2 : 1,
    };
  if (first) return { type: "select", id: first.id };
  return { type: "course", id: selected, to, speed: count >= 2 ? 2 : 1 };
}
