import type { BattleOutcome, Step } from "../../content/claiming";
import { NEON } from "../../content/neon";
import { bleedingEdge, clues, EDGE, MARKET } from "../../content/seas/bleeding-edge";
import { HULL, RIG } from "../../content/tuning";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { raiseRock } from "../story";
import type { World } from "../world";
import { warlordWariness } from "./warlords";

function landOf(g: Game, id: number) {
  const land = g.world.islands.find((i) => i.id === id);
  if (!land) throw Error("missing island");
  return land;
}
function memory(g: Game) {
  const m = g.seas[MARKET];
  if (!m) throw Error(MARKET);
  return m;
}

export function chart(world: World, add: typeof raiseRock) {
  const centre = world.regions.find((r) => r.name === MARKET);
  const contacts = bleedingEdge.contacts;
  if (!centre || !contacts) throw Error(MARKET);
  for (const place of [...world.regions, ...world.islands])
    if (place.nick === "Hush") place.nick = EDGE.oldNick;
  const locals = world.islands.filter((i) => i.region === centre.id);
  if (locals.length + 1 !== contacts.length) throw Error(`Unexpected island count in ${MARKET}`);
  for (const [i, land] of locals.entries()) {
    const person = contacts[i + 1];
    if (!person) throw Error(MARKET);
    land.name = person.island;
  }
  const seat = add(
    world,
    { x: centre.x + EDGE.palace.x, y: centre.y + EDGE.palace.y },
    EDGE.palace.id,
  );
  seat.name = "Slurp";
  seat.nick = EDGE.nick;
}

export function foundClue(g: Game, id: number): GameEvent[] {
  const name = landOf(g, id).name;
  const clue = clues[name];
  if (!clue) return [];
  const m = memory(g);
  if (m.facts[name]) return [];
  m.facts[name] = true;
  return [{ type: "claim-log", text: clue }];
}

export function offer(g: Game, id: number, step: number) {
  if (landOf(g, id).name !== "Odds") return true;
  const facts = g.seas[MARKET]?.facts;
  return (
    !facts?.dinner && (!step || Object.keys(clues).filter((k) => facts?.[k]).length >= EDGE.clues)
  );
}

export function greeting(g: Game, id: number) {
  const name = landOf(g, id).name;
  const m = g.seas[MARKET],
    f = m?.facts;
  const person = bleedingEdge.contacts?.find((c) => c.island === name);
  const open = [person?.scene, clues[name]];
  if (name === "Flicker") open.push(NEON.sign, EDGE.graffiti);
  if (name === "Last Look" && f?.won) open.push(f.won === "ride" ? EDGE.later : EDGE.brushes);
  if (name === "Slurp" && f?.rail) open.push(EDGE.wrongSide);
  if (name === "Slurp" && typeof f?.fightAt === "number" && g.tick >= f.fightAt + ticksIn(1))
    open.push(EDGE.batch);
  let line: string | undefined;
  if (name === "Eh?") {
    if (m?.answers[id] === undefined) {
      line = g.claims.problems.some((p) => p.island === id && p.step === 1)
        ? EDGE.note
        : person?.greeting;
    } else if (m.settled === null) line = EDGE.wick;
  }
  return { opening: open.filter(Boolean).join("\n"), ...(line && { line }) };
}

function nerve(g: Game, actions: SeaTools) {
  const perks = actions.perksOf(g).map((p) => p.name);
  const extra = warlordWariness(g, perks) - Number(perks.includes("Iconoclast"));
  return Math.min(EDGE.limit, EDGE.hold + extra * EDGE.favour);
}
const used = (n: number) => (n * (n + 1)) / 2;
function water(g: Game, n: number) {
  return EDGE.room + (g.ship.gear.includes("keel") ? EDGE.keel : 0) - used(n);
}
export function dinner(g: Game, here: boolean, actions: SeaTools): Step | null {
  const m = g.seas[MARKET],
    f = m?.facts;
  const end = bleedingEdge.conflict;
  if (!f || !end || g.battle) return null;
  if (f.won)
    return {
      ...end,
      turns:
        f.won === "ride"
          ? [EDGE.lost, EDGE.tally(EDGE.pays), EDGE.gift(EDGE.fortune), EDGE.blessing]
          : [EDGE.beaten, EDGE.blessing],
    };
  if (!here) return null;
  if (typeof f.run === "number") {
    const n = f.run,
      ahead = n >= nerve(g, actions),
      over = water(g, n + 1) <= 0;
    const text = [
      !n && EDGE.lean,
      !n && f.freed && EDGE.cheer,
      ahead && EDGE.ahead,
      EDGE.margin(n + 1, water(g, n)),
    ]
      .filter(Boolean)
      .join("\n");
    return {
      text,
      hideButton: true,
      choices: [
        { says: EDGE.holdOn, defer: true, ...(over && { after: EDGE.over }) },
        { says: EDGE.turn, defer: true, ...(!ahead && { after: EDGE.early }) },
      ],
    };
  }
  return { text: EDGE.dare, choices: [{ says: EDGE.another, defer: true }] };
}

export function afterAnswer(
  g: Game,
  { island, step, choice }: ClaimResponse,
  actions: SeaTools,
): GameEvent[] {
  const f = memory(g).facts;
  const name = landOf(g, island).name;
  if (step !== "conflict") {
    if (name === "Hush" && step === 0) f.oddUntil = g.tick + ticksIn(1);
    if (name === "Flicker" && step === 1) f.moreSigns = true;
    if (name === "Holdfast") f.kind = choice === 0;
    if (name === "Brake") {
      f.freed = choice === 0;
      if (!f.freed) f.ashamedUntil = g.tick + ticksIn(1);
    }
    return [];
  }
  f.dinner = true;
  if (f.won) {
    f.blessing = true;
    f.rail = choice === 0;
    return [];
  }
  if (typeof f.run === "number") {
    const n = f.run;
    if (choice === 1) {
      delete f.run;
      if (n >= nerve(g, actions)) f.won = "ride";
    } else if (water(g, n + 1) <= 0) {
      delete f.run;
      actions.loseShip(g, "lost-over-rim");
      return [{ type: "lost-over-rim" }];
    } else f.run = n + 1;
    return [];
  }
  if (choice === 0) {
    f.run = 0;
    return [];
  }
  f.foe = g.nextBoat;
  const events = actions.fight(g, island, EDGE.boat, {
    kind: "brig",
    gear: ["guns", "guns", "chaser", "strakes"],
    hands: EDGE.hands,
    hull: HULL.max,
    rig: EDGE.rig,
  });
  // Frunkle can wreck the attacker before there is a battle to report its end.
  if (g.wrecks.some((w) => w.id === f.foe) && !events.some((e) => e.type === "battle-over"))
    events.push(...afterDuel(g, "they-sank"));
  return events;
}
export function validMarket(g: Game) {
  const m = g.seas[MARKET];
  if (!m) return true;
  const f = m.facts;
  const answer = (name: string) => {
    const land = g.world.islands.find((i) => i.name === name);
    return land && m.answers[land.id];
  };
  const end = g.claims.conflicts.find((c) => landOf(g, c.island).name === "Slurp");
  const settled = m.settled !== null;
  for (const name of [
    ...Object.keys(clues),
    "near",
    "caught",
    "hit",
    "joy",
    "silence",
    "dinner",
    "moreSigns",
    "blessing",
    "rail",
    "freed",
    "kind",
  ])
    if (f[name] !== undefined && typeof f[name] !== "boolean") return false;
  for (const name of ["cut", "cross", "fightAt", "oddUntil", "ashamedUntil"])
    if (f[name] !== undefined && (!Number.isSafeInteger(f[name]) || Number(f[name]) < 0))
      return false;
  return (
    (f.cross === undefined ||
      ([f.x, f.y, f.heading].every(Number.isFinite) &&
        typeof f.joy === "boolean" &&
        typeof f.hit === "boolean")) &&
    (f.foe === undefined || (m.pressed && !!g.battle?.fighters.some((p) => p.boat === f.foe))) &&
    (f.moreSigns === true) === (answer("Flicker") !== undefined) &&
    f.kind === (answer("Holdfast") === undefined ? undefined : answer("Holdfast") === 0) &&
    f.freed === (answer("Brake") === undefined ? undefined : answer("Brake") === 0) &&
    (!f.dinner || !!end) &&
    (!f.won || (f.dinner === true && f.run === undefined)) &&
    (f.won === "fight"
      ? m.pressed && typeof f.fightAt === "number" && f.fightAt <= g.tick
      : f.fightAt === undefined) &&
    (f.won === undefined || f.won === "ride" || f.won === "fight") &&
    (settled ? !!f.won && f.rail === (end?.result === "rail") : f.rail === undefined) &&
    (f.run === undefined ||
      (f.dinner === true &&
        f.foe === undefined &&
        typeof f.run === "number" &&
        Number.isInteger(f.run) &&
        f.run >= 0 &&
        // A deferred Ride can be saved after changing ships.
        used(f.run) < EDGE.room + EDGE.keel)) &&
    settled === (f.blessing === true)
  );
}

export function luckyShot(g: Game, at: number, events: GameEvent[]) {
  const id = g.seas[MARKET]?.facts.foe;
  if (typeof id !== "number" || g.battle?.fighters[at]?.boat !== id) return;
  const boat = g.boats.find((b) => b.id === id);
  if (boat && boat.ship.rig < RIG.max) {
    boat.ship.rig = Math.min(RIG.max, boat.ship.rig + EDGE.mends);
    events.push({ type: "claim-log", text: EDGE.gunLuck });
  }
}

export function afterDuel(g: Game, how: BattleOutcome): GameEvent[] {
  const f = g.seas[MARKET]?.facts;
  if (how === "round" || typeof f?.foe !== "number") return [];
  if (how === "won" || how === "they-sank") {
    f.won = "fight";
    f.fightAt = g.tick;
  }
  if (!g.battle) {
    g.boats = g.boats.filter((b) => b.id !== f.foe);
    delete f.foe;
  }
  return [];
}
