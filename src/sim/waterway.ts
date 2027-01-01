import { HULLS } from "../content/hulls";
import { type Depth, REGIONS, ROUGH } from "../content/tuning";
import { TAU, type Vec, wrap } from "./geometry";
import type { Ship } from "./sailing";

/** Ordinary traffic still sails by depth. Player ships also have a rim rating. */
export type Access = Depth | { draft: Depth; fitness: number };
export type Build = Pick<Ship, "kind" | "drive" | "gear" | "tarred">;
export const highest = REGIONS.rings[2].count / 2;
export function fitness({ kind, drive, gear, tarred }: Build): number {
  return Math.min(
    highest,
    ROUGH.hull[kind] +
      ROUGH.drive[drive] +
      (tarred || gear.includes("strakes") ? ROUGH.strakes : 0),
  );
}
export const accessOf = (ship: Build): Access =>
  HULLS[ship.kind].draft === "ocean"
    ? "ocean"
    : { draft: HULLS[ship.kind].draft, fitness: fitness(ship) };
export const extent = (access: Access) =>
  typeof access === "string" ? (access === "shallow" ? 0 : highest) : access.fitness;
export const depthLimit = (access: Access) => (typeof access === "string" ? access : access.draft);

/** Bearings measured turnwise from Arcadia. The two sides meet at the hardest sea. */
export const bearingOf = ({ x, y }: Vec) => Math.atan2(x, -y);
export const sector = TAU / REGIONS.rings[2].count;
/** On a sea's own bearing the gentler crossing includes the line.
 * Round off the last few bits lost converting the bearing to a position and back. */
export function crossingIndex(at: Vec) {
  const angle = bearingOf(at);
  const n = Math.max(1, Math.ceil(Math.abs(angle) / sector - highest * Number.EPSILON));
  return angle < 0 ? -n : n - 1;
}
export function withinRim(at: Vec, limit: number) {
  if (limit === highest) return true;
  const index = crossingIndex(at);
  return index >= -limit && index < limit;
}
export function turnBetween(a: Vec, b: Vec, access: Access) {
  if (typeof access === "string" || access.fitness === highest || !access.fitness)
    return wrap(Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x));
  return bearingOf(b) - bearingOf(a);
}
