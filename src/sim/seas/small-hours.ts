import type { Answer, SeaClaims, Speech, Step } from "../../content/claiming";
import { GOOD_IDS } from "../../content/goods";
import { HULLS } from "../../content/hulls";
import { MARKET } from "../../content/seas/bleeding-edge";
import { SEA as KOPEKIYA } from "../../content/seas/kopekiya";
import { TOWN } from "../../content/seas/mai-tai-words";
import * as W from "../../content/seas/small-hours-words";
import { HULL, RIG } from "../../content/tuning";
import { UR_GAMESH } from "../../content/ur-gamesh";
import { dist, TAU } from "../geometry";
import { int, next, seedRng } from "../rng";
import {
  type ClaimResponse,
  type Game,
  type GameEvent,
  isHeld,
  isNight,
  longNight,
  ticksIn,
} from "../state";
import type { Island } from "../world";
import { outcome as greenwoodOutcome } from "./greenwood";
import { warlordWariness } from "./warlords";

function ending(g: Game) {
  const result = g.claims.conflicts.find(
    (c) =>
      g.world.regions[g.world.islands.find((i) => i.id === c.island)?.region ?? -1]?.name ===
      UR_GAMESH,
  )?.result;
  return result === "burned" || result === "kept" ? result : null;
}

function memoryOf(g: Game) {
  const m = g.seas[W.sea];
  if (!m) throw Error("missing sea record");
  return m;
}
const facts = (g: Game) => memoryOf(g).facts;
const log = (text: string): GameEvent => ({ type: "claim-log", text });
const voice = (name: string) => ({ name, portrait: "", description: name });
const say = ([person, text]: readonly [string, string]) => `${person} · ${text}`;
function crimes(g: Game) {
  type Crime = keyof typeof W.confessions;
  const list: Crime[] = [];
  const temples = ending(g);
  if (temples) list.push(temples);
  if (g.seas[KOPEKIYA]?.facts.forged) list.push("forged");
  if (g.seas[TOWN]?.facts.ending === "poured") list.push("poured");
  const survivor = greenwoodOutcome(g);
  if (survivor === "mulch" || survivor === "skelly") list.push("bed");
  const edge = g.seas[MARKET]?.facts;
  if (edge?.freed === false) list.push("noodles");
  if (edge?.kind === false) list.push("kelp");
  const [first = "biscuit", ...rest] = list;
  return [first, ...rest] as const;
}
export function first(g: Game): Speech {
  const lines = W.quay.map(say);
  lines.splice(2, 0, say([W.labels.switch, W.confessions[crimes(g)[0]]]));
  return { speaker: W.labels.quay, scene: W.festival, lines };
}
export function confess(g: Game): Step {
  const [first, ...rest] = crimes(g);
  const choice = (key: keyof typeof W.confessions) => ({
    says: W.labels[key],
    after: W.confessions[key],
  });
  return {
    text: W.asks["Mr. Switch"],
    choices: [choice(first), ...rest.map(choice)],
  };
}
export function letOff(g: Game) {
  const f = g.seas[W.sea]?.facts;
  const key = `letOff:${g.region}`;
  if (f?.ending !== "forgiven" || f[key]) return false;
  f[key] = true;
  return true;
}
export function contest(g: Game): Step {
  const L = W.labels;
  const son = int(seedRng(g.seed), 1, L.sons);
  const habits = [L.soup, L.galley, L.licks];
  const complaints = W.complaints;
  const answer = son === L.sons ? 2 : son % 2;
  const choice = (says: string, i: number): Answer =>
    i === answer
      ? { says, after: W.son, who: voice(L.son), remember: 0 }
      : { says, after: L.wrong, who: voice(L.crew), next: 1 };
  const list = Array.from(
    { length: L.sons },
    (_, i) => `${i + 1} · ${habits[i === L.sons - 1 ? 2 : (i + 1) % 2]}`,
  );
  return {
    text: L.sonList,
    scene: L.sonList,
    turns: [
      list.slice(0, 6).join(" · "),
      list.slice(6).join(" · "),
      `${String(son)} · ${habits[answer]}`,
    ],
    choices: [choice(complaints[0], 0), choice(complaints[1], 1), choice(L.windows, 2)],
  };
}
function present(g: Game) {
  facts(g).gift = g.tick;
  delete facts(g).returned;
  g.coin += W.rules.present;
  return [log(W.labels.gift(W.rules.present))];
}
export function answer(g: Game, { island, step }: ClaimResponse): GameEvent[] {
  const f = facts(g);
  if (step === "conflict") {
    const result = g.claims.conflicts.find((c) => c.island === island)?.result;
    f.blessing = true;
    f.ending = String(result);
    f.scene = String(result);
    delete f.line;
  }
  if (g.world.islands.find((i) => i.id === island)?.name === "Log") {
    if (step === 1) {
      f.berries = W.rules.berries;
      f.breakfast = true;
    }
    if (step === 2) f.berries = Number(f.berries) - W.rules.handful;
    if (step === 3) return present(g);
  }
  return [];
}
export function anchor(g: Game, id: number): GameEvent[] {
  const land = g.world.islands.find((i) => i.id === id);
  if (!land || g.world.regions[land.region]?.name !== W.sea) return [];
  const f = facts(g);
  f[`door${id}`] = true;
  if (land.name === "Log" && f.gift !== undefined) f.returned = true;
  if (f.ending === "goat" && land.name === "Tinder") f.bigger = true;
  return [];
}
export function canOffer(g: Game, id: number, step: number) {
  return (
    g.world.islands.find((i) => i.id === id)?.name !== "Log" ||
    step !== 2 ||
    Number(g.seas[W.sea]?.facts.berries) >= W.rules.handful
  );
}
export function extra(g: Game, here: Island | undefined) {
  const m = g.seas[W.sea];
  const f = m?.facts;
  const cards: { island: number; card: Step }[] = [];
  const L = W.labels;

  const home = g.seas["The Reasonable Sea"];
  if (
    here?.name === "Lignite Mountain" &&
    home?.answers[here.id] !== undefined &&
    home.facts.spare === undefined
  ) {
    cards.push({
      island: here.id,
      card: {
        deferAfterClaim: true,
        text: W.spare,
        choices: [
          {
            says: L.signed,
            act: () => {
              home.facts.spare = true;
              return [];
            },
          },
        ],
      },
    });
  }
  if (here && home?.facts.spare === true && g.claims.forced.includes(here.id)) {
    const sea = g.world.regions[here.region]?.name;
    const memory = sea === UR_GAMESH ? g.memory : sea && g.seas[sea];
    if (memory && !memory.won.includes(here.id))
      cards.push({
        island: here.id,
        card: {
          deferAfterClaim: true,
          text: L.use,
          choices: [
            {
              says: L.use,
              after: W.apology,
              act: () => {
                if (!memory.heard.includes(here.id)) memory.heard.push(here.id);
                memory.won.push(here.id);
                home.facts.apology = here.id;
                home.facts.spare = false;
                return [log(L.used)];
              },
            },
          ],
        },
      });
  }
  if (!f || f.berries === undefined) return cards;
  const island = g.world.islands.find((i) => i.name === "Log")?.id;
  if (island === undefined) return cards;
  const count = Number(f.berries);
  const choices: Answer[] = [];
  if (
    here?.id === island &&
    f.returned &&
    typeof f.gift === "number" &&
    g.tick - f.gift >= ticksIn(W.rules.days)
  )
    choices.push({ says: L.give, after: L.stick, act: present });
  if (here?.name === "Lintel" && count < W.rules.handful)
    choices.push({
      says: L.pick,
      after: W.field,
      unseen: true,
      act: () => {
        f.berries = W.rules.berries;
        return [];
      },
    });
  if (count > 0) {
    const i = Number(f.memory ?? 0);
    const memory = W.memories[i];
    if (!memory) throw Error("missing memory");
    choices.push({
      says: L.eat,
      after: memory,
      unseen: true,
      act: () => {
        f.berries = count - 1;
        f.memory = (i + 1) % W.memories.length;
        return [];
      },
    });
  }
  const [one, ...others] = choices;
  if (one)
    cards.push({
      island,
      card: { deferAfterClaim: true, text: L.kiss, where: "anywhere", choices: [one, ...others] },
    });
  return cards;
}
export function startPoem(g: Game) {
  facts(g).line = 0;
  return [];
}
export function poem(g: Game, perks: readonly string[]): Step | undefined {
  const f = g.seas[W.sea]?.facts;
  if (typeof f?.line !== "number") return;
  const index = f.line;
  const fourth = !perks.includes("Iconoclast") && warlordWariness(g, perks) > 0;
  const last = fourth ? W.poem.length : W.poem.length - 1;
  const [text, pretty, lie, honest] = W.poem[index] ?? [
    W.labels.soot,
    W.poem[2][1],
    W.poem[2][2],
    W.fourth,
  ];
  const who = voice(W.labels.peg);
  const advance = () => {
    f.line = index + 1;
    return [];
  };
  const again = () => [];
  const choices: Step["choices"] = [
    { says: pretty, who, after: W.polished, act: again },
    { says: lie, who, after: W.lie, act: again },
    {
      says: honest,
      who,
      after: W.honest,
      ...(index >= last ? { as: "forgiven" } : { act: advance }),
    },
    { says: W.labels.hand, who: voice(W.labels.grug), after: W.bag, act: handOver },
  ];
  const home = g.seas["The Reasonable Sea"];
  if (index === 0 && home?.facts.spare === true)
    return {
      text,
      speaker: voice(W.labels.grug),
      choices: [
        ...choices,
        {
          says: W.labels.use,
          after: W.good,
          act: () => {
            home.facts.spare = false;
            advance();
            return [log(W.labels.used)];
          },
        },
      ],
    };
  return { text, speaker: voice(W.labels.grug), choices };
}
export function handOver(
  g: Game,
  _island: number,
  { fitOut, startBattle }: Parameters<NonNullable<Answer["act"]>>[2],
) {
  const f = facts(g);
  delete f.line;
  const foe = fitOut(
    g,
    g.rng,
    "pirate",
    "hard",
    {
      kind: "frigate",
      hands: HULLS.frigate.maxHands,
      gear: [...W.rules.arms],
      hull: HULL.max,
      rig: RIG.max,
    },
    { x: g.ship.x + W.rules.foeDistance, y: g.ship.y },
  );
  foe.name = W.labels.grug;
  f.fighting = foe.id;
  g.boats.push(foe);
  return [log(W.labels.sack), log(W.steer), ...startBattle(g, foe.id, "you")];
}
export const afterBattle: NonNullable<SeaClaims["onBattle"]> = (g, how, { takeIsland }) => {
  if (how === "round") return [];
  const f = facts(g);
  if (f.fighting !== undefined) {
    const id = f.fighting;
    delete f.fighting;
    if (how !== "won") g.boats = g.boats.filter((b) => b.id !== id);
    if (how !== "won" && how !== "they-sank") return [];
    const conflict = g.claims.conflicts.find(
      (c) => g.world.islands.find((i) => i.id === c.island)?.name === "Flue",
    );
    if (!conflict) throw Error("missing conflict");
    conflict.result = "handed";
    memoryOf(g).settled = g.tick;
    Object.assign(f, { blessing: true, ending: "handed", scene: "handed" });
    return [...takeIsland(g, conflict.island, "agreement"), log(W.beaten), log(W.labels.reward)];
  }
  if (how === "won" && f.ending === "forgiven" && g.battle) {
    for (const fighter of g.battle.fighters) {
      if (fighter.side !== "them" || fighter.out !== "struck") continue;
      const boat = g.boats.find((b) => b.id === fighter.boat);
      if (boat)
        for (const good of GOOD_IDS)
          boat.ship.hold[good] -= Math.ceil(boat.ship.hold[good] * W.rules.cargo);
    }
    return [log(W.labels.lost)];
  }
  return [];
};
export function aboard(g: Game): Speech | undefined {
  const f = g.seas[W.sea]?.facts;
  if (!f) return;
  const L = W.labels;
  if (f.breakfast) return { speaker: L.inn, scene: L.breakfast, lines: W.breakfast.map(say) };
  if (f.scene === "goat")
    return { speaker: L.quay, lines: [say([L.switch, W.wicked]), say([L.grug, W.free])] };
  if (f.scene === "forgiven")
    return {
      speaker: L.sunrise,
      lines: [say([L.switch, W.soot]), say([L.grug, W.forgiven]), W.sun],
    };
  if (f.scene === "handed") return { speaker: L.sunrise, lines: [say([L.grug, W.beaten]), W.sun] };
  if (f.monster)
    return {
      speaker: L.monster,
      lines: [W.found],
      answers: L.visit.map((label) => ({ label, reply: [] })),
    };
}
export const onTalk: NonNullable<SeaClaims["onTalk"]> = (g, kind, id, choice, { passQueues }) => {
  if (kind === "first" && id !== undefined) anchor(g, id);
  if (kind !== "visit") return;
  const f = facts(g);
  if (f.breakfast) delete f.breakfast;
  else if (f.scene) delete f.scene;
  else if (f.monster) {
    delete f.monster;
    if (choice === 2) {
      const good = GOOD_IDS.find((good) => g.ship.hold[good] > 0);
      if (good) g.ship.hold[good]--;
      const until = g.tick + ticksIn(W.rules.delay);
      while (g.tick < until) {
        g.tick++;
        passQueues(g);
      }
    }
  }
};
export function dark(g: Game) {
  return longNight(g, W.sea);
}
export function sight(g: Game, normal: number) {
  const lamp = g.ship.gear.includes("bigLamp");
  if (g.world.regions[g.region]?.name === W.sea && dark(g))
    return Math.min(normal, lamp ? W.chart.lamp : W.chart.light);
  return lamp && isNight(g) ? (normal * W.chart.lamp) / W.chart.light : normal;
}
export function rocks(g: Game, still = false) {
  if (!dark(g)) return [];
  const a = (g.tick / ticksIn(1)) * TAU;
  return g.world.islands
    .filter((i) => g.world.regions[i.region]?.name === W.sea)
    .map((i) => {
      const offset = i.reach + W.chart.offset;
      return {
        x: i.x + Math.cos(i.id) * offset + (still ? 0 : W.chart.swing * Math.sin(a + i.id)),
        y: i.y + Math.sin(i.id) * offset,
      };
    });
}
export function pass(g: Game): GameEvent[] {
  const f = facts(g);
  if (g.world.regions[g.region]?.name === W.sea) {
    if (
      !g.ship.anchored &&
      dark(g) &&
      g.tick >= Number(f.clearUntil ?? 0) &&
      rocks(g).some((p) => dist(p, g.ship) < W.chart.radius + HULLS[g.ship.kind].radius)
    ) {
      f.clearUntil = g.tick + ticksIn(W.rules.delay);
      g.ship.hull = Math.max(Math.min(1, g.ship.hull), g.ship.hull - W.chart.damage);
      return [log(W.labels.rock)];
    }
    return [];
  }
  if (
    !f.ending ||
    f.ending === "forgiven" ||
    f.monster ||
    f.scene ||
    g.ship.anchored ||
    isHeld(g) ||
    g.tick % ticksIn(1) !== 0 ||
    next(g.rng) >= W.rules.chance
  )
    return [];
  if (f.ending === "goat") {
    f.monster = true;
    return [];
  }
  const foe = g.boats.find((b) => b.mood === "chasing" && b.captain === undefined);
  if (foe && next(g.rng) < W.rules.enemyChance) {
    f.enemy = foe.id;
    f.weakerUntil = g.tick + ticksIn(1);
    return [log(W.labels.weaker)];
  }
  f.soreUntil = g.tick + ticksIn(1);
  return [log(W.labels.sore)];
}
export function valid(g: Game) {
  const m = g.seas[W.sea];
  if (!m) return true;
  const f = m.facts;
  const conflict = g.claims.conflicts.find(
    (c) => g.world.islands.find((i) => i.id === c.island)?.name === "Flue",
  );
  const result = conflict?.result;
  const count = (v: unknown, max: number) =>
    v === undefined || (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max);
  return (
    f.ending === (result ?? undefined) &&
    Object.keys(f).every(
      (key) =>
        !key.startsWith("letOff:") ||
        (result === "forgiven" &&
          f[key] === true &&
          g.world.regions.some((r) => key === `letOff:${r.id}`)),
    ) &&
    f.blessing === (result ? true : undefined) &&
    m.pressed === (result === "goat") &&
    count(f.berries, W.rules.berries) &&
    count(f.memory, W.memories.length - 1) &&
    count(f.gift, g.tick) &&
    (f.returned === undefined || (f.returned === true && f.gift !== undefined)) &&
    count(f.clearUntil, g.tick + ticksIn(W.rules.delay)) &&
    count(f.soreUntil, g.tick + ticksIn(1)) &&
    count(f.weakerUntil, g.tick + ticksIn(1)) &&
    (f.enemy === undefined || (result === "handed" && count(f.enemy, g.nextBoat - 1))) &&
    (f.monster === undefined || (result === "goat" && f.monster === true)) &&
    (f.bigger === undefined || (result === "goat" && f.bigger === true)) &&
    (f.scene === undefined || result === f.scene) &&
    (f.breakfast === undefined || (f.breakfast === true && f.berries !== undefined)) &&
    (f.fighting === undefined ||
      (result === null &&
        g.battle?.stage === "fight" &&
        g.battle.fighters.some((b) => b.side === "them" && b.boat === f.fighting))) &&
    (f.line === undefined || (result === null && count(f.line, W.poem.length)))
  );
}
