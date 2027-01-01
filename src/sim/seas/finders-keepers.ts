import type { Answer, Conflict, SeaClaims, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { spoken } from "../../content/dialogue";
import {
  BACK,
  BLINK,
  lines as L,
  outcomes,
  PAD,
  PORT,
  people,
  portraits,
  SALE,
  SEA,
  shores,
  swaps,
  terms as T,
  W,
} from "../../content/seas/finders-words";
import { links } from "../../content/seas/sea-links";
import { dist, polar, TAU } from "../geometry";
import { int, seedRng } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, ticksIn } from "../state";
import type { raiseRock } from "../story";
import type { World } from "../world";
import { island, local, lost, memory, sellBack } from "./finders-ledger";
import { escort, hasGyro, restore } from "./finders-water";

export function chart(world: World, add: typeof raiseRock, holdings?: Game["holdings"]) {
  let heldSeat = false;
  const sea = world.regions.find((r) => r.name === SEA);
  if (!sea) throw Error(SEA);
  for (const [name, former] of shores) {
    if (!former) continue;
    const i = world.islands.find((i) => i.name === former && i.region === sea.id);
    if (!i) throw Error(former);
    if (name === PORT && holdings?.some((h) => h.island === i.id)) {
      heldSeat = true;
      i.name = BACK;
    } else i.name = name;
  }
  // Use the first clear berth on a circle inside the shelf, also on old charts.
  for (let angle = 0; angle < TAU; angle += TAU / T.bearings) {
    const d = polar(angle, T.berth),
      p = { x: sea.x + d.x, y: sea.y + d.y };
    if (world.islands.some((i) => dist(i, p) < i.reach + T.clear)) continue;
    const quay = add(world, p, T.quayId);
    quay.name = heldSeat ? PORT : BACK;
    quay.nick = heldSeat ? W.engines : W.nick;
    return;
  }
  throw Error(BACK);
}
export function anchor(g: Game, id: number) {
  if (g.world.regions[local(g, id).region]?.name === SEA) memory(g).facts[`visited:${id}`] = true;
  return [];
}
function speech(g: Game, id: number, key: "swap" | "found" | "keep") {
  const i = local(g, id);
  const name = shores.find(([place]) => place === i.name)?.[2];
  if (!name) return [];
  const first = people[name][key];
  const answered = memory(g).answers[id] !== undefined;
  if (!answered) {
    if (key === "keep" && name === "Bartle") return [W.bartleShort];
    if (key === "keep" && name === "Maud") return [W.maudShort];
    if (key === "keep" && name === "Hester") return [];
    if (key === "swap" && name === "Roz") return [W.rozShort];
    if (key === "found" && name === "Mr. Bidwell") return [W.bidwellShort];
  }
  return i.name === BLINK ? [first, people["The other one"][key]] : [first];
}
export function landing(g: Game, id: number) {
  const m = g.seas[SEA];
  if (m?.pressed && !m.facts[`robbed:${id}`]) return { lines: speech(g, id, "swap") };
  if (m?.facts.mitten && local(g, id).name === BACK)
    return { lines: [m.facts.mitten === "force" ? W.throw : W.included, L.knit, L.tie] };
}
export function welcome(g: Game, contact: Contact, perks: readonly string[], id: number) {
  const f = g.seas[SEA]?.facts;
  const { island: name } = contact;
  const held = g.holdings.some((h) => h.island === id);
  const known = name === BLINK && (f?.known || perks.includes("Skeptic"));
  const end = f?.end;
  const words = end === "found" || end === "keep" ? speech(g, id, end) : [];
  const greeting =
    words.join(" ") ||
    (known
      ? [
          spoken(W.frank, people.Frank.greeting),
          spoken(W.liar, people["The other one"].greeting),
        ].join("\n")
      : contact.greeting);
  const opening = [
    contact.opening,
    g.seas[SEA]?.pressed ? shores.find(([place]) => place === name)?.[4] : contact.scene,
    name === SALE && held && g.seas[SEA]?.answers[id] === undefined && !end && W.point,
    name === SALE && W.frunkle,
    name === PAD && (held ? W.moored : W.basket),
    name === PAD && f?.auction && L.lost,
    known && W.known(layout(g).frank),
  ]
    .filter(Boolean)
    .join(" ");
  let face = g.seas[SEA]?.pressed ? swaps[name] : undefined;
  if (name === BLINK && !held) {
    if (known) face = portraits.audit;
    else if (f?.guard) face = f.guard === W.left ? portraits.left : portraits.right;
  }
  return { ...face, opening, greeting, line: greeting, ...(known ? { name: W.frank } : {}) };
}
export function talk(g: Game, kind: TalkKind, id: number | undefined) {
  if (kind === "first") return sellBack(g);
  if (kind !== "landing" || id === undefined) return;
  const m = memory(g);
  if (m.pressed && !m.facts[`robbed:${id}`]) m.facts[`robbed:${id}`] = true;
  else delete m.facts.mitten;
}
export function claim(g: Game, id: number) {
  const m = memory(g);
  if (local(g, id).name === BACK && !g.claims.things.includes(W.mitten)) {
    g.claims.things.push(W.mitten);
    if (m.answers[id] === undefined)
      m.facts.mitten = g.claims.forced.includes(id) ? "force" : "bought";
  }
}
export function offer(g: Game, id: number, step: number) {
  const name = local(g, id).name;
  if (step === 1 && name === PAD) return !g.ship.anchored && g.ship.speed > 0;
  if (step === 1 && name === "Dry") return g.holdings.some((h) => h.island === island(g, SALE).id);
  return true;
}
export function deliverNote(g: Game): GameEvent[] {
  memory(g).facts.note = true;
  g.claims.things = g.claims.things.filter((item) => item !== links.note);
  return [];
}
export function answer(g: Game, a: ClaimResponse, tools: SeaTools) {
  const f = memory(g).facts;
  const events: GameEvent[] = [];
  if (a.step === "conflict") {
    f.end = g.claims.conflicts.find((c) => c.island === a.island)?.result as string;
    if (f.end === "found") {
      if (a.choice === 2) deliverNote(g);
      events.push(...restore(g));
    }
    return events;
  }
  const name = local(g, a.island).name;
  if ((name === "Hold This" && a.step === 1 && a.choice === 1) || name === "Ow") {
    const until = g.tick + ticksIn(T.afternoon);
    while (g.tick < until) {
      g.tick++;
      events.push(...tools.passQueues(g));
    }
    if (name === "Ow") f.slow = g.tick - (g.tick % ticksIn(1)) + ticksIn(1);
  }
  return events;
}

// Separate draws keep the truth independent of which door is which and of the order of visits.
export function layout(g: Game) {
  const rng = seedRng(`Blink:${g.seed}`);
  return { frank: !!int(rng, 0, 1), treasure: !!int(rng, 0, 1) };
}
export function blink(g: Game, _id: number, tools: SeaTools, sea: SeaClaims): Step {
  const f = g.seas[SEA]?.facts;
  const { frank, treasure } = layout(g);
  const act =
    (set: Record<string, boolean | string>): NonNullable<Answer["act"]> =>
    (game, _i, t) => {
      const facts = t.remember(game, sea).facts;
      delete facts.guard;
      Object.assign(facts, set);
      return [];
    };
  const doors: [Answer, Answer] = [
    { says: W.lookLeft, after: treasure ? L.treasure : L.death, act: act({ looked: true }) },
    { says: W.lookRight, after: treasure ? L.death : L.treasure, act: act({ looked: true }) },
  ];
  if (f?.known || tools.perksOf(g).some((p) => p.name === "Skeptic")) {
    const text = W.known(frank);
    return {
      text,
      turns: [text, L.frank, L.liar, L.audit, L.worried, L.nett],
      choices: [
        {
          says: W.signFrank,
          after: `${L.honest} ${W.fee}`,
          costs: { coin: T.fee },
          act: act({ known: true }),
        },
        {
          says: W.signOther,
          remember: 0,
          after: [L.falsehood, spoken(W.liar, L.afterLiar), spoken(W.frank, L.afterFrank)].join(
            "\n",
          ),
        },
        ...doors,
      ],
    };
  }
  if (f?.guard) {
    const left = f.guard === W.left,
      truth = left === frank;
    return {
      text: left ? L.left : L.right,
      choices: [
        {
          says: W.clever,
          after: [L.points, W.points(!treasure), L.treasure].join(" "),
          act: act({ looked: true }),
        },
        {
          says: W.rain,
          after: truth === (f.end === "found") ? L.wet : L.dry,
          act: act({ known: true }),
        },
        ...(f.looked
          ? [{ says: W.anything, after: truth ? W.no : W.yes, act: act({ known: true }) }]
          : []),
      ],
    };
  }
  return {
    text: W.sign,
    turns: [W.sign, L.notice, L.left, L.right],
    choices: [
      { says: W.askLeft, act: act({ guard: W.left }) },
      { says: W.askRight, act: act({ guard: W.right }) },
      ...doors,
    ],
  };
}

// Older saves could defer the choice before the port and mitten changed hands.
export function claimPrize(g: Game, tools: SeaTools) {
  const f = g.seas[SEA]?.facts;
  if (f?.phase !== "label") return [];
  if (!g.claims.things.includes(W.mitten)) g.claims.things.push(W.mitten);
  const id = island(g, PORT).id;
  if (f.end || g.claimedSkiffs?.includes(id) || g.holdings.some((h) => h.island === id)) return [];
  return tools.takeIsland(g, id, "agreement");
}

export function chase(
  g: Game,
  c: Conflict,
  _perks: readonly string[],
  _shore: string | undefined,
  tools: SeaTools,
): Step | undefined {
  const f = memory(g).facts;
  if (g.world.regions[g.region]?.name !== SEA || f.airX !== undefined || f.raid) return;
  const stage = (says: string, next: string, after?: string): Answer => ({
    says,
    ...(after ? { after } : {}),
    act(game) {
      memory(game).facts.phase = next;
      return [];
    },
  });
  const hideButton = true;
  switch (f.phase) {
    case "escort":
      return escort(g, tools) ?? { text: L.empty, hideButton, choices: [stage(W.along, "ram")] };
    case "along":
      return { text: L.budget, hideButton, choices: [stage(W.along, "ram")] };
    case "ram": {
      const ram: Answer = {
        says: W.ram,
        after: L.ram,
        act(game) {
          const cost = game.ship.kind === "leviathan" ? T.ram : T.frigate;
          if (game.ship.hull <= cost) return lost(game);
          game.ship.hull -= cost;
          memory(game).facts.phase = "stopped";
          return [];
        },
      };
      const fly = stage(W.fly, "stopped", L.jam);
      const large = g.ship.kind === "leviathan" || g.ship.kind === "frigate";
      const choices: [Answer, ...Answer[]] = [stage(W.later, "ready", L.wait)];
      if (large) choices.unshift(ram);
      if (hasGyro(g)) choices.unshift(fly);
      return {
        text: large || hasGyro(g) ? W.stop : W.suit,
        hideButton,
        choices,
      };
    }
    case "stopped":
      return {
        text: L.stopped,
        turns: [L.stopped, L.string, L.rule],
        hideButton,
        choices: [
          {
            says: W.label,
            picture: outcomes.label,
            act(game, _i, t) {
              memory(game).facts.phase = "label";
              return [...t.defeat(game, "salvage"), ...claimPrize(game, t)];
            },
          },
        ],
      };
    case "label": {
      const tell = { ...c.choices[0], after: [L.read, L.baby, L.years, L.queue, L.bun].join("\n") };
      return {
        text: L.lot,
        // Unattended goes straight to the mitten, with no separate reply.
        speaker: W.labelled,
        turns: [L.lot, L.number],
        hideButton,
        choices: [
          tell,
          { ...c.choices[1], says: W.silent, after: [L.silent, W.books(g.gender)].join("\n") },
          ...(g.claims.things.includes(links.note) ? [{ ...tell, says: links.hand }] : []),
        ],
      };
    }
    default:
      return {
        text: g.world.islands.every(
          (i) =>
            i.region !== g.region || i.name === PORT || g.holdings.some((h) => h.island === i.id),
        )
          ? c.text
          : L.abandoned,
        choices: [
          stage(W.run, "escort", `${L.horizon} ${L.together}`),
          stage(W.later, "ready", L.wait),
        ],
      };
  }
}
