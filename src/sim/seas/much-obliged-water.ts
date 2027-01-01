import type { BattleOutcome, Speech } from "../../content/claiming";
import {
  labels as l,
  pictures,
  rules as r,
  SEA,
  words as w,
} from "../../content/seas/much-obliged-words";
import { words as mourning } from "../../content/seas/not-amused-words";
import { SIGHT, SLOW_TICKS } from "../../content/tuning";
import { UR_GAMESH } from "../../content/ur-gamesh";
import { dist, polar, TAU } from "../geometry";
import type { Watched } from "../neon";
import { next, pick, seedRng } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type Game, type GameEvent, ticksIn } from "../state";
import type { Region } from "../world";
import { raised } from "./not-amused";

const log = (text: string): GameEvent => ({ type: "claim-log", text });
const memory = (g: Game) => g.seas[SEA]?.facts;
function facts(g: Game) {
  const f = memory(g);
  if (!f) throw Error("Missing Much Obliged");
  return f;
}
export const cursed = (g: Game) => memory(g)?.end === "curse" && !memory(g)?.caught;
export const promoted = (g: Game) => memory(g)?.end === "line";
export const wageRate = (g: Game) => (promoted(g) ? r.raise : 1);
const mandate = (g: Game) => g.seas.Tena?.facts.ending === "mandate";
export function fleet(g: Game) {
  const f = memory(g);
  if (f?.defeated) return 0;
  const held = g.holdings.filter((h) =>
    g.world.islands.some((i) => i.id === h.island && g.world.regions[i.region]?.name === SEA),
  ).length;
  return Math.max(
    0,
    r.ships - held - (f?.date ? r.arrears : 0) - Number(f?.sunk ?? 0) + Number(mandate(g)),
  );
}
export function patrols(g: Game, sea: Region, time: number) {
  const count = fleet(g);
  return Array.from({ length: count }, (_, i) => {
    const p = polar((TAU * i) / count + time / r.patrolPeriod, r.patrolRadius);
    return { x: sea.x + p.x, y: sea.y + p.y };
  });
}
export const openChains = (g: Game) => !!(memory(g)?.title || g.seas.Kopekiya?.facts.organized);
export function rites(g: Game) {
  return g.claims.conflicts.find(
    (c) =>
      g.world.regions[g.world.islands.find((i) => i.id === c.island)?.region ?? -1]?.name ===
      UR_GAMESH,
  )?.result;
}
function toll(g: Game) {
  const result = rites(g);
  return result === "kept" ? r.toll / 2 : result === "burned" ? r.toll * 2 : r.toll;
}
export function sail(g: Game): GameEvent[] {
  const f = facts(g),
    sea = g.world.regions[g.region];
  if (!sea || f.hail || g.ship.anchored) return [];
  const distance = dist(g.ship, sea);
  const chain = r.chainRadius.find((radius) => Math.abs(distance - radius) <= r.reach);
  if (!chain) {
    delete f.through;
    f.distance = distance;
  } else if (!f.through && !f[`broken${chain}`]) {
    if (raised(g)) {
      f.through = true;
      return [log(mourning.hats)];
    }
    if (openChains(g)) {
      f.through = true;
      return [log(l.dropped)];
    }
    f.hail = "chain";
    f.chain = chain;
    g.ship.speed = 0;
    g.ship.sail = 0;
    delete g.course;
    return [];
  }
  if (
    g.seas[SEA]?.arrived &&
    !f.end &&
    fleet(g) > 0 &&
    g.tick >= Number(f.nextKnight ?? 0) &&
    Math.abs(distance - r.patrolRadius) < r.patrolReach
  ) {
    f.nextKnight = g.tick + ticksIn(r.patrolDays);
    if (
      next(g.rng) <
      r.challenge * (mandate(g) ? r.mandate : 1) * (g.seas.Kopekiya?.facts.forged ? r.firebrand : 1)
    )
      f.hail = "knight";
  }
  return [];
}
export function passage(g: Game): Speech | undefined {
  const f = memory(g);
  if (f?.hail === "chain") {
    const cost = toll(g);
    return {
      lines: [f.halted ? l.chain : w.halt],
      answers: [
        ...(g.coin >= cost ? [{ label: l.pay(cost), reply: [] }] : []),
        ...(g.ship.kind === "leviathan" ? [{ label: l.break, reply: [l.rude] }] : []),
        { label: l.turn, reply: [] },
      ],
    };
  }
  if (f?.hail === "knight")
    return {
      lines: [l.herald],
      answers: [
        { label: l.accept, reply: [l.how, next({ ...g.rng }) < r.win ? l.hit : l.lost] },
        { label: l.refuse, reply: [] },
      ],
    };
}
export function answerHail(g: Game, choice: number | null) {
  const f = facts(g);
  const said = passage(g)?.answers?.[choice ?? -1]?.label;
  delete f.hail;
  if (said === l.accept) return [log(next(g.rng) < r.win ? l.hit : l.lost)];
  if (!f.chain) return [];
  f.halted = true;
  if (said === l.break) f[`broken${f.chain}`] = true;
  else if (said === l.pay(toll(g))) {
    g.coin -= toll(g);
    f.through = true;
  } else {
    const sea = g.world.regions[g.region];
    if (!sea) throw Error("Missing sea");
    const heading = Math.atan2(g.ship.y - sea.y, g.ship.x - sea.x);
    const radius = Number(f.chain);
    const p = polar(
      heading,
      radius + (Number(f.distance ?? radius) > radius ? 1 : -1) * (r.reach + 1),
    );
    Object.assign(g.ship, { x: sea.x + p.x, y: sea.y + p.y });
  }
  delete f.chain;
  return [];
}
export function battle(g: Game, how: BattleOutcome): GameEvent[] {
  const fight = g.battle;
  if (!promoted(g) || how !== "round" || fight?.round !== r.knightRound) return [];
  const foe = fight.fighters.find((f) => f.side === "them" && !f.out);
  const ship = g.boats.find((b) => b.id === foe?.boat)?.ship;
  if (!ship) return [];
  ship.hull = Math.max(1, ship.hull - r.help);
  return [log(l.relief)];
}
export function tick(g: Game, tools: SeaTools) {
  const f = facts(g);
  const events = inherit(g, tools);
  if (typeof f.post === "number" && g.tick >= f.post) {
    const z = g.seas.Kopekiya?.facts;
    if (z && !z.resume) {
      Object.assign(z, { offered: true, told: true, resume: true });
      events.push(log(l.arrived));
    }
    delete f.post;
  }
  if (!cursed(g) || g.battle || g.tick % SLOW_TICKS !== 0) return events;
  const days = Math.floor((g.tick - Number(f.paid)) / ticksIn(1));
  if (days > 0) {
    f.paid = Number(f.paid) + days * ticksIn(1);
    const coin = days * r.interest * g.holdings.length;
    g.coin += coin;
    if (coin) events.push(log(l.due(coin)));
  }
  const start = Number(f.start);
  if (g.tick < start) return events;
  if (g.tick - Number(f.letter) >= ticksIn(r.letterDays)) {
    events.push(log(w.letter));
    f.letter = g.tick;
  }
  const from = { x: Number(f.x), y: Number(f.y) };
  const distance = dist(from, g.ship);
  const step = Math.min(
    distance,
    (r.speed * (g.tick - Math.max(start, Number(f.last)))) / ticksIn(1),
  );
  const angle = Math.atan2(g.ship.y - from.y, g.ship.x - from.x);
  const move = polar(angle, step);
  f.x = from.x + move.x;
  f.y = from.y + move.y;
  f.last = g.tick;
  const region = tools.regionAt(g.world, { x: f.x, y: f.y }).id;
  if (step > 0) {
    f[`trail:${region}`] = g.tick;
    f[`heading:${region}`] = angle;
  }
  const gap = distance - step;
  if (gap <= r.near && !f.near) {
    events.push(log(w.quay));
    f.near = true;
  }
  if (gap > r.near && f.near) {
    events.push(log(w.left));
    delete f.near;
  }
  if (gap > r.warn) delete f.warning;
  else if (!f.warning) {
    f.warning = g.tick + ticksIn(r.grace);
    events.push(log(w.close));
  } else if (g.tick >= Number(f.warning) && gap === 0) {
    f.caught = true;
    tools.loseShip(g, "sunk");
    events.push(log(w.caught), log(l.move), { type: "sunk" });
  }
  return events;
}

export function mural(g: Game, id: number) {
  const f = memory(g);
  const image = f?.[`art:${id}`];
  if (typeof image !== "number") return;
  return [pictures[image], f?.[`wet:${id}`] !== undefined && l.wet, f?.[`brush:${id}`] && l.brush]
    .filter(Boolean)
    .join(" ");
}

/** One slot per sea. Keep both the painted wall and its eventual removal out of view. */
export function marginalia(g: Game, view?: Watched): GameEvent[] {
  const f = memory(g);
  if (!f?.fig || (g.tick % SLOW_TICKS && g.tick - Number(f.paint) < ticksIn(r.artDays))) return [];
  const events: GameEvent[] = [];
  const due = g.tick - Number(f.paint) >= ticksIn(r.artDays);
  if (due) f.paint = g.tick;
  for (const sea of g.world.regions) {
    const id = sea.id;
    const key = `wall:${id}`;
    const wall: unknown = f[key];
    if (!due && wall === undefined) continue;
    const rng = seedRng(`${g.seed}:fig:${id}:${g.tick}`);
    const options =
      wall === undefined ? g.world.islands.filter((i) => i.region === id) : g.world.islands;
    if (!options.length) continue;
    const at = wall === undefined ? pick(rng, options) : options.find((i) => i.id === wall);
    if (!at) continue;
    const seen = dist(g.ship, at) <= SIGHT.island + at.reach;
    const watching =
      seen ||
      (view &&
        Math.abs(view.x - at.x) <= view.halfWidth + at.reach &&
        Math.abs(view.y - at.y) <= view.halfHeight + at.reach);
    const art = `art:${at.id}`,
      wet = `wet:${at.id}`,
      brush = `brush:${at.id}`,
      last = `seen:${at.id}`;
    if (wall !== undefined) {
      if (
        f[wet] !== undefined &&
        (!cursed(g) || g.tick - Number(f[`trail:${id}`]) > ticksIn(r.wetDays))
      )
        delete f[wet];
      if (seen) {
        if (!f[last]) {
          const caption = mural(g, at.id);
          if (!caption) throw Error("Missing marginalia");
          events.push(log(caption));
          if (!f.crew && r.snailPictures.some((n) => n === f[art])) {
            events.push(log(l.crew));
            f.crew = true;
          }
        }
        f[last] = g.tick;
      }
      if (!watching && f[last] && g.tick - Number(f[last]) >= ticksIn(r.gone)) {
        for (const k of [key, art, wet, brush, last]) delete f[k];
      }
      continue;
    }
    if (watching || next(rng) >= r.paint) continue;
    f[key] = at.id;
    const trail = f[`trail:${id}`];
    if (cursed(g) && typeof trail === "number" && g.tick - trail <= ticksIn(r.wetDays)) {
      f[art] = pick(rng, r.snailPictures);
      f[wet] = Number(f[`heading:${id}`]);
    } else {
      f[art] =
        next(rng) < r.snailWeight
          ? pick(rng, r.snailPictures)
          : Math.floor(next(rng) * pictures.length);
      if (next(rng) < r.brush) f[brush] = true;
    }
  }
  return events;
}

/** The nobles' title lapses when the castle falls. They never inherit a player's claim. */
export function nobleShore(g: Game, id: number) {
  const f = memory(g);
  if (f?.defeated || g.holdings.some((h) => h.island === id)) return false;
  return (
    !!f?.[`inherited:${id}`] ||
    g.world.regions[g.world.islands.find((i) => i.id === id)?.region ?? -1]?.name === SEA
  );
}
function inherit(g: Game, tools: SeaTools): GameEvent[] {
  const f = facts(g);
  if (f.defeated || g.tick < Number(f.probate ?? ticksIn(r.inheritDays))) return [];
  const pending = f.heir;
  const weak = g.domains.find(
    (d) =>
      d.strength < r.weak &&
      (pending === undefined || pending === d.island) &&
      !g.powers.some((p) => p.seat === d.island) &&
      !g.holdings.some((h) => h.island === d.island) &&
      g.world.islands.some((i) => i.id === d.island && g.world.regions[i.region]?.difficulty !== 0),
  );
  f.probate = g.tick + ticksIn(r.inheritDays);
  delete f.heir;
  const land = weak && g.world.islands.find((i) => i.id === weak.island);
  if (!weak || !land) return [];
  if (pending === undefined) {
    f.heir = land.id;
    f.probate = g.tick + ticksIn(r.noticeDays);
    return [log(l.heraldAt(land.name))];
  }
  tools.callHome(g, (fleet) => fleet.why === "patrol" && fleet.to === land.id);
  g.domains = g.domains.filter((d) => d !== weak);
  f[`inherited:${land.id}`] = true;
  return [log(l.inherited(land.name))];
}
