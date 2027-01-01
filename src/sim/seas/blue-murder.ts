import type { Answer, OutcomePicture, SeaClaims, Speech, Step } from "../../content/claiming";
import { spoken } from "../../content/dialogue";
import type { perks } from "../../content/seas/blue-murder";
import {
  asks,
  diaryLines,
  ebba,
  explain,
  labels as l,
  letters,
  locals,
  passage,
  pictures,
  rules as r,
  SEA,
  words as w,
} from "../../content/seas/blue-murder-words";
import { TOWN } from "../../content/seas/mai-tai-words";
import { abroad, battleWhy, doorsWhy, HILT } from "../../content/seas/up-to-the-hilt-words";
import { RIG } from "../../content/tuning";
import { dist, polar, TAU, type Vec } from "../geometry";
import { int, seedRng } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type Game, type GameEvent, ticksIn } from "../state";
import type { Region, World } from "../world";
import { closed, dayOff, rested } from "./blue-effects";
import { invitedHost } from "./invitation";
import { warlordWariness } from "./warlords";

const note = (text: string): GameEvent => ({ type: "claim-log", text });
const land = (g: Game, id: number) => g.world.islands.find((i) => i.id === id);
const place = (g: Game, name: string) => g.world.islands.find((i) => i.name === name);
const facts = (g: Game) => g.seas[SEA]?.facts;
function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error("missing sea");
  return m;
}
const earned = (g: Game, name: string) => {
  const i = place(g, name);
  return !!i && g.seas[SEA]?.answers[i.id] !== undefined;
};
export function chart(world: World) {
  const sea = world.regions.filter((s) => s.ring === "rim").at(-r.distance);
  if (!sea) throw Error("missing rim");
  sea.name = SEA;
  const islands = world.islands.filter((i) => i.region === sea.id).sort((a, b) => a.id - b.id);
  // Keep the three closest shores together for the low-water paths.
  const centre = islands.slice().sort((a, b) => dist(a, sea) - dist(b, sea))[0];
  if (!centre) throw Error("missing fort");
  islands.sort((a, b) => dist(a, centre) - dist(b, centre));
  for (const [index, i] of islands.entries()) {
    const c = locals[index];
    if (!c) throw Error("missing contact");
    i.name = c.island;
  }
}

export function diaries(seed: string) {
  const rng = seedRng(SEA + seed);
  const free = int(rng, 0, l.days.length - 1);
  const conflicts = l.days.filter((_, i) => i !== free);
  return [0, 1, 2].map((i) => l.days.filter((d) => d !== conflicts[i])) as [
    string[],
    string[],
    string[],
  ];
}
export function compare(g: Game): Step {
  const free = diaries(g.seed);
  const turns = [
    asks.Thrice,
    ...diaryLines.map((line, i) => [line, [l.free, free[i]?.join(", ")].join(" · ")].join("\n")),
  ];
  const choices: Answer[] = l.days.map((says) =>
    free.every((row) => row.includes(says))
      ? { says, remember: 0, after: w.evening }
      : { says, next: 0, after: l.busy },
  );
  return { text: asks.Thrice, turns, choices: choices as [Answer, ...Answer[]] };
}
const sarnai = (g: Game) => g.captains.some((c) => c.id === g.seas.Tena?.facts.sarnai);
export function lesson(g: Game): Step | undefined {
  const text = asks.Refrain;
  if (!g.seas.Tena?.facts.singing)
    return { text, choices: [{ says: l.ask, after: w.hint, log: w.hint, next: 0 }] };
  const hum = g.ship.logbook?.crew.some(
    (h) => g.world.regions[land(g, h.origin)?.region ?? -1]?.name === "Tena",
  );
  return {
    text,
    choices: [
      {
        says: l.teach,
        after: [w.kettle, w.duet, w.saga].join("\n"),
        log: [hum && l.hum, sarnai(g) && l.captain].filter(Boolean).join(" "),
      },
    ],
  };
}
const town = (g: Game) => g.seas[TOWN]?.facts;
function ownsTown(g: Game) {
  const hotel = place(g, l.town);
  return (
    !!hotel &&
    !!town(g)?.ending &&
    g.world.islands.every(
      (i) => i.region !== hotel.region || g.holdings.some((h) => h.island === i.id),
    )
  );
}
function away(g: Game) {
  const m = g.seas[SEA];
  if (!m) return false;
  const f = m.facts;
  if (f.guest !== undefined) return f.guest === g.losses;
  if (f.boat !== undefined) return true;
  if (m.settled === null) return false;
  const age = g.tick - m.settled;
  return f.end === "holiday"
    ? town(g)?.ending === "poured" || age % ticksIn(r.year) < ticksIn(r.stay)
    : age < ticksIn(r.sleep);
}
export const contact: NonNullable<SeaClaims["contact"]> = (g, c) =>
  c.island === ebba.island && away(g) ? ebba : c;
export const welcome: NonNullable<SeaClaims["welcome"]> = (g, c, p) => {
  const who = c.name === ebba.name ? ebba : locals.find((i) => i.name === c.name);
  if (!who) return {};
  const end = facts(g)?.end;
  const description = p.includes("Skeptic")
    ? c.island === "Soak"
      ? l.likely
      : c.island === "Thrice"
        ? l.three
        : c.description
    : c.description;
  const opening = [
    c.opening,
    description !== c.description ? description : !end && c.scene,
    c.island === "Upstanding" && l.signOnHill,
    c.island === "Wicker" && p.includes("Firebrand") && l.smoke,
    !end && c.island === ebba.island && l.beach,
    c.island === ebba.island && p.includes("Common Enemy") && l.towels,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    description,
    opening,
    ...(end === "holiday" || end === "beaten"
      ? { line: who[end] }
      : who === ebba
        ? { line: who.greeting }
        : {}),
  };
};
function visit(g: Game, id: number) {
  const m = memory(g),
    f = m.facts;
  const c = locals.find((i) => i.island === land(g, id)?.name);
  if (!c) return;
  const who = c.island === ebba.island && away(g) ? ebba : c;
  if (m.pressed && !f[who.name]) return { key: who.name, speaker: who.name, lines: [who.crabs] };
  if (c.island === ebba.island && who !== ebba && f.end === "holiday" && !f.home)
    return { key: "home", speaker: c.name, lines: [l.tan, c.holiday, w.mornings] };
  const hilt = g.seas[HILT];
  if (c.island === ebba.island && hilt) {
    if (who !== ebba && hilt.facts.swords && !f.inspected)
      return { key: "inspected", speaker: who.name, lines: [abroad.sword] };
    if (who === ebba && !f.quoted && hilt.reason !== null) {
      const why = hilt.facts.end === "doors" ? doorsWhy : battleWhy;
      const quote = why.answers[hilt.reason]?.label;
      if (quote)
        return { key: "quoted", speaker: who.name, scene: abroad.umbrellas, lines: [quote] };
    }
  }
  const trimmed = g.claims.problems.find((p) => p.island === id && p.step === null);
  if (c.island === "Upstanding" && trimmed && g.tick >= trimmed.since + ticksIn(r.week) && !f.sheep)
    return { key: "sheep", speaker: c.name, lines: [w.sheep] };
}
export const landing: NonNullable<SeaClaims["landing"]> = (g, id) => g.seas[SEA] && visit(g, id);
export const onTalk: NonNullable<SeaClaims["onTalk"]> = (g, kind, id) => {
  if (kind === "first") return [note(l.tonight)];
  if (kind === "landing" && id !== undefined) {
    const v = visit(g, id);
    if (v) memory(g).facts[v.key] = true;
  }
};

const wary = (g: Game, p: readonly string[]) =>
  !p.includes("Iconoclast") && warlordWariness(g, p) > 0;
export const explainHoliday: NonNullable<Answer["act"]> = (g) => {
  delete memory(g).facts.guest;
  memory(g).facts.explaining = true;
  return [];
};
const back: Answer = {
  says: l.again,
  act(g) {
    delete memory(g).facts.explaining;
    return [];
  },
};
export const prepare: NonNullable<NonNullable<SeaClaims["conflict"]>["prepare"]> = (
  g,
  conflict,
  p,
  shore,
) => {
  const f = facts(g);
  if (shore !== conflict.island || !f || f.boat !== undefined) return;
  if (f.guest === g.losses)
    return {
      text: w.packed,
      hideButton: true,
      choices: [
        {
          says: l.back,
          act(g) {
            delete memory(g).facts.guest;
            return [];
          },
        },
      ],
    };
  const fort = invitedHost(g, conflict.island);
  if (!fort) return;
  const offer = ownsTown(g);
  if (!offer || !f.explaining)
    return {
      ...conflict,
      turns: [w.seven, w.curse, w.postcard, ...(offer ? [] : [w.noTown])],
      choices: offer ? conflict.choices : [conflict.choices[0]],
    };
  const turns = explain.flatMap((lines, i) => {
    const piece = locals[i - 1];
    if (i >= 2 && (!piece || !earned(g, piece.island))) return [];
    return [lines.map((line, n) => spoken(n % 2 ? l.queen : l.you, line)).join("\n")];
  });
  if (town(g)?.ending === "poured") turns.push(w.trap);
  turns.push(w.mark);
  const proof = wary(g, p) && !f.led;
  if (proof) turns.push(w.proof);
  return {
    text: w.mark,
    turns: f.led ? [w.mark] : turns,
    hideButton: true,
    choices: proof
      ? [
          {
            says: l.charge,
            after: w.lead,
            act(g) {
              memory(g).facts.led = true;
              return [];
            },
          },
          back,
        ]
      : [
          {
            says: l.aboard,
            after: [w.packed, sarnai(g) && l.agreement].filter(Boolean).join("\n"),
            picture: pictures.packed,
            act(g) {
              const f = memory(g).facts;
              delete f.explaining;
              f.guest = g.losses;
              return [];
            },
          },
          {
            says: l.boat,
            act(g) {
              const f = memory(g).facts;
              const ferry = g.holdings.find((h) => land(g, h.island)?.region === fort.region);
              if (!ferry) throw Error("missing boat");
              f.ferry = ferry.island;
              delete f.explaining;
              f.boat = g.tick + ticksIn(r.voyage);
              return [];
            },
          },
          back,
        ],
  };
};

function settle(g: Game, end: keyof typeof perks, { takeIsland, written }: SeaTools) {
  const m = memory(g),
    f = m.facts;
  const host = place(g, ebba.island);
  const open = g.claims.conflicts.find((c) => c.island === host?.id && c.result === null);
  if (!open) throw Error("missing conflict");
  const perk = host && written(g.world, host.region)?.perks?.[end];
  if (!perk) throw Error("missing sea perk");
  open.result = end;
  m.settled = g.tick;
  f.blessing = true;
  f.end = end;
  return [...takeIsland(g, open.island, "agreement"), note(`${perk.name}. ${perk.does}`)];
}
export const onAnchor: NonNullable<SeaClaims["onAnchor"]> = (g, id, tools) => {
  const f = memory(g).facts;
  const i = land(g, id);
  if (!i) return;
  if (i.name === "Upstanding" && earned(g, i.name))
    f.visits = Math.min(r.visits, Number(f.visits ?? 0) + 1);
  if (f.guest === g.losses && g.world.regions[i.region]?.name === TOWN) {
    delete f.guest;
    f.landed = true;
    return settle(g, "holiday", tools);
  }
  if (closed(g, id)) return [note(l.closed)];
};
export const onTick: NonNullable<SeaClaims["onTick"]> = (g, tools) => {
  const f = memory(g).facts;
  if (f.guest !== undefined && f.guest !== g.losses) {
    delete f.guest;
    return [note(l.splash)];
  }
  if (typeof f.boat === "number" && g.tick >= f.boat) {
    delete f.boat;
    delete f.ferry;
    f.post = true;
    return settle(g, "holiday", tools);
  }
  if (dayOff(g) && g.tick % ticksIn(1) === 0) return [note(l.closed)];
  return [];
};

// The battle and ferry resolve in messages, which carry their illustration as a face.
function messageFace({ path, description }: OutcomePicture) {
  return { portrait: path, description };
}

function notice(g: Game): (Speech & { key: string }) | undefined {
  const m = g.seas[SEA],
    f = m?.facts;
  if (!m || !f) return;
  const speaker = l.queen;
  if (g.battle) return f.shout ? { key: "shout", speaker, lines: [w.shout] } : undefined;
  if (f.loss) return { key: "loss", speaker, lines: [w.loss] };
  if (f.victory)
    return {
      key: "victory",
      speaker,
      face: messageFace(pictures.asleep),
      lines: [w.beaten, spoken(l.watch, w.crew), l.after, w.victory],
    };
  if (f.landed)
    return {
      key: "landed",
      speaker,
      lines: [
        w.ashore,
        spoken(l.lenny, w.lenny),
        spoken(l.pell, w.pell),
        spoken(l.chair, w.chair),
        w.blessing,
        ...(!earned(g, "Froth") ? [l.nap] : []),
        ...(!earned(g, "Wicker") ? [l.picnic] : []),
        town(g)?.ending === "served" ? l.quiet : l.party,
      ],
    };
  if (f.post)
    return {
      key: "post",
      speaker,
      face: messageFace(pictures.packed),
      lines: [l.post, w.blessing],
    };
  const here = g.world.regions[g.region]?.name;
  if (f.guest === g.losses && here && passage[here] && !f[here])
    return { key: here, speaker, lines: [passage[here]] };
  if (f.end === "holiday" && m.settled !== null) {
    const n = Number(f.letters ?? 0),
      letter = letters[n];
    if (letter && g.tick >= m.settled + ticksIn((n + 1) * r.letterDays))
      return { key: "letters", speaker: l.army, scene: l.letter, lines: [letter] };
  }
}
export const message: NonNullable<SeaClaims["message"]> = notice;
export const replyToMessage: NonNullable<SeaClaims["replyToMessage"]> = (g) => {
  const n = notice(g);
  if (!n) throw Error("missing message");
  const f = memory(g).facts;
  if (n.key === "letters") f.letters = Number(f.letters ?? 0) + 1;
  else if (passage[n.key]) f[n.key] = true;
  else delete f[n.key];
  return [];
};

/** Low water at twelve, high water at six. Battle rounds take time on Skathe's clock. */
export function tide(g: Game) {
  const period = ticksIn(r.tide);
  const phase = g.tick % period;
  const since = phase - period / 2;
  return {
    low: Math.min(phase, period - phase) < ticksIn(r.low),
    charge: since >= 0 && since < ticksIn(r.charge),
    slow: since >= 0 && since < ticksIn(r.slow),
    toTurn: period / 2 - (phase % (period / 2)),
    progress: since / ticksIn(r.charge),
  };
}
export const rocks = (sea: Vec) => r.rocks.map(([x, y]) => ({ x: sea.x + x, y: sea.y + y }));
export function coracles(g: Game, sea: Region, still = false) {
  const t = tide(g);
  if (!t.charge || away(g) || sea.name !== SEA || g.region !== sea.id) return [];
  if (facts(g)?.end === "holiday" && g.tick % ticksIn(1) >= ticksIn(r.tide)) return [];
  const fort = place(g, ebba.island);
  if (!fort) return [];
  return Array.from({ length: r.coracles }, (_, n) => {
    const off = polar(
      (n * TAU) / r.coracles,
      fort.reach + r.reach + (still ? 0.5 : t.progress) * r.range,
    );
    return { x: fort.x + off.x, y: fort.y + off.y };
  });
}
export const onSail: NonNullable<SeaClaims["onSail"]> = (g) => {
  const sea = g.world.regions[g.region],
    f = memory(g).facts;
  if (!sea || g.ship.anchored || g.tick < Number(f.clear ?? 0)) return [];
  const hit = tide(g).low && rocks(sea).some((at) => dist(at, g.ship) < r.rockRadius);
  if (!hit && !coracles(g, sea).some((at) => dist(at, g.ship) < r.reach)) return [];
  g.ship.hull = Math.max(
    hit ? 0 : Math.min(r.afloat, g.ship.hull),
    g.ship.hull - (hit ? r.rockDamage : r.bump),
  );
  f.clear = g.tick + ticksIn(r.delay);
  return [note(hit ? l.rock : l.coracle)];
};

export const activities: NonNullable<SeaClaims["activities"]> = (g, tools, here) => {
  if (!here) return [];
  const f = facts(g);
  if (here.name === l.town && f?.end === "holiday" && town(g)?.ending === "poured") {
    return [
      {
        island: ebba.island,
        card: {
          speaker: locals[0],
          scene: l.bar,
          text: w.bar,
          choices: [{ says: l.home, after: w.wristband, act: () => [] }],
        },
      },
    ];
  }
  const sea = tools.written(g.world, here.region);
  if (sea?.sea !== SEA || !tide(g).low) return [];
  // The crew walks to the next contact. The ship stays at anchor.
  return sea.problems.slice(0, 2).flatMap((problem) => {
    if (here.name !== ebba.island) return [];
    const i = place(g, problem.island);
    if (!i || g.claims.problems.some((p) => p.island === i.id && p.claimed)) return [];
    const step = problem.steps[0];
    const card = step.instead?.(g, i.id, tools) ?? step;
    return [{ island: i.id, card: { ...card, scene: l.walk(i.name) } }];
  });
};

export const fight: NonNullable<Answer["act"]> = (g, _id, { challenge, perksOf }) => {
  const f = memory(g).facts;
  delete f.guest;
  delete f.explaining;
  const hard = wary(
    g,
    perksOf(g).map((p) => p.name),
  );
  const battle = challenge(g, l.queen, "frigate", ["muskets", "guns", "grapnels"], r.fight, {
    escort: hard
      ? { name: l.escort, kind: "sloop", gear: ["muskets", "guns"], range: r.escort }
      : undefined,
    band: "hard",
    rig: tide(g).slow ? r.rig : RIG.max,
  });
  f.foe = battle.id;
  if (battle.guard !== undefined) f.escort = battle.guard;
  f.shout = true;
  g.memory.active = { scene: "message", turn: 0, choice: null };
  return battle.events;
};
export const onBattle: NonNullable<SeaClaims["onBattle"]> = (g, how, tools) => {
  const f = memory(g).facts;
  if (!f.foe) return [];
  const events: GameEvent[] = [];
  if (how === "round") {
    if (!g.battle || (g.battle.round - 1) * ticksIn(r.round) < tide(g).toTurn) return [];
    events.push(...tools.breakOff(g), note(l.turn));
  }
  if (how === "won" || how === "they-sank") {
    f.victory = true;
    events.push(...settle(g, "beaten", tools));
  } else if (how === "lost" || how === "fled") f.loss = true;
  if (!g.battle) {
    g.boats = g.boats.filter((b) => b.id !== f.foe && b.id !== f.escort);
    delete f.foe;
    delete f.escort;
  }
  delete f.shout;
  return events;
};
export const effects: NonNullable<SeaClaims["effects"]> = (g, mod) => {
  if (facts(g)?.guest === g.losses && facts(g)?.guest !== undefined) mod.rail *= r.rail;
  rested(g, mod);
};

export function valid(g: Game) {
  const m = memory(g),
    f = m.facts;
  const conflict = g.claims.conflicts.find((c) => land(g, c.island)?.name === ebba.island);
  const end = conflict?.result ?? undefined;
  const spoils = end === "beaten" && g.battle?.stage === "spoils" && f.victory === true;
  const count = (n: unknown, max = Number.MAX_SAFE_INTEGER) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (f.end !== end || !!f.blessing !== !!end) return false;
  const underway = [f.guest, f.explaining, f.boat, spoils ? undefined : f.foe].filter(
    (x) => x !== undefined,
  );
  if (underway.length > (conflict && !end ? 1 : 0)) return false;
  if ((f.guest !== undefined || f.boat !== undefined || f.explaining) && !town(g)?.ending)
    return false;
  if ((f.ferry === undefined) !== (f.boat === undefined)) return false;
  if ((f.shout || f.escort) && !f.foe) return false;
  return Object.entries(f).every(([key, v]) => {
    switch (key) {
      case "end":
        return true;
      case "guest":
        return count(v, g.losses);
      case "ferry":
        return typeof v === "number" && g.world.regions[land(g, v)?.region ?? -1]?.name === SEA;
      case "boat":
        return count(v, g.tick + ticksIn(r.voyage));
      case "foe":
      case "escort": {
        const boat = g.boats.find((b) => b.id === v);
        if (!count(v) || (boat && boat.name !== (key === "foe" ? l.queen : l.escort))) return false;
        // Taking the first prize removes its fighter before the second is offered.
        return !!g.battle?.fighters.some(
          (b) =>
            b.side === "them" && (b.boat === v || (spoils && key === "foe" && b.boat === f.escort)),
        );
      }
      case "clear":
        return count(v);
      case "letters":
        return end === "holiday" && count(v, letters.length);
      case "visits":
        return count(v, r.visits);
      default:
        return (
          v === true &&
          (key.startsWith("paint:") ||
            [
              "led",
              "explaining",
              "blessing",
              "shout",
              "loss",
              "sheep",
              "quoted",
              "inspected",
            ].includes(key) ||
            (key === "victory" && end === "beaten") ||
            (["home", "post", "landed"].includes(key) && end === "holiday") ||
            Object.hasOwn(passage, key) ||
            (m.pressed && [ebba, ...locals].some((c) => c.name === key)))
        );
    }
  });
}
