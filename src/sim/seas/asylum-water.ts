import type { Answer, Conflict, Step } from "../../content/claiming";
import { VIEW } from "../../content/powers";
import { A, asylum } from "../../content/seas/asylum";
import { HOST, pictures, SEA, W, wards, way } from "../../content/seas/asylum-words";
import { labels as peat } from "../../content/seas/blue-murder-words";
import { links } from "../../content/seas/sea-links";
import { things } from "../../content/seas/things";
import type { Effects } from "../../content/trades";
import { HULL, TICKS_PER_SECOND as HZ, RIG } from "../../content/tuning";
import { mostHands } from "../fittings";
import { dist } from "../geometry";
import type { SeaMemory } from "../sea-memory";
import type { SeaTools } from "../sea-tools";
import { type Boat, type Game, type GameEvent, isNight, ticksIn } from "../state";
import { facts, note } from "./asylum";
import { invitedHost } from "./invitation";
import { promoted } from "./much-obliged-water";

type Facts = SeaMemory["facts"];
const here = (g: Game) => g.world.regions[g.region]?.name === SEA;
const load = (g: Game) => (g.ship.kind === "frigate" ? A.frigate : wards.length - 1);
const waiting = (f: Facts): string[] =>
  wards.filter((w) => w.island !== HOST && !f[`aboard:${w.island}`]).map((w) => w.island);
const big = (g: Game) => g.ship.kind === "frigate" || g.ship.kind === "leviathan";
function launch(g: Game, f: Facts) {
  delete f.retry;
  f.running = true;
  f.volley = g.tick + A.broadside * HZ;
  f.distance = 0;
  f.sailed = 0;
  if (!f.ships) return [note(W.sail)];
  if (f.launched) return [note(W.run)];
  f.launched = true;
  return [note(way.fleet), note(way.shout), note(W.run)];
}
function readyToLaunch(g: Game, left: string[]) {
  return !left.length || (g.ship.kind === "frigate" && left.length === load(g));
}
function board(g: Game, shore: string, f: Facts) {
  f[`aboard:${shore}`] = true;
  const left = waiting(f);
  if (readyToLaunch(g, left)) return [note(way.patients), ...launch(g, f)];
  return [note(W.waiting(left))];
}
export function wayOut(
  g: Game,
  initial: Conflict,
  perks: readonly string[],
  shore: string | undefined,
): Step | undefined {
  const f = facts(g);
  if (!f) return;
  if (f.clear) {
    if (shore !== HOST) return;
    if (f.read) {
      const [open, keys] = initial.choices;
      if (!g.seas[SEA]?.pressed || !keys) return initial;
      return {
        ...initial,
        choices: [
          open,
          { ...keys, after: [W.pocket, W.turned(g.player)].join(" "), picture: pictures.turned },
        ],
      };
    }
    return {
      text: way.one,
      turns: [way.one, way.who, way.two, way.pen, way.three, way.shelf, way.ill, way.bed, way.rest],
      choices: [
        {
          says: W.read,
          act: (game, id, tools) => {
            f.read = true;
            return [
              ...(game.holdings.some((h) => h.island === id)
                ? []
                : tools.takeIsland(game, id, "agreement")),
              ...tools.defeat(game, "attendants"),
            ];
          },
        },
      ],
    };
  }
  if (f.running) {
    const shots: Answer[] = [];
    if (f.blankets && !f.throwing)
      shots.push({
        says: W.throw,
        act: () => {
          f.throwing = g.tick + HZ * A.throwTime;
          return [];
        },
      });
    if (f.ships && g.ship.gear.includes("guns") && !f.firing)
      shots.push({
        says: W.fire,
        act: () => {
          f.firing = g.tick + HZ * A.broadside;
          f.ships = Math.max(0, Number(f.ships) - A.shot);
          return [];
        },
      });
    if (!shots.length) return;
    return {
      text: W.fleet(Number(f.ships), Number(f.blankets ?? 0)),
      choices: shots as [Answer, ...Answer[]],
    };
  }
  if (!shore || !wards.some((w) => w.island === shore)) return;
  if (!f.collect) {
    if (!invitedHost(g, initial.island)) return;
    const later = { says: W.later, after: way.later, act: () => [] };
    if (!big(g)) return { text: W.ship, choices: [later] };
    return {
      text: way.invite,
      choices: [
        {
          says: W.out,
          after: W.waiting(waiting(f)),
          act: () => {
            const held = g.holdings.filter(
              (h) =>
                g.world.regions[g.world.islands.find((i) => i.id === h.island)?.region ?? -1]
                  ?.name === SEA,
            );
            f.ships =
              A.ships -
              held.length * A.perIsland +
              A.favour * (Number(perks.includes("Iconoclast")) - Number(perks.includes("Devout")));
            f.collect = true;
            return [note(W.waiting(waiting(f)))];
          },
        },
        later,
      ],
    };
  }
  if (!big(g)) return;
  if (f.retry) return { text: way.lost, choices: [{ says: W.retry, act: () => launch(g, f) }] };
  if (!waiting(f).includes(shore)) return;
  const left = waiting(f).filter((name) => name !== shore);
  return {
    where: { island: shore },
    text: W.waiting(waiting(f)),
    choices: [
      {
        says: W.collect,
        ...(!readyToLaunch(g, left) && { after: W.waiting(left) }),
        act: () => board(g, shore, f),
      },
    ],
  };
}

// One ship falls astern for each stretch of water sailed. Keep that count through a loss.
function fleet(g: Game, f: Facts): GameEvent[] {
  if (Number(f.firing) <= g.tick) delete f.firing;
  if (Number(f.throwing) <= g.tick) {
    delete f.throwing;
    delete f.blankets;
  }
  if (!g.ship.anchored && !f.throwing) {
    f.sailed = Number(f.sailed) + g.ship.speed / HZ;
    const d = Number(f.distance) + g.ship.speed / HZ;
    f.ships = Math.max(0, Number(f.ships) - Math.floor(d / A.pace));
    f.distance = d % A.pace;
  }
  if (big(g) && !f.ships && Number(f.sailed) < A.clearance) return [];
  if (!f.ships || !big(g)) {
    const lost = !big(g);
    endRun(f);
    if (lost) {
      f.retry = true;
      return [note(way.lost)];
    }
    if (waiting(f).length) return [note(W.again)];
    f.clear = true;
    return [note(way.clear), note(W.missing), note(W.return)];
  }
  if (g.tick < Number(f.volley)) return [];
  f.volley = g.tick + HZ * A.broadside;
  f.blankets = Number(f.blankets ?? 0) + 1;
  if (f.blankets < (g.ship.kind === "frigate" ? A.frigateLimit : A.limit))
    return [note(way.hit), note(W.run)];
  endRun(f);
  f.retry = true;
  g.ship.sail = 0;
  g.ship.speed = 0;
  return [note(way.sleep), note(way.lost)];
}
function endRun(f: Facts) {
  for (const key of ["running", "firing", "throwing", "blankets", "distance", "sailed", "volley"])
    delete f[key];
}
export function settle(g: Game, tools: SeaTools) {
  const f = tools.remember(g, asylum).facts;
  const result = g.claims.conflicts.find(
    (c) => g.world.islands.find((i) => i.id === c.island)?.name === HOST,
  )?.result;
  if (result === "openHouse") {
    f.open = true;
    if (
      tools.ending(g) === "kept" &&
      g.claims.problems.some(
        (p) => p.step === null && g.world.islands.find((i) => i.id === p.island)?.name === "Abna",
      )
    )
      f.pirrig = true;
  } else f.keys = true;
  return [];
}

export function fog(g: Game) {
  const region = g.world.regions.find((r) => r.name === SEA);
  if (region) return { x: region.x + A.fogX, y: region.y + A.fogY };
}
export function launchAt(g: Game) {
  const f = facts(g);
  if (!here(g) || !isNight(g) || f?.read || f?.passed || !g.ship.anchored) return;
  const distance = Math.max(0, 1 - Number(f?.round ?? 0) / (HZ * A.roundSeconds)) * A.roundRadius;
  return { x: g.ship.x + distance, y: g.ship.y };
}
function atRisk(g: Game) {
  const f = facts(g);
  return !f?.away && !f?.passed && g.ship.hands > Math.max(1, g.people.length);
}
export function canHang(g: Game) {
  return !facts(g)?.engaged && g.claims.things.includes(peat.sign) && atRisk(g) && !!launchAt(g);
}
function night(g: Game, f: Facts, tools: SeaTools) {
  const s = g.ship;
  if (!isNight(g)) {
    delete f.round;
    delete f.passed;
    if (!f.away) return [];
    const ship = [g, ...g.laidUp, ...g.captains].find((b) => b.called === f.away)?.ship ?? g.ship;
    if (!ship.logbook && f.hand) tools.syncRoster(g);
    if (ship.hands < mostHands(ship)) ship.hands++;
    if (ship.logbook && typeof f.hand === "string") {
      const crew = ship.logbook.crew;
      crew.unshift({ name: f.hand, origin: Number(f.origin), xp: Number(f.xp) });
      // If the berth was filled, both names stay on the roll until somebody leaves.
      ship.hands = Math.max(ship.hands, crew.length);
    }
    for (const key of ["away", "hand", "origin", "xp"]) delete f[key];
    return [note(W.back)];
  }
  if (!here(g) || !s.anchored || f.read) {
    delete f.round;
    return [];
  }
  if (!atRisk(g)) return [];
  f.round = Number(f.round ?? 0) + 1;
  if (f.round < HZ * A.roundSeconds) return [];
  if (f.engaged && g.claims.things.includes(peat.sign)) {
    f.passed = true;
    delete f.round;
    return [note(things.round)];
  }
  f.away = g.called;
  const hand = s.logbook?.crew.find((h) => !h.specialist);
  if (hand && s.logbook) {
    s.logbook.crew = s.logbook.crew.filter((h) => h !== hand);
    Object.assign(f, { hand: hand.name, origin: hand.origin, xp: hand.xp });
  }
  s.hands--;
  return [note(W.tucked)];
}
function lavender(g: Game, f: Facts) {
  const at = here(g) && fog(g);
  const limit = HZ * A.drowsy;
  if (!at || dist(at, g.ship) > A.fogRadius) {
    const asleep = f.drowsy === limit;
    delete f.drowsy;
    return asleep ? [note(W.awake)] : [];
  }
  if (f.drowsy === limit) return [];
  f.drowsy = Number(f.drowsy ?? 0) + 1;
  return f.drowsy === limit ? [note(W.sleep)] : [];
}
export function tick(g: Game, tools: SeaTools) {
  const f = tools.remember(g, asylum).facts;
  const events = [...night(g, f, tools), ...lavender(g, f)];
  if (f.running) {
    if (promoted(g) && !f.knights && g.tick >= Number(f.volley)) {
      f.knights = true;
      events.push(note(links.sleep));
    }
    events.push(...fleet(g, f));
  }
  if (f.stay !== undefined) {
    const port = g.world.islands.find((i) => i.id === f.stay);
    if (!port || !tools.atCoast(port, g.ship)) delete f.stay;
  }
  if (g.tick % ticksIn(1) === 0) {
    if (f.gus && g.tick % ticksIn(A.year) === 0) events.push(note(W.card));
    if (f.keys) g.stores.provisions = Math.max(0, g.stores.provisions - cells(g).length * A.extra);
    if (f.open)
      for (const h of g.holdings) {
        const stores = h.link === null ? h.stores : g.stores;
        stores.provisions = Math.max(0, stores.provisions - A.extra);
      }
  }
  return events;
}
export function anchor(g: Game, id: number, { roomFor }: SeaTools) {
  const f = facts(g);
  if (!f) return;
  const island = g.world.islands.find((i) => i.id === id);
  if (!island) return;
  if (g.world.regions[island.region]?.name === SEA) f[`visit:${id}`] = true;
  if (island.name === "The Pile") f.metTeen = true;
  if (f.keys && harbour(g, id)) for (const key of cells(g)) f[`heard:${key}:${id}`] = true;
  if (!f.open || f.stay === id) return;
  delete f.stay;
  if (!harbour(g, id)) return;
  f.stay = id;
  g.ship.hull = Math.min(HULL.max, g.ship.hull + A.repair);
  g.ship.rig = Math.min(RIG.max, g.ship.rig + A.repair);
  g.ship.hungry = false;
  g.ship.meal = 0;
  g.ship.hold.provisions += Math.min(A.food, roomFor(g, "provisions"));
  return [note(W.feed)];
}
function harbour(g: Game, id: number) {
  return (
    g.home === id ||
    g.world.ports.some((p) => p.island === id) ||
    g.holdings.some((h) => h.island === id && h.buildings.includes("harbour"))
  );
}
export function sheltered(g: Game) {
  return !!facts(g)?.open && g.ship.anchored && facts(g)?.stay !== undefined;
}
export function quilted(g: Game) {
  return !!facts(g)?.[`quilt:${g.called}`];
}
export function fit(g: Game, tools: SeaTools) {
  tools.remember(g, asylum).facts[`quilt:${g.called}`] = true;
  return [];
}
export function effects(g: Game, e: Effects) {
  const f = facts(g);
  if (!f) return;
  if (f.linnet) e.sight *= A.sight;
  if (quilted(g)) e.speed *= A.quilting;
  if (f.drowsy) {
    const awake = 1 - Number(f.drowsy) / (A.drowsy * HZ);
    e.speed *= awake;
    e.turn *= awake;
    e.gather *= awake;
  }
  if (f.blankets) e.speed *= A.drag ** Number(f.blankets);
  if (f.throwing) e.speed = 0;
}
export function absorbHit(g: Game) {
  const f = facts(g);
  if (!f || !quilted(g) || Number(f.hits ?? 0) >= A.hits) return false;
  f.hits = Number(f.hits ?? 0) + 1;
  return true;
}
export function cells(g: Game) {
  const f = facts(g);
  return f?.keys ? Object.keys(f).filter((k) => k.startsWith("captive:")) : [];
}
export function victory(g: Game, boat: Boat) {
  const f = facts(g);
  if (!f?.keys) return;
  f[`offer:${boat.id}`] = boat.name;
  f[`side:${boat.id}`] = boat.flag ?? boat.kind;
}
export function opposition(g: Game, boat: Boat, e: Effects) {
  const f = facts(g);
  if (!f?.keys) return;
  for (const key of cells(g))
    if (f[key.replace("captive:", "side:")] === (boat.flag ?? boat.kind)) e.aim *= A.weak;
}
export function markup(g: Game, id: number) {
  const f = facts(g);
  return cells(g).filter((key) => f?.[`heard:${key}:${id}`]).length * A.markup;
}
export function prison(g: Game): { island: number; card: Step }[] {
  const f = facts(g);
  if (!f?.keys) return [];
  const host = g.world.islands.find((i) => i.name === HOST);
  if (!host) return [];
  const choices: Answer[] = [];
  for (const [key, name] of Object.entries(f)) {
    const id = key.split(":")[1];
    const free = () => {
      delete f[key];
      delete f[`side:${id}`];
      for (const flag of Object.keys(f)) if (flag.startsWith(`heard:${key}:`)) delete f[flag];
      return [];
    };
    if (key.startsWith("offer:")) {
      choices.push(
        {
          says: W.lock(String(name)),
          picture: pictures.locked,
          pictureOnly: true,
          act: () => {
            delete f[key];
            f[`captive:${id}`] = name;
            for (const p of g.powers) p.view = Math.max(-VIEW.most, p.view - A.view);
            return [];
          },
        },
        { says: W.leave(String(name)), picture: pictures.free, pictureOnly: true, act: free },
      );
    } else if (key.startsWith("captive:"))
      choices.push({
        says: W.release(String(name)),
        picture: pictures.free,
        pictureOnly: true,
        act: free,
      });
  }
  return choices.length
    ? [
        {
          island: host.id,
          card: {
            where: "anywhere",
            text: W.keys,
            deferAfterClaim: true,
            choices: choices as [Answer, ...Answer[]],
          },
        },
      ]
    : [];
}
export function asleep(g: Game) {
  const f = facts(g);
  return f?.drowsy === A.drowsy * HZ || !!f?.throwing;
}
export function hiss(g: Game) {
  const m = g.seas[SEA];
  if (!m || !here(g) || !g.ship.anchored) return 0;
  const at = g.world.islands.find((i) => i.name === W.welcome);
  if (!at || !m.facts[`visit:${at.id}`]) return 0;
  if (dist(g.ship, at) > at.reach + A.reach) return 0;
  const inside =
    g.memory.active?.scene === "inspect" ||
    g.memory.read?.island === at.id ||
    g.claims.reply?.island === at.id;
  if (inside && !m.pressed && m.facts.house) return A.sound;
  return Math.min(A.sound, A.hiss * cells(g).length);
}
