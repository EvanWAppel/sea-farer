import type { Answer, Step } from "../../content/claiming";
import { FITTINGS } from "../../content/fittings";
import { GOOD_IDS, GOODS, type Goods } from "../../content/goods";
import { VIEW } from "../../content/powers";
import { findersKeepers } from "../../content/seas/finders-keepers";
import { BACK, lines as L, PAD, PORT, SEA, terms as T, W } from "../../content/seas/finders-words";
import { DISC, TICKS_PER_SECOND as HZ } from "../../content/tuning";
import { dist, polar, TAU } from "../geometry";
import { next } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type Game, type GameEvent, ticksIn } from "../state";
import type { Island } from "../world";
import { air, flight, landFlight, launch, watchStorm } from "./finders-flight";
import { island, local, log, lost, memory } from "./finders-keepers";

const here = (g: Game) => g.world.regions[g.region]?.name === SEA;
const attended = (g: Game, id: number) => g.holdings.some((h) => h.island === id);
const perk = (g: Game, t: SeaTools, key: string) => t.perksOf(g).some((p) => p.name === key);
const cargo = (hold: Goods) => GOOD_IDS.filter((k) => hold[k] > 0);
const worth = (g: Game) => GOOD_IDS.reduce((n, k) => n + g.ship.hold[k] * GOODS[k].value, 0);
const safe = (g: Game, i: Island) =>
  attended(g, i.id) || g.world.ports.some((p) => p.island === i.id);
export function away(g: Game) {
  const f = g.seas[SEA]?.facts;
  return f?.airX !== undefined || !!f?.raid;
}
export function hasGyro(g: Game) {
  return g.seas[SEA]?.facts[`gyro:${g.called}`] === true;
}
export function fit(g: Game, t: SeaTools) {
  const f = t.remember(g, findersKeepers).facts;
  f[`gyro:${g.called}`] = true;
  delete f.auction;
  return [log(L.sale)];
}

export function strip(g: Game, share = T.take) {
  const f = memory(g).facts;
  const items = cargo(g.ship.hold).map((k) => {
    const n = Math.ceil(g.ship.hold[k] * share);
    g.ship.hold[k] -= n;
    f[`owed:${k}`] = Number(f[`owed:${k}`] ?? 0) + n;
    return W.count(n, GOODS[k].name);
  });
  return items.length
    ? [log(L.board), log(L.signed), log(W.receiptFor(items.join(", "))), log(L.bill)]
    : [log(L.empty)];
}
function deliver(g: Game, kind: "owed" | "return") {
  const f = memory(g).facts;
  const events: GameEvent[] = [];
  for (const k of GOOD_IDS) {
    const key = `${kind}:${k}`;
    if (!f[key]) continue;
    g.stores[k] += Number(f[key]);
    events.push(log(W.count(Number(f[key]), GOODS[k].name)));
    delete f[key];
  }
  return events.length ? [log(L.scream), log(W.return), ...events] : [];
}
function necklace(g: Game) {
  const f = memory(g).facts;
  const lisa = g.world.islands.find((i) => i.name === "Widow's Kettle");
  if (
    !lisa ||
    !g.claims.problems.some((p) => p.island === lisa.id && p.step === null) ||
    g.claims.things.includes(W.wet)
  )
    return [];
  g.claims.things.push(W.wet);
  delete f.dropped;
  return [log(W.wet), log(W.dropped)];
}
export function restore(g: Game) {
  return [...deliver(g, "owed"), ...necklace(g)];
}
export function onLoss(g: Game, cargo?: Partial<Goods>) {
  const f = memory(g).facts;
  if (!cargo) {
    delete f[`gyro:${g.called}`];
    landFlight(g);
    finishRaid(g);
  }
  if (f.end !== "found") return;
  f.returnAt ??= g.tick + ticksIn(T.days);
  for (const k of GOOD_IDS) {
    const n =
      Math.ceil(((cargo ?? g.ship.hold)[k] ?? 0) * T.recovery) +
      (!cargo && k === "salvage" ? T.scrap : 0);
    if (n) f[`return:${k}`] = Number(f[`return:${k}`] ?? 0) + n;
  }
}

function finishRaid(g: Game) {
  const f = memory(g).facts;
  delete f.raid;
  delete f.holes;
  delete f.hands;
  delete f.shots;
  delete f.cost;
  f.next = g.tick + ticksIn(T.raidDays * (f.papers ? T.papers : 1));
}
function barges(g: Game, chase: boolean) {
  const f = memory(g).facts;
  const count = g.holdings.filter((h) => local(g, h.island).region === g.region).length;
  return Math.max(
    0,
    T.barges - count - Number(f.sunk ?? 0) + (chase ? 0 : Math.floor(worth(g) / T.extra)),
  );
}
export function account(g: Game) {
  const f = memory(g).facts;
  return {
    name: L.names[Number(f.sunk ?? 0) % L.names.length] as string,
    value: worth(g),
    cost: Number(f.cost ?? 0),
  };
}
function tally(g: Game, t: SeaTools, chase: boolean): Step {
  const f = memory(g).facts;
  const { cost, name, value } = account(g);
  const holes = Number(f.holes ?? 0);
  const n = barges(g, chase);

  const hands = Number(f.hands ?? 0),
    shots = Number(f.shots ?? 0);
  const spikes = 1 - (g.tick % ticksIn(T.year)) / ticksIn(T.year);
  const text = [W.tally(name, n, value, cost, holes), W.details(hands, shots, spikes)].join(" ");
  function turn(action: "board" | "fire" | "dump" | "yield" | "escape", good?: keyof Goods) {
    return () => {
      const events: GameEvent[] = [];
      if (action === "yield") {
        finishRaid(g);
        return chase ? lost(g) : strip(g);
      }
      const firing = action === "fire",
        boarding = action === "board";
      if (action === "dump")
        for (const k of cargo(g.ship.hold)) if (!good || k === good) g.ship.hold[k] = 0;
      if (firing || boarding) events.push(log(firing ? L.hit : L.hand));
      const risk = perk(g, t, W.firebrand) ? T.risk : 1;
      f.cost = cost + Math.ceil((T.shot + (firing ? T.hole : boarding ? T.hand : 0)) * risk);
      f.hands = hands + Number(boarding);
      f.shots = shots + 1;
      f.holes = holes + Number(firing);
      let left = n;
      if (f.holes >= T.holes) {
        left--;
        f.sunk = Number(f.sunk ?? 0) + 1;
        f.holes = 0;
        events.push(log(W.sunk));
      }
      const damage =
        action === "escape" ? T.escape : Math.ceil(Math.min(left, T.chase) * T.damage * spikes);
      if (f.cost > worth(g) || left <= 0) {
        const copy = W.tally(name, left, worth(g), f.cost, f.holes);
        finishRaid(g);
        if (chase) f.phase = "along";
        return [...events, log(L.loss), log(copy)];
      }
      if (g.ship.hull <= damage) {
        finishRaid(g);
        return [...events, ...(chase ? lost(g) : strip(g))];
      }
      g.ship.hull -= damage;
      if (action === "escape") {
        finishRaid(g);
        f.phase = "along";
        events.push(log(W.gone));
      }
      return events;
    };
  }
  const choices: [Answer, ...Answer[]] = [{ says: W.board, act: turn("board") }];
  if (g.ship.gear.includes("guns")) choices.unshift({ says: W.fire, act: turn("fire") });
  if (chase) choices.unshift({ says: W.outrun, act: turn("escape") });
  for (const k of cargo(g.ship.hold))
    choices.push({ says: W.dumpOne(GOODS[k].name), act: turn("dump", k) });
  choices.push({ says: W.dump, act: turn("dump") }, { says: W.yield, act: turn("yield") });
  return { text, speaker: W.voice(name), choices, hideButton: true };
}
export function escort(g: Game, t: SeaTools) {
  return worth(g) && barges(g, true) ? tally(g, t, true) : undefined;
}

function labels(g: Game, t: SeaTools, shore?: Island) {
  const choices: Answer[] = [];
  if (!g.world.regions[g.region]?.difficulty) return choices;
  for (const b of g.boats) {
    if (
      b.captain !== undefined ||
      (!b.flag && b.kind !== "trader") ||
      b.ship.hands ||
      dist(g.ship, b.ship) > T.low ||
      !t.regionAt(g.world, b.ship).difficulty
    )
      continue;
    choices.push({
      says: W.labelShip(b.name),
      act() {
        const why = t.sendHome(g, b);
        if (why) return [{ type: "refused", why }];
        const owner = g.powers.find((p) => p.id === b.flag);
        if (owner) owner.view = Math.max(-VIEW.most, owner.view - T.view);
        else if (b.bound?.island != null) t.warmPort(g, b.bound.island, -T.view);
        return [log(W.labelShip(b.name))];
      },
    });
  }
  if (shore && !attended(g, shore.id)) {
    const port = g.world.ports.find((p) => p.island === shore.id);
    const owner = g.powers.find((p) => p.id === g.domains.find((d) => d.island === shore.id)?.by);
    if (port)
      for (const k of GOOD_IDS) {
        const n = Math.min(t.roomFor(g, k), (port.stock[k] ?? 0) - (port.usual[k] ?? 0));
        if (n <= 0) continue;
        choices.push({
          says: W.labelShip(W.count(n, GOODS[k].name)),
          act() {
            g.ship.hold[k] += n;
            port.stock[k] = Number(port.stock[k]) - n;
            if (owner) owner.view = Math.max(-VIEW.most, owner.view - T.view);
            else t.warmPort(g, shore.id, -T.view);
            return [];
          },
        });
      }
  }
  return choices;
}

export function activities(g: Game, t: SeaTools, shore?: Island) {
  const f = g.seas[SEA]?.facts;
  if (!f) return [];
  if (air(g)) return [{ island: PAD, card: { ...flight(g, t), speaker: W.voice(W.gyro) } }];
  if (f.raid) return [{ island: PORT, card: tally(g, t, false) }];
  const choices: Answer[] = [];
  if (f.tow)
    choices.push({
      says: W.cut,
      act() {
        delete f.tow;
        delete f.idle;
        return [];
      },
    });
  if (f.paper)
    choices.push({
      says: W.scrape,
      act() {
        delete f.paper;
        return [];
      },
    });
  if (hasGyro(g) && g.world.regions[g.region]?.ring !== "hub")
    choices.push({ says: W.up, act: () => launch(g, t) });
  if (g.claims.things.includes(W.wet))
    choices.push({
      says: W.drop,
      act() {
        g.claims.things = g.claims.things.filter((s) => s !== W.wet);
        f.dropped = true;
        return [];
      },
    });
  if (f.end === "keep") choices.push(...labels(g, t, shore));
  if (!choices.length) return [];
  const text = f.tow
    ? W.tow
    : f.paper
      ? W.paper
      : hasGyro(g)
        ? W.gyro
        : f.end === "keep"
          ? W.keep
          : W.wet;
  return [
    {
      island: PAD,
      card: { text, where: "anywhere" as const, choices: choices as [Answer, ...Answer[]] },
    },
  ];
}

function move(g: Game, t: SeaTools) {
  const f = memory(g).facts;
  if (f.phase === "stopped" || (f.phase === "label" && !f.end)) return;
  const port = island(g, PORT);
  const phase = Number(f.orbit ?? 0);
  const angle = phase + TAU / (T.period * HZ * (f.end ? T.walk : 1));
  f.orbit = angle % TAU;
  const a = polar(phase, T.orbit),
    b = polar(angle, T.orbit);
  const shift = (p: { x: number; y: number }) => {
    p.x += b.x - a.x;
    p.y += b.y - a.y;
  };
  if ((g.ship.anchored || g.ship.aground === port.id) && t.atCoast(port, g.ship)) shift(g.ship);
  shift(port);
  for (const s of g.world.sites) if (s.island === port.id) shift(s);
}

function pilfer(g: Game) {
  const events: GameEvent[] = [];
  for (const { ship, island: id, called } of g.laidUp) {
    const place = local(g, id);
    if (
      !g.world.regions[place.region]?.difficulty ||
      id === g.home ||
      (attended(g, id) && g.world.ports.some((p) => p.island === id)) ||
      g.holdings.some((h) => h.island === id && h.buildings.includes("harbour")) ||
      next(g.rng) >= T.pilfer
    )
      continue;
    const good = cargo(ship.hold)[0];
    if (good) {
      const n = Math.ceil(ship.hold[good] * T.take);
      ship.hold[good] -= n;
      events.push(log(W.receiptFor(`${called} · ${W.count(n, GOODS[good].name)}`)));
    } else {
      const gear = ship.gear.pop();
      if (gear) events.push(log(W.receiptFor(`${called} · ${FITTINGS[gear].name}`)));
    }
  }
  return events;
}
export function passWater(g: Game, t: SeaTools) {
  const f = memory(g).facts;
  const events: GameEvent[] = [];
  const { ship, tick } = g;
  move(g, t);
  if (f.credit && g.coin >= Number(f.credit)) {
    g.coin -= Number(f.credit);
    delete f.credit;
    events.push(log(W.credit));
  }
  if (f.end === "found") {
    if (f.dropped || tick % HZ === 0) events.push(...necklace(g));
    if (tick >= Number(f.returnAt)) {
      delete f.returnAt;
      events.push(...deliver(g, "return"));
    }
  }
  if (f.end === "keep" && tick % ticksIn(1) === 0) events.push(...pilfer(g));
  if (here(g) && tick > 0 && tick % ticksIn(T.year) === 0) events.push(log(W.festival));
  if (air(g)) return [...events, ...watchStorm(g, t)];
  if (!here(g) || f.phase === "label" || f.phase === "stopped" || f.raid) {
    if (f.raid && (!here(g) || !worth(g))) {
      finishRaid(g);
      events.push(log(L.loss));
    }

    delete f.tow;
    return events;
  }

  if (!f.paper && t.weatherAt(g, ship).strength) {
    f.paper = true;
    events.push(log(W.paper));
  }
  if (
    ship.speed > 0 ||
    g.world.islands.some((i) => i.region === g.region && t.atCoast(i, ship) && safe(g, i))
  ) {
    delete f.tow;
    delete f.idle;
    if (ship.anchored) return events;
  } else {
    f.idle ??= tick;
    if (tick - Number(f.idle) >= T.towDelay * HZ) {
      if (!f.tow) {
        f.tow = tick;
        events.push(log(W.tow));
      }
      const port = island(g, PORT);
      const d = dist(ship, port);
      if (d > port.reach + T.clear) {
        ship.x += ((port.x - ship.x) * T.towSpeed) / (d * HZ);
        ship.y += ((port.y - ship.y) * T.towSpeed) / (d * HZ);
      }
      if (tick - Number(f.tow) > T.towDelay * HZ) {
        g.coin = Math.max(0, g.coin - T.towFee);
        f.tow = tick;
        events.push(log(W.feeTow));
      }
    }
  }

  if (g.claims.conflicts.some((c) => c.island === island(g, PORT).id) || !barges(g, false))
    return events;
  if (tick < Number(f.next ?? 0)) return events;
  f.papers = perk(g, t, W.bureaucrat);
  f.next = tick + ticksIn(T.raidDays * (f.papers ? T.papers : 1));
  if (!f.started) {
    f.started = true;
    return events;
  }
  if (!worth(g)) return [...events, log(L.empty)];
  f.raid = true;
  Object.assign(ship, { speed: 0, sail: 0, turn: 0, rudder: 0 });
  delete g.course;
  return [...events, log(L.scream), log(W.raid)];
}
export function valid(g: Game) {
  const { facts: f, settled } = memory(g);
  if (
    !g.world.islands.some((i) => i.name === PORT) ||
    !g.world.islands.some((i) => i.name === BACK)
  )
    return false;
  const conflict = g.claims.conflicts.find((c) => c.island === island(g, PORT).id);
  const end = conflict?.result;
  if (
    (f.phase !== undefined && !conflict) ||
    (f.end && f.phase !== "label") ||
    (f.raid && !here(g))
  )
    return false;
  if (f.guard !== undefined && f.guard !== W.left && f.guard !== W.right) return false;
  for (const field of ["cost", "hands", "holes", "shots", "sunk", "credit", "returnAt"]) {
    const v = f[field];
    if (v !== undefined && (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0))
      return false;
  }
  if ((settled !== null) !== !!f.end || (end ?? undefined) !== f.end) return false;
  if (
    f.phase !== undefined &&
    !["ready", "escort", "along", "ram", "stopped", "label"].includes(String(f.phase))
  )
    return false;
  if (f.phase === "label" && g.powers.some((p) => p.id === "salvage" && p.seat !== null))
    return false;
  if (f.airX !== undefined || f.airY !== undefined || f.fuel !== undefined) {
    if (
      !hasGyro(g) ||
      !g.ship.anchored ||
      typeof f.airX !== "number" ||
      typeof f.airY !== "number" ||
      typeof f.fuel !== "number" ||
      f.fuel < 0 ||
      f.fuel > T.fuel ||
      Math.hypot(f.airX, f.airY) > DISC.radius ||
      dist(g.ship, { x: f.airX, y: f.airY }) > T.fuel ||
      f.raid
    )
      return false;
  }
  if (
    f.shelter !== undefined &&
    (!air(g) || !g.world.islands.some((i) => i.id === f.shelter && i.region === g.region))
  )
    return false;
  if (
    g.claims.problems.some((p) => p.island === island(g, BACK).id && p.claimed) &&
    !g.claims.things.includes(W.mitten)
  )
    return false;
  return Object.entries(f).every(
    ([key, value]) =>
      (!key.startsWith("owed:") && !key.startsWith("return:")) ||
      (typeof value === "number" && Number.isSafeInteger(value) && value > 0),
  );
}
