import { ARCADIA, CLARA } from "../../content/arcadia";
import type {
  Answer,
  BattleOutcome,
  Conflict,
  SeaClaims,
  Step,
  TalkKind,
} from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { OPPOSITE as SEA } from "../../content/names";
import { MARKET } from "../../content/seas/bleeding-edge";
import { breathesOut, labels as l, rules as r } from "../../content/seas/breathes-out";
import {
  approach,
  asks,
  ghosts,
  locals,
  outcomes,
  words as w,
} from "../../content/seas/breathes-out-words";
import { SEA as forest } from "../../content/seas/greenwood";
import { TOWN } from "../../content/seas/mai-tai-words";
import { SEA as DINNER } from "../../content/seas/over-my-dead-body-words";
import { EDEN } from "../../content/seas/reasonable";
import { links } from "../../content/seas/sea-links";
import { TICKS_PER_SECOND as hz } from "../../content/tuning";
import { dist } from "../geometry";
import type { SeaMemory } from "../sea-memory";
import type { SeaTools } from "../sea-tools";
import type { ClaimResponse, Game, GameEvent } from "../state";
import type { raiseRock } from "../story";
import type { World } from "../world";
import { returned } from "./afterglow";
import { gasp, mouth, passWater } from "./breathes-out-water";
import { invitedHost } from "./invitation";
import { warlordWariness } from "./warlords";

const [agnes, light, moll, , house, hob, ines, wren, jory] = locals;
const find = (g: Game, name: string) => g.world.islands.find((i) => i.name === name);
function local(g: Game, id: number) {
  const name = g.world.islands.find((i) => i.id === id)?.name;
  return locals.find((c) => c.island === name);
}
const log = (text: string): GameEvent => ({ type: "claim-log", text });
function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error("missing sea");
  return m;
}
export function chart(world: World, add: typeof raiseRock) {
  const sea = world.regions.find((s) => s.name === SEA);
  if (!sea) throw Error(SEA);
  const islands = world.islands.filter((i) => i.region === sea.id).sort((a, b) => a.id - b.id);
  if (islands.length !== locals.length - 1) throw Error("unexpected island count");
  for (const [n, i] of islands.entries()) {
    const c = locals[n + 1];
    if (!c) throw Error("missing contact");
    i.name = c.island;
  }
  Object.assign(add(world, { x: sea.x + r.seat.x, y: sea.y + r.seat.y }, r.seat.id), {
    name: agnes.island,
    nick: l.nick,
  });
}
export function first(g: Game) {
  return { speaker: l.crew, lines: approach.slice(Number(g.seas[SEA]?.facts.approach ?? 0)) };
}
export function submerged(g: Game, speaker: string) {
  return speaker === light.name && g.seas[SEA]?.facts.end === "cork" ? light.submerged : undefined;
}
export function welcome(g: Game, c: Contact, perks: readonly string[], id: number) {
  const person = local(g, id);
  if (!person) return {};
  const m = g.seas[SEA],
    f = m?.facts;
  const end = f?.end;
  const scene =
    person === light && end === "cork"
      ? l.bare
      : person === agnes && end === "word"
        ? l.carpet
        : person.scene;
  let line: string = person === ines && m?.answers[id] !== undefined ? w.ines : person.greeting;
  if (end === "word" || end === "cork") line = person[end];
  else if (m?.pressed) line = person.boo;
  const visit = Number(f?.house ?? 0);
  const change = person === house && visit > 1 ? (visit - 2) % l.house.length : undefined;
  return {
    ...submerged(g, person.name),
    ...(change !== undefined && house.visits[change]),
    scene,
    line,
    opening: [
      c.opening,
      person === light && m?.bought.includes(id) && l.paid,
      person === light && g.claims.forced.includes(id) && l.bruised,
      person === moll && f?.hat && l.hat,
      scene,
      end === "cork" && l.ceiling,
      end !== "word" && person !== agnes && person !== ines && person !== house && l.hush,
      change !== undefined && l.house[change],
      person === house && g.claims.forced.includes(id) && l.boarded,
      person === light && perks.includes("Skeptic") && l.coat,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

const causes = ["edge", "cannon", "rock", "drink", "bed", "checked"] as const;
export function onLoss(_g: Game, cause: string, remember: () => SeaMemory) {
  const key =
    cause === "battle"
      ? "cannon"
      : cause === "lost-over-rim"
        ? "edge"
        : cause === TOWN
          ? "drink"
          : cause === forest
            ? "bed"
            : cause === DINNER
              ? "checked"
              : "rock";
  const f = remember().facts;
  f[key] = Number(f[key] ?? 0) + 1;
  if (f.tow) {
    delete f.tow;
    delete f.deal;
  }
  delete f.horn;
  delete f.shove;
}
function roll(g: Game) {
  const f = g.seas[SEA]?.facts;
  const titles: string[] = [],
    lines: string[] = [];
  for (const cause of causes) {
    const n = Number(f?.[cause] ?? 0);
    for (let i = 0; i < n; i++) {
      const title = l.titles[cause];
      titles.push(
        titles.length < r.dozen ? l.rule(title, titles.length + 1) : l.more(n - i, title),
      );
      if (titles.length <= r.dozen)
        lines.push(cause === "edge" && i === 1 ? ghosts.again : ghosts[cause]);
      else {
        lines.push(l.more(n - i, title));
        break;
      }
    }
  }
  if (!titles.length) {
    titles.push(l.titles.early);
    lines.push(ghosts.early);
  } else {
    if (f?.early) lines.unshift(l.told);
    if (g.seas[MARKET]?.facts.freed === false) {
      titles.push(l.titles.noodles);
      lines.push(ghosts.noodles);
    }
  }
  const hand = g.ship.logbook?.crew.find((h) => returned(g, h.name));
  if (hand) lines.push(l.nod(hand.name));
  return { titles, lines };
}
export function ghostAsk(g: Game, _id: number, t: SeaTools) {
  if (t.perksOf(g).some((p) => p.name === "Skeptic"))
    return {
      scene: l.coat,
      text: asks.ghosts,
      choices: [{ says: l.roll, next: 1, morning: true }],
    } satisfies Step;
}
export function ruling(g: Game): Step {
  const { titles, lines } = roll(g);
  const alone = titles[0] === l.titles.early;
  const choice = (says: string): Answer => ({
    says,
    remember: 0,
    after: alone ? w.alone : w.winner,
  });
  return {
    text: lines[0] ?? ghosts.early,
    turns: [...lines, ...(titles.length > 1 ? [w.midnight] : [])],
    choices: [choice(titles[0] ?? l.titles.early), ...titles.slice(1).map(choice)],
  };
}
function counter(g: Game) {
  const plan = g.seas[SEA]?.facts.plan;
  if (plan === "netting" || plan === "strakes" || plan === "copper") return plan;
  return g.ship.gear.includes("muskets") || g.ship.gear.includes("grapnels")
    ? "netting"
    : g.ship.gear.includes("guns")
      ? "strakes"
      : "copper";
}
function file(g: Game, perks: readonly string[]) {
  const other = g.holdings
    .map((h) => g.world.islands.find((i) => i.id === h.island))
    .find((i) => i && g.world.regions[i.region]?.name !== SEA);
  return [
    l.counter[counter(g)],
    ...(warlordWariness(g, perks) ? [l.hard] : []),
    ...(other ? [l.note(other.name)] : []),
    ...(perks.includes("Iconoclast") ? [l.matches] : []),
    ...(perks.includes("Common Enemy") ? [l.respect] : []),
    ...(perks.includes("Edge Rider") ? [l.hm] : []),
  ];
}
export function visit(g: Game, id: number, { perksOf }: SeaTools) {
  const person = local(g, id);
  const f = g.seas[SEA]?.facts;
  if (
    person === moll &&
    !g.claims.things.includes(links.note) &&
    !g.seas["Finders Keepers"]?.facts.note
  )
    return {
      kind: "inspect" as const,
      label: links.take,
      speaker: moll.name,
      lines: [links.age, links.note],
    };
  if (person === agnes && !f?.end && !f?.beaten)
    return {
      kind: "inspect" as const,
      label: l.file,
      speaker: agnes.name,
      lines: file(
        g,
        perksOf(g).map((p) => p.name),
      ),
    };
  if (person === light)
    return {
      kind: "inspect" as const,
      label: f?.end === "cork" ? l.lean : l.roll,
      speaker: light.name,
      lines: [...roll(g).lines, ...(typeof f?.winner === "string" ? [l.smug(f.winner)] : [])],
    };
}
export function onTalk(g: Game, kind: TalkKind, id: number | undefined): undefined {
  const f = memory(g).facts;
  if (kind === "inspect" && id !== undefined) {
    if (local(g, id) === moll) g.claims.things.push(links.note);
    if (local(g, id) === agnes) f.plan = counter(g);
    if (local(g, id) === light && !causes.some((k) => f[k])) f.early = true;
  }
  if (kind === "visit") f.clara = true;
}
export function aboard(g: Game, { atCoast }: SeaTools) {
  const f = g.seas[SEA]?.facts;
  if (
    f?.end === "word" &&
    !f.clara &&
    g.ship.anchored &&
    g.world.islands.some((i) => i.name === ARCADIA && atCoast(i, g.ship))
  )
    return { speaker: CLARA.name, lines: [w.clara] };
}
export function onAnchor(g: Game, id: number): undefined {
  const c = local(g, id);
  if (!c) return;
  const f = memory(g).facts;
  if (c === agnes) f.plan = counter(g);
  if (c === house) f.house = Number(f.house ?? 0) + 1;
}
export function canOffer(g: Game, id: number, step: number) {
  return local(g, id) !== moll || step !== 1 || !g.ship.anchored;
}
function necklace(g: Game) {
  const lisa = find(g, "Widow's Kettle");
  return (
    lisa &&
    g.claims.problems.some((p) => p.island === lisa.id && p.step === null) &&
    !g.claims.things.includes(EDEN.necklace) &&
    !g.seas[SEA]?.facts.necklace
  );
}
export function business(g: Game, island: string, card?: Step): Step | undefined {
  if (island === moll.island && necklace(g)) {
    const choice: Answer = {
      says: l.take,
      after: w.necklace,
      act(game) {
        memory(game).facts.necklace = true;
        game.claims.things.push(EDEN.necklace);
        return [log(w.necklace)];
      },
    };
    return card
      ? { ...card, turns: [card.text, w.necklace], choices: [...card.choices, choice] }
      : { text: w.necklace, choices: [choice] };
  }
  if (!card) return;
  if (island === jory.island && card.text === asks.jory && g.ship.hold.bitumen > 0)
    return {
      ...card,
      choices: [
        ...card.choices,
        { says: l.seal, after: w.seal, log: l.sealed, next: 2, costs: { goods: { bitumen: 1 } } },
      ],
    };
  if (island === ines.island && card.text !== asks.ines) return { ...card, scene: l.breath };
}
export function activities(g: Game): ReturnType<NonNullable<SeaClaims["activities"]>> {
  const f = g.seas[SEA]?.facts;
  const cards: ReturnType<NonNullable<SeaClaims["activities"]>> = [];
  if (!f && !g.ship.gear.includes("foghorn")) return cards;
  if (!g.ship.anchored && g.ship.gear.includes("foghorn") && Number(f?.horn ?? 0) <= g.tick)
    cards.push({
      island: hob.island,
      card: {
        where: "anywhere",
        text: l.horn,
        choices: [
          {
            says: l.horn,
            after: l.blast,
            act(game) {
              memory(game).facts.horn = game.tick + r.horn * hz;
              return [log(l.blast)];
            },
          },
        ],
      },
    });
  if (f?.end === "word" && f.used !== g.region)
    cards.push({
      island: jory.island,
      card: {
        where: "anywhere",
        text: l.push,
        choices: [
          {
            says: l.push,
            after: w.shove,
            act(game) {
              const f = memory(game).facts;
              f.used = game.region;
              f.shove = game.tick + r.shove * hz;
              return [log(w.shove)];
            },
          },
        ],
      },
    });
  return cards;
}
export function onClaim(g: Game, id: number) {
  if (local(g, id) === moll) memory(g).facts.hat = true;
}
export function onAnswer(g: Game, { island, step, choice }: ClaimResponse): GameEvent[] {
  const m = memory(g),
    f = m.facts;
  if (step === "conflict") {
    if (m.settled !== null) {
      const result = g.claims.conflicts.find((c) => c.island === island)?.result;
      if (result !== "word" && result !== "cork") throw Error("missing decision");
      f.end = result;
      f.blessing = true;
      delete f.tow;
      delete f.deal;
      return [];
    }
    f.boo = g.tick;
    gasp(g);
    return [];
  }
  const person = local(g, island);
  if (person === light && step === 0 && !causes.some((k) => f[k])) f.early = true;
  if (!person || !("clue" in person) || m.answers[island] === undefined) return [];
  if (person === light) {
    const title = roll(g).titles[choice];
    if (!title) throw Error("missing ghost");
    f.winner = title;
  }
  if (person === wren) f.goose = true;
  const events = [log(person.clue)];
  if (person === moll) events.push(log(l.hat));
  if (Object.keys(m.answers).length === r.clueCount) events.push(log(l.log));
  return events;
}

function fight(g: Game, _id: number, t: SeaTools) {
  const f = memory(g).facts;
  const hard = warlordWariness(
    g,
    t.perksOf(g).map((p) => p.name),
  );
  const battle = t.challenge(
    g,
    l.foe,
    "frigate",
    ["muskets", "guns", "guns", "chaser", counter(g)],
    r.range,
    {
      escort: hard
        ? { name: l.escort, kind: "brig", gear: ["guns", "guns", "muskets"] }
        : undefined,
    },
  );
  f.foe = battle.id;
  if (battle.guard !== undefined) f.guard = battle.guard;
  delete f.deal;
  delete f.tow;
  delete f.x;
  delete f.y;
  delete f.long;
  return [...battle.events, log(w.fight)];
}
function takeLine(g: Game) {
  const f = memory(g).facts;
  f.tow = true;
  f.check = g.tick + r.partAfter * hz;
  delete f.x;
  delete f.y;
  return [];
}
const refusal = (): Answer => ({
  says: l.fight,
  after: w.refuse,
  picture: outcomes.fight,
  act: fight,
});
export function prepare(
  g: Game,
  c: Conflict,
  perks: readonly string[],
  shore: string | undefined,
): Step | undefined {
  const m = memory(g),
    f = m.facts;
  const wind = perks.includes("Skeptic") ? l.wind : l.breath;
  const [drop, hello, answer] = c.choices;
  if (!hello || !answer) throw Error("missing answers");
  if (f.beaten)
    return {
      text: w.beaten,
      hideButton: true,
      scene: wind,
      turns: f.wait ? [w.wait] : [w.beaten, w.breath, m.pressed ? l.hicHello : l.hello, w.hello],
      choices: [
        hello,
        answer,
        {
          says: l.silence,
          act(game) {
            memory(game).facts.wait = true;
            return [];
          },
        },
      ],
    };
  if (g.world.regions[g.region]?.name !== SEA) return;

  const refuse = refusal();
  if (f.tow && dist(g.ship, mouth(g)) <= r.mouth)
    return { text: l.warning, hideButton: true, choices: [drop, refuse] };
  if (f.deal && shore !== agnes.island) {
    if (
      !f.tow &&
      typeof f.x === "number" &&
      typeof f.y === "number" &&
      dist(g.ship, { x: f.x, y: f.y }) <= r.line
    )
      return { text: l.parted, hideButton: true, choices: [{ says: l.pick, act: takeLine }] };
    if (!f.tow && shore === light.island)
      return {
        text: l.rope,
        speaker: light,
        turns: [w.tow],
        hideButton: true,
        choices: [{ says: l.rope, act: takeLine }, refuse],
      };
    if (f.tow) return { text: l.outside, hideButton: true, choices: [refuse] };
    return;
  }
  if (shore !== agnes.island || !invitedHost(g, c.island)) return;
  return agnesOffer(g, perks);
}
export function agnesOffer(g: Game, perks: readonly string[]): Step {
  const f = memory(g).facts;
  return {
    text: w.eight,
    scene: perks.includes("Skeptic") ? l.wind : l.breath,
    turns: [...(f.loss ? [w.lost] : []), w.eight, ...file(g, perks), w.plan, w.offer, l.warning],
    choices: [
      {
        says: l.offer,
        after: l.towFrom,
        act(game) {
          const facts = memory(game).facts;
          facts.deal = true;
          facts.long = warlordWariness(game, perks) > 0;
          return [log(l.towFrom)];
        },
      },
      refusal(),
      { says: l.suggest, after: w.long, act: () => [] },
    ],
  };
}
export function onBattle(g: Game, how: BattleOutcome): GameEvent[] {
  const f = memory(g).facts;
  if (how === "round") return f.end === "word" && g.battle?.round === 2 ? [log(w.battle)] : [];
  if (f.foe === undefined) return [];
  if (!f.watch && how !== "spoils") {
    if (how === "won" || how === "they-sank") f.beaten = true;
    else f.loss = true;
  }
  if (!g.battle) {
    g.boats = g.boats.filter(
      (b) => b.captain !== undefined || (b.id !== f.foe && b.id !== f.guard),
    );
    delete f.foe;
    delete f.watch;
    delete f.guard;
  }
  return [];
}
export { onSail } from "./breathes-out-water";
export function onTick(g: Game, t: SeaTools) {
  const here = g.world.regions[g.region]?.name === SEA;
  if (!g.seas[SEA] && (!here || !find(g, agnes.island))) return [];
  const m = t.remember(g, breathesOut),
    f = m.facts;
  const events: GameEvent[] = [];
  if (here && !m.arrived) {
    const n = Number(f.approach ?? 0);
    f.start ??= g.tick;
    if (n < 3 && g.tick >= Number(f.start) + n * r.approach * hz) {
      events.push(log(approach[n] as string));
      f.approach = n + 1;
    }
  }
  return [...events, ...passWater(g, m, here, t)];
}
export function valid(g: Game) {
  const m = memory(g),
    f = m.facts;
  const host = find(g, agnes.island);
  const end = g.claims.conflicts.find((c) => c.island === host?.id)?.result ?? undefined;
  if (end !== f.end || !!f.blessing !== !!end || m.pressed !== (f.boo !== undefined)) return false;
  if ((f.tow && (!f.deal || end)) || (f.beaten && end === "cork") || (f.wait && !f.beaten))
    return false;
  if ((f.beaten && f.deal) || (end === "word" && !f.beaten) || (f.clara && end !== "word"))
    return false;
  if ((f.x === undefined) !== (f.y === undefined) || (f.x !== undefined && (!f.deal || f.tow)))
    return false;
  if (
    (f.foe !== undefined &&
      (!g.battle ||
        (g.battle.stage === "fight" && !g.battle.fighters.some((b) => b.boat === f.foe)))) ||
    ((f.guard !== undefined || f.watch) && f.foe === undefined)
  )
    return false;
  if (Number(f.approach) > 3 || Number(f.boo) > g.tick || Number(f.start) > g.tick) return false;
  if (f.goose && m.answers[find(g, wren.island)?.id ?? -1] === undefined) return false;
  for (const [key, value] of Object.entries(f)) {
    if (
      key === "end" ||
      (key === "winner" && typeof value === "string") ||
      (key === "plan" && typeof value === "string" && Object.hasOwn(l.counter, value))
    )
      continue;
    if (["x", "y"].includes(key) && typeof value === "number") continue;
    if (
      [
        "deal",
        "watch",
        "tow",
        "long",
        "blessing",
        "loss",
        "beaten",
        "wait",
        "early",
        "necklace",
        "hat",
        "goose",
        "clara",
      ].includes(key) &&
      typeof value === "boolean"
    )
      continue;
    if (
      [
        ...causes,
        "approach",
        "house",
        "horn",
        "shove",
        "used",
        "start",
        "check",
        "boo",
        "foe",
        "guard",
        "clear",
        "patrol",
        "loud",
        "speak",
      ].includes(key) &&
      typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
    )
      continue;
    return false;
  }
  return true;
}
