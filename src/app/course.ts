import { VIEW } from "../content/view";
import { type Camera, toScreen } from "../render/camera";
import { shipMarks } from "../render/captains";
import { storeMark } from "../render/chart";
import { isSailable } from "../sim/depths";
import { dist, type Vec } from "../sim/geometry";
import { onRim } from "../sim/regions";
import { isPassing } from "../sim/sites";
import type { Boat, Command, Game } from "../sim/state";
import { accessOf } from "../sim/waterway";
import { coastRadius, islandById, regionAt } from "../sim/world";

type Picked =
  | { type: "select"; id: number | null }
  | { type: "outside" }
  | { type: "port"; island: number }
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
  shown?: Vec,
): Picked | null {
  const home = islandById(game.world, game.home).region;
  const inside = (p: Vec) => regionAt(game.world, p).id === home;
  const rim = (p: Vec) => onRim(regionAt(game.world, p));
  const stranded = (id: number | null, at: Vec) => {
    const vessel = id === null ? game.ship : game.captains.find((c) => c.id === id)?.ship;
    return vessel && !isSailable(game.world, at, accessOf(vessel));
  };
  const marks = shipMarks(game, camera, ship, boats, shown);
  // Count the flagship only once even where the two targets overlap.
  const near = marks
    .map((m) => (m.pin && dist(m.pin, at) < dist(m, at) ? { ...m, ...m.pin } : m))
    .filter((m) => dist(m, at) <= VIEW.pick.boat && (rim(m.position) || stranded(m.id, m.position)))
    .sort((a, b) => dist(a, at) - dist(b, at));
  const first = near[0];
  if (first && (first.id !== selected || near.length > 1)) {
    const same = near.filter((m) => dist(m, first) === 0);
    const next = same[same.findIndex((m) => m.id === selected) + 1] ?? first;
    return { type: "select", id: next.id };
  }

  const to = {
    x: camera.x + (at.x - camera.width / 2) / camera.zoom,
    y: camera.y + (at.y - camera.height / 2) / camera.zoom,
  };
  if (!inside(to)) {
    if (selected === undefined) return null;
    const mark = marks.find((m) => m.id === selected);
    if (!mark || (!rim(to) && !stranded(selected, mark.position))) return { type: "outside" };
    return { type: "course", id: selected, to, speed: count >= 2 ? 2 : 1 };
  }
  const gap = (p: Vec) => dist(toScreen(camera, p), at);
  if (resources && selected !== undefined) {
    const contact = boats
      .filter((b) => b.captain === undefined && gap(b.ship) <= VIEW.pick.boat && inside(b.ship))
      .sort((a, b) => gap(a.ship) - gap(b.ship))[0];
    if (contact)
      return {
        type: "course",
        id: selected,
        to: { x: contact.ship.x, y: contact.ship.y },
        speed: count >= 2 ? 2 : 1,
        chase: contact.id,
      };
  }
  // Match the nearest known resource under the pointer, including a depleted one.
  const site =
    resources &&
    game.world.sites
      .filter((s) => s.known && s.region === home && !isPassing(game, s))
      .map((s) => ({ s, gap: dist(toScreen(camera, s), at) }))
      .filter(({ gap }) => gap <= VIEW.pick.site)
      .sort((a, b) => a.gap - b.gap)[0]?.s;
  if (site && selected === undefined) return null;
  if (site && selected !== undefined)
    return {
      type: "course",
      id: selected,
      to: { x: site.x, y: site.y },
      site: site.id,
      speed: count >= 2 ? 2 : 1,
    };
  if (first) return { type: "select", id: first.id };
  if (resources) {
    const land = game.world.islands.find((i) => {
      if (!i.seen || i.region !== home) return false;
      if (i.id === game.home || game.holdings.some((h) => h.island === i.id)) {
        const { x, y } = storeMark(camera, i);
        if (at.x >= x - 2 && at.x <= x + 10 && at.y >= y - 2 && at.y <= y + 17) return true;
      }
      return (
        gap(i) <=
        Math.max(VIEW.pick.island, coastRadius(i, Math.atan2(to.y - i.y, to.x - i.x)) * camera.zoom)
      );
    });
    if (land) return { type: "port", island: land.id };
  }
  if (selected === undefined) return null;
  return { type: "course", id: selected, to, speed: count >= 2 ? 2 : 1 };
}
