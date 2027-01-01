import { LOYALTY } from "../../content/captains";
import type { Step } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { spoken } from "../../content/dialogue";
import { GOOD_IDS, GOODS } from "../../content/goods";
import { HULLS } from "../../content/hulls";
import { VIEW } from "../../content/powers";
import { lesson, T, TENA, tena, words } from "../../content/seas/tena";
import { TICKS_PER_SECOND } from "../../content/tuning";
import { dist, TAU, wrap } from "../geometry";
import { pick } from "../rng";
import type { SeaTools } from "../sea-tools";
import {
  type ClaimResponse,
  type Game,
  type GameEvent,
  isNight,
  secondsOf,
  ticksIn,
} from "../state";
import { gone } from "./guests";

const islandById = (world: Game["world"], id: number) => {
  const i = world.islands.find((i) => i.id === id);
  if (!i) throw Error("missing island");
  return i;
};
const resultOf = (g: Game) =>
  g.claims.conflicts.find((c) => islandById(g.world, c.island).name === "Ordan")?.result;

function facts(g: Game) {
  const m = g.seas[TENA];
  if (!m) throw Error("missing Tena");
  return m.facts;
}
const log = (text: string): GameEvent => ({ type: "claim-log", text });
const posed = (g: Game) =>
  g.world.islands.some((i) => i.name === "Tolgai" && g.seas[TENA]?.answers[i.id] !== undefined);
function prophecy(g: Game) {
  return words.sarnai[g.gender].replace("[character name]", () => g.player ?? "");
}
export function contact(g: Game, c: Contact): Contact {
  if (c.island === "Tolgai" && posed(g)) return { ...c, opening: T.finished };
  if (c.island !== "Gants") return c;
  const deputy = g.seas[TENA]?.facts.sarnai !== undefined;
  const greeting = deputy ? words.oyuna[g.gender] : prophecy(g);
  return {
    ...c,
    ...(deputy && T.oyunaPortrait),
    name: deputy ? T.deputy : T.captain,
    greeting,
    line: greeting,
  };
}
export function birthday(g: Game) {
  const card = tena.problems.find((p) => p.island === "Gants")?.steps[1];
  if (card && "choices" in card && g.seas[TENA]?.facts.sarnai !== undefined)
    return { ...card, text: T.deputyBirthday };
}
function hire(g: Game, island: number, newShip: SeaTools["newShip"]): GameEvent[] {
  const ship = newShip(
    g.world,
    islandById(g.world, island),
    secondsOf(g),
    T.stores,
    "cutter",
    "horse",
  );
  ship.hands = HULLS.cutter.maxHands;
  ship.gear = ["muskets", "grapnels"];
  const id = g.nextCaptain++;
  facts(g).sarnai = id;
  g.captains.push({
    id,
    island,
    name: T.captain,
    habit: "duels",
    loyalty: LOYALTY.starts,
    owed: 0,
    called: T.horseBoat,
    ship,
    leg: null,
    ready: g.tick,
    order: null,
    offer: null,
  });
  return [{ type: "captain-hired", id }];
}
export function tengis(g: Game) {
  return posed(g) ? words.pose : words.no;
}
export function sonsGone(g: Game) {
  return gone(g, "sons");
}
export function endOuting(g: Game) {
  const f = g.seas[TENA]?.facts;
  if (!f) return;
  const reply = g.claims.reply;
  if (f.alongside && reply?.step === -1 && islandById(g.world, reply.island).name === "Uulen")
    g.claims.reply = null;
  delete f.alongside;
  delete f.nextVisit;
  delete f.sulk;
  delete f.sailed;
  g.claims.things = g.claims.things.filter((t) => t !== T.passengers);
}
function sendAway(g: Game, refused: boolean): GameEvent[] {
  const f = facts(g);
  delete f.alongside;
  f.nextVisit = g.tick + ticksIn(T.visitDays);
  if (refused) f.sulk = g.tick + ticksIn(T.sulkDays);
  return refused ? [log(T.sulk)] : [];
}
function teach(g: Game): GameEvent[] {
  const f = facts(g);
  const next = Number(f.lesson ?? 0) + 1;
  if (next === lesson.length) {
    delete f.lesson;
    f.singing = true;
    f.evening = true;
  } else f.lesson = next;
  return [];
}
export function activities(
  g: Game,
  { newShip }: SeaTools,
  at: Game["world"]["islands"][number] | undefined,
) {
  const list: { island: string; card: Step; replace?: boolean }[] = [];
  const m = g.seas[TENA],
    f = m?.facts;
  if (m?.pressed && m.settled === null && tena.conflict && !sonsGone(g)) {
    const turns = [
      ...(posed(g) ? [spoken(T.nomi, words.chin)] : []),
      spoken(T.children, words.sons.join("\n")),
      spoken(T.attendant, words.tuya),
      tena.conflict.text,
    ];
    list.push({ island: "Ordan", replace: true, card: { ...tena.conflict, turns } });
  }
  const here = at?.name;
  if (here === "Gants" && g.gender === "neither" && f?.sarnai === undefined)
    list.push({
      island: here,
      card: {
        text: prophecy(g),
        choices: [
          {
            says: T.hire,
            picture: T.sarnaiAboard,
            pictureOnly: true,
            act: (g, id) => hire(g, id, newShip),
          },
        ],
      },
    });
  if (here === "Suun" && !f?.singing) {
    const turn = Number(f?.lesson ?? 0);
    const card = lesson[turn];
    if (card)
      list.push({
        island: here,
        replace: turn > 0,
        card: { ...card, choices: [{ ...card.choices[0], act: teach }] },
      });
  }
  if (f?.alongside && !g.battle)
    list.push({
      island: "Uulen",
      replace: true,
      card: {
        text: words.money,
        where: "anywhere",
        speaker: { name: T.sons, ...T.sonsPortrait },
        choices: [
          {
            says: T.give,
            costs: { coin: T.pocketMoney },
            after: words.paid.join("\n"),
            act: (g) => sendAway(g, false),
          },
          { says: T.refuse, after: words.refused.join("\n"), act: (g) => sendAway(g, true) },
        ],
      },
    });
  if (f?.singing)
    list.push({
      island: "Suun",
      card: {
        text: T.sing,
        where: "anywhere",
        speaker: { name: g.player ?? T.sing, portrait: "", description: "" },
        choices: [{ says: T.sing, after: T.music, act: () => [log(T.music)] }],
      },
    });
  return list;
}
export function available(g: Game, id: number, step: number) {
  const name = islandById(g.world, id).name;
  const f = g.seas[TENA]?.facts;
  if (name === "Dzuun" && step === 1) return f?.raced === true;
  if (name === "Uulen") return sonsGone(g) || step !== 1 || f?.sailed === true;
  if (name === "Zurag") return f?.awake === undefined;
  return true;
}
export function settle(g: Game, { island, step }: ClaimResponse): GameEvent[] {
  const f = facts(g);
  if (step === "conflict") {
    const end = resultOf(g);
    if (!end) {
      if (!sonsGone(g)) f.nextVisit = g.tick + ticksIn(T.visitDays);
      return [];
    }
    f.ending = String(end);
    if (end === "mandate") {
      const bureau = g.powers.find((p) => p.id === "bureau");
      if (bureau) bureau.view = Math.max(-VIEW.most, bureau.view + T.view);
      f.lastClaim = g.tick;
    }
  }
  if (islandById(g.world, island).name === "Dzuun" && step === 0) f.lap = 0;
  return [];
}
function lap(g: Game, id: number, events: GameEvent[]) {
  const i = islandById(g.world, id),
    f = facts(g);
  if (f.raced || g.ship.anchored) return;
  if (dist(g.ship, i) > i.reach + T.trackWidth) {
    f.lap = 0;
    delete f.bearing;
    return;
  }
  const angle = Math.atan2(g.ship.y - i.y, g.ship.x - i.x);
  if (typeof f.bearing === "number") f.lap = Math.max(0, Number(f.lap) + wrap(angle - f.bearing));
  f.bearing = angle;
  if (Number(f.lap) >= TAU) {
    f.raced = true;
    delete f.bearing;
    delete f.lap;
    events.push(log(T.lap));
  }
}
function raid(g: Game, events: GameEvent[], lostCargo: SeaTools["lostCargo"]) {
  const hold = g.ship.hold;
  const goods = GOOD_IDS.filter((k) => hold[k] > (k === "provisions" ? 1 : 0));
  if (!goods.length) return;
  const good = pick(g.rng, goods);
  hold[good]--;
  lostCargo(g, good, 1);
  events.push(log(T.raid(GOODS[good].name)));
}
export function passTena(g: Game, { crossingAt, atCoast, lostCargo }: SeaTools): GameEvent[] {
  const events: GameEvent[] = [];
  const { ship, tick } = g,
    m = g.seas[TENA],
    f = m?.facts;
  if (
    g.world.regions[g.region]?.name === TENA &&
    tick > 0 &&
    tick % ticksIn(T.raidDays) === 0 &&
    !g.battle
  ) {
    if (!ship.anchored && m?.settled == null) raid(g, events, lostCargo);
    if (ship.anchored && g.world.islands.some((i) => i.name === "Ordan" && atCoast(i, ship)))
      events.push(log(T.falls));
  }
  if (!f) return events;
  if (f.evening && isNight(g)) {
    delete f.evening;
    events.push(log(words.crew));
  }
  if (typeof f.sulk === "number" && tick >= f.sulk) {
    delete f.sulk;
    events.push(log(T.leave));
  }
  if (
    typeof f.nextVisit === "number" &&
    tick >= f.nextVisit &&
    !ship.anchored &&
    !g.battle &&
    !g.meeting
  ) {
    delete f.nextVisit;
    f.alongside = true;
    events.push(log(T.alongside));
  }
  if (f.ending === "mandate") {
    const last = Math.max(Number(f.lastClaim), ...g.holdings.map((h) => h.since));
    if (tick - last >= ticksIn(T.quietDays)) {
      f.lastClaim = tick;
      events.push(log(T.grumble));
    }
  }
  if (g.claims.things.includes(T.monster)) {
    if (crossingAt(g.world, ship)) {
      if (f.awake === undefined) {
        ship.hold.provisions = Math.max(0, ship.hold.provisions - T.chewed);
        events.push(log(T.chew));
      }
      f.awake = tick + ticksIn(T.settleDays);
    } else if (typeof f.awake === "number" && tick >= f.awake) {
      delete f.awake;
      events.push(log(T.asleep));
    }
  }
  for (const p of g.claims.problems) {
    if (p.claimed || p.step !== 1) continue;
    const i = islandById(g.world, p.island);
    if (i.name === "Dzuun") lap(g, i.id, events);
    if (
      i.name === "Uulen" &&
      !sonsGone(g) &&
      !ship.anchored &&
      !f.sailed &&
      dist(ship, i) > i.reach + T.outing
    ) {
      f.sailed = true;
      events.push(log(T.returned));
    }
    if (i.name === "Suun" && tick - p.since >= T.cupSeconds * TICKS_PER_SECOND) p.step = 0;
  }
  return events;
}
export function validTena(g: Game) {
  const m = g.seas[TENA];
  if (!m) return true;
  const f = m.facts;
  if (f.ending !== (resultOf(g) ?? undefined) || ((m.pressed || f.ending) && !f.victory))
    return false;
  const visiting = f.alongside === true || f.nextVisit !== undefined;
  if (visiting !== m.pressed && !(m.pressed && sonsGone(g))) return false;
  if (f.singing && f.lesson !== undefined) return false;
  return Object.entries(f).every(([key, value]) => {
    switch (key) {
      case "ending":
        return value === "conquered" || value === "mandate";
      case "sarnai":
        return (
          typeof value === "number" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value < g.nextCaptain &&
          g.captains.every((c) => c.id !== value || c.name === T.captain)
        );
      case "lesson":
        return (
          typeof value === "number" && Number.isInteger(value) && value > 0 && value < lesson.length
        );
      case "lap":
        return typeof value === "number" && value >= 0 && value < TAU;
      case "bearing":
        return typeof value === "number" && Math.abs(value) <= Math.PI;
      case "awake":
      case "sulk":
      case "nextVisit":
      case "lastClaim":
        return typeof value === "number" && Number.isInteger(value) && value >= 0;
      case "sailed":
      case "raced":
      case "victory":
      case "singing":
      case "evening":
      case "alongside":
        return value === true;
      default:
        return false;
    }
  });
}
