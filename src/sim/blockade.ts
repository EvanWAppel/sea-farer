import { BLOCKADE as B, GUARDS, LINES } from "../content/breaking-in";
import { HULL, TICKS_PER_SECOND } from "../content/tuning";
import { dist, type Vec } from "./geometry";
import { barred, guard, missingSeas, sideAt } from "./inner";
import { challenge } from "./sea-battle";
import type { Game, GameEvent } from "./state";
import { regionAt } from "./world";

const log = (text: string): GameEvent => ({ type: "claim-log", text });
const stop = { speed: 0, sail: 0, turn: 0, rudder: 0 } as const;
function towards(a: Vec, b: Vec, by: number) {
  const part = by / dist(a, b);
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

/** Test a real change of water, never a change of destination or a stale region after moving a ship. */
export function blockade(g: Game, from: Vec): GameEvent[] | undefined {
  const { world, ship } = g;
  const end = regionAt(world, ship);
  if (end.id === g.region || !barred(g, ship, from, ship)) return;
  const deep = regionAt(world, from);
  const side = (end.ring === "inner" ? end : sideAt(world, ship)).id;
  const by = guard(g, side);
  const to = towards(ship, end, B.back);
  const start = towards(from, deep, B.back);
  delete g.course;
  g.work = null;
  Object.assign(ship, stop, start, { heading: Math.atan2(to.y - start.y, to.x - start.x) });
  g.region = deep.id;
  const left = missingSeas(g);
  const hail = LINES[by];
  if (ship.kind !== "leviathan" || left.length)
    return [
      log(
        [hail, ship.kind !== "leviathan" && LINES.small, B.need, left.length && B.missing(left)]
          .filter(Boolean)
          .join(" "),
      ),
    ];
  const guardBoat = GUARDS[by];
  const fight = challenge(g, guardBoat.name, "brig", [...guardBoat.gear], B.range, { alone: true });
  g.inner.ram = { side, foe: fight.id, progress: 0, from: start, to };
  return [log(hail), ...fight.events];
}

function back(g: Game, holed: boolean) {
  const { ram } = g.inner;
  if (!ram) return [];
  Object.assign(g.ship, ram.from, stop);
  delete g.inner.ram;
  if (!holed) return [];
  g.ship.hull = Math.max(B.afloat, Math.min(g.ship.hull, HULL.holed - 1));
  g.ship.hands = Math.max(1, g.ship.hands);
  return [log(LINES.back)];
}

export function afterGuard(g: Game, events: GameEvent[]) {
  const { ram } = g.inner;
  if (!ram || g.battle) return [];
  g.boats = g.boats.filter((b) => b.id !== ram.foe);
  const fled = events.some((e) => e.type === "battle-over" && e.how === "fled");
  if (g.ship.kind !== "leviathan" || fled || g.ship.hull < HULL.holed)
    return back(g, g.ship.kind === "leviathan" && g.ship.hull < HULL.holed);
  return [log(B.run)];
}

/** The fight has set the heading. Full ahead makes headway. The guns keep firing if she slows. */
export function runLine(g: Game): GameEvent[] {
  const { ship, inner } = g;
  const { ram } = inner;
  if (!ram) return [];
  const events: GameEvent[] = [];
  const duration = B.seconds * TICKS_PER_SECOND;
  if (ship.sail === 2) {
    if (!ram.progress) events.push(log(LINES.ahead));
    ram.progress++;
    const speed = dist(ram.from, ram.to) / B.seconds;
    Object.assign(ship, towards(ram.from, ram.to, (speed * ram.progress) / TICKS_PER_SECOND), {
      speed,
    });
  } else {
    ship.speed = 0;
    ram.progress = 0;
    Object.assign(ship, ram.from);
  }
  if (g.tick % TICKS_PER_SECOND === 0) ship.hull -= B.shot;
  if (ship.hull < HULL.holed) return [...events, ...back(g, true)];
  if (ram.progress === duration) {
    inner.open.push(ram.side);
    inner.broken.push(ram.side);
    delete inner.ram;
    g.region = regionAt(g.world, ship).id;
    events.push({ type: "entered-region", region: g.region }, log(LINES.through));
  }
  return events;
}
