import type { Answer, SeaClaims, Speech, Step } from "../../content/claiming";
import {
  CURFEW,
  countess,
  fallen,
  features,
  GLARE,
  guests,
  join,
  king,
  lies,
  painted,
  painter,
  post,
  rules as r,
  reasons,
  SEA,
  speak,
  valet,
  W,
  words as w,
} from "../../content/seas/over-my-dead-body-words";
import { things } from "../../content/seas/things";
import type { SeaMemory } from "../sea-memory";
import type { Game } from "../state";
import { callWeather, hunted } from "./join";
import { endOuting } from "./tena";

const memory = (g: Game) => g.seas[SEA];
const facts = (g: Game) => memory(g)?.facts;
const land = (g: Game, name: string) => g.world.islands.find((i) => i.name === name);
const at = (g: Game, id: number) => g.world.islands.find((i) => i.id === id)?.name;

function likeness(g: Game, id: number) {
  const painting = facts(g)?.painting;
  if (painting) return painted(String(painting));
  return g.claims.forced.includes(id) ? fallen : countess;
}

export const welcome: NonNullable<SeaClaims["welcome"]> = (g, c, perks, id) => {
  const f = facts(g),
    curfew = c.island === CURFEW;
  const face = curfew ? likeness(g, id) : c;
  const detail = curfew ? face.description : w.jars;
  const skeptic = perks.includes("Skeptic") ? (curfew ? W.pale : W.poorly) : "";
  return {
    opening: [c.opening, curfew && !f?.painting && w.chairs, detail, skeptic]
      .filter(Boolean)
      .join(" "),
    portrait: face.portrait,
    description: face.description,
  };
};
const sent = (g: Game) => Number(facts(g)?.post ?? 0);
export const visit: NonNullable<SeaClaims["visit"]> = (g, id) => {
  const where = at(g, id),
    curfew = where === CURFEW;
  const m = memory(g),
    f = m?.facts;
  const tin = { label: w.tin, reply: [w.sent, w.ready] };
  if (!f?.started && curfew)
    return {
      label: w.post,
      speaker: countess.name,
      lines: [W.firstO],
      answers: [{ label: w.take, reply: [] }, tin],
    };
  const n = sent(g),
    letter = post[n];
  if (f?.started && letter && letter.to === where) {
    const next = post[n + 1];
    const reply = (i: 0 | 1) => [
      letter.words[i],
      ...letter.reply,
      next ? w.next(next.to) : w.ready,
    ];
    return {
      label: w.letter(n + 1, where),
      speaker: curfew ? countess.name : king.name,
      lines: [w.letter(n + 1, where)],
      answers: [{ label: w.read, reply: reply(0) }, { label: w.kind, reply: reply(1) }, tin],
    };
  }
  if (!m || !f?.end) return;
  if (curfew && m.second.includes(id) && !f.crimp)
    return {
      label: w.kitchen,
      speaker: valet.name,
      lines: [f.end === "list" ? W.dust : W.biscuits],
    };
  if (!curfew && m.reason !== null) {
    const line = (f.end === "list" ? reasons.list : reasons.member)[m.reason];
    if (line) return { label: w.wall, speaker: painter.name, lines: [w.reason, line] };
  }
};
export const finishTalk: NonNullable<SeaClaims["onTalk"]> = (g, kind, id, choice, tools) => {
  if (kind !== "visit") return;
  const f = tools.remember(g, { sea: SEA }).facts;
  if (id !== undefined) {
    if (f.end) {
      if (at(g, id) === CURFEW) f.crimp = true;
      return;
    }
    const start = !f.started;
    f.started = true;
    if (choice === (start ? 1 : 2)) f.post = post.length;
    else if (!start) {
      f.post = sent(g) + 1;
      if (choice === 1) f.kinder = true;
    }
  } else if (f.feast) delete f.feast;
  else if (f.report) delete f.report;
  else {
    const person = survivor(g);
    if (person) {
      f[`heard:${person.id}`] = true;
      delete f.pending;
    }
  }
};
function met(g: Game, name: string) {
  const i = land(g, name);
  if (!i) return false;
  const p = g.claims.problems.find((p) => p.island === i.id);
  return !!p && (p.step !== 0 || (p.claimed && name !== "Checkout" && name !== "Uulen"));
}
function eligible(g: Game, id: string) {
  switch (id) {
    case "sons":
      return met(g, "Uulen") || !!g.seas.Tena?.pressed;
    case "guest":
      return met(g, "Checkout");
    case "elf":
      return (
        met(g, "Evermore") ||
        g.claims.problems.some(
          (p) =>
            at(g, p.island) === "Tall Order" &&
            (p.step === 2 || g.seas["The Neighbours"]?.answers[p.island] !== undefined),
        )
      );
    case "plongar":
    case "quill":
      return (
        g.claims.conflicts.some((c) => c.result === "on" && at(g, c.island) === "Well Away") &&
        (id === "plongar" || met(g, "Late"))
      );
    case "pair":
      return met(g, "Lounger");
    default:
      return false;
  }
}
const mark =
  (changes: SeaMemory["facts"]): NonNullable<Answer["act"]> =>
  (g, _id, tools) => {
    Object.assign(tools.remember(g, { sea: SEA }).facts, changes);
    return [];
  };
const change: Answer = { says: w.edit, act: mark({ stage: "names" }) };
const named = (g: Game) => [...guests, ...lies].filter((p) => facts(g)?.[p.id]);
function review(g: Game) {
  const names = named(g).map((p) => String(p.name));
  if (g.losses) names.push(g.player || w.player);
  return w.review(names);
}
function choice(g: Game) {
  const lines = g.losses
    ? [speak(painter, w.count(g.losses)), w.last, w.sat, speak(countess, W.last)]
    : [];
  return [...lines, w.list];
}
export const dinner: NonNullable<NonNullable<SeaClaims["conflict"]>["prepare"]> = (
  g,
  base,
  _perks,
  shore,
) => {
  const curfew = g.holdings.find((h) => at(g, h.island) === CURFEW);
  if (shore !== GLARE || sent(g) !== post.length || !curfew) return;
  const f = facts(g);
  const card: Step = { speaker: join, text: w.table, hideButton: true, choices: base.choices };
  switch (f?.stage) {
    case "names": {
      const options: Answer[] = [];
      for (const p of [...guests, ...lies]) {
        if (!eligible(g, p.id)) continue;
        const chosen = !!f[p.id];
        options.push({
          says: chosen ? w.remove(p.name) : p.name,
          ...(!chosen && p.id !== "pair" && { after: W.thanks, who: king }),
          act: mark({ [p.id]: !chosen }),
        });
      }
      if (!f.monsters && g.seas["The Small Hours"]?.arrived)
        options.push({ says: w.monsters, after: w.decline, act: mark({ monsters: true }) });
      const finish = { act: mark({ stage: "choice" }) };
      const silence: Answer = {
        ...finish,
        says: w.silence,
        after: W.quiet,
        who: { ...countess, ...likeness(g, curfew.island) },
      };
      const done: Answer = { ...finish, says: w.finish };
      if (!named(g).length && options.length) options.push(silence);
      return { ...card, text: w.list, choices: [done, ...options] };
    }
    case "choice":
      return {
        ...card,
        turns: choice(g),
        hideButton: !!memory(g)?.seen,
        choices: [
          { says: w.offer, act: mark({ stage: "confirm" }) },
          { says: w.members, act: mark({ stage: "card" }) },
          change,
        ],
      };
    case "confirm":
      return { ...card, text: review(g), choices: [base.choices[0], change] };
    case "card": {
      const [, nip, wrap] = base.choices;
      if (!nip || !wrap) throw Error("missing membership choices");
      return {
        ...card,
        turns: [
          speak({ name: w.player }, W.propose),
          speak(king, W.wise),
          speak(countess, W.cloaks),
          w.card,
        ],
        choices: [nip, wrap, change],
      };
    }
    default: {
      const returned = g.ship.logbook?.crew.some(
        (h) => g.seas["The Afterglow"]?.facts[`returned:${h.name}`],
      );
      const compare = f?.kinder
        ? [speak(countess, W.credit), speak(king, W.leech), w.look, w.manners]
        : [speak(countess, W.straight)];
      return {
        ...card,
        turns: [
          w.table,
          speak(king, W.short),
          speak(countess, W.damp),
          ...compare,
          ...(returned ? [w.sniff] : []),
          speak(countess, W.namesO),
          speak(king, W.namesH),
        ],
        choices: [{ says: w.seat, act: mark({ stage: "names" }) }],
      };
    }
  }
};
export function sentRealName(g: Game) {
  const f = facts(g);
  return f?.end === "list" && guests.some((p) => f[p.id]);
}
export const answer: NonNullable<SeaClaims["onAnswer"]> = (g, { step, choice }, tools) => {
  const f = tools.remember(g, { sea: SEA }).facts;
  if (typeof step === "number") {
    const feature = features[step - 1];
    if (feature) f.details = [f.details, feature[choice + 1]].filter(Boolean).join(". ");
    if (step === features.length + 1) f.painting = String(f.details);
    return [];
  }
  const end = g.claims.conflicts.find((c) => at(g, c.island) === GLARE)?.result;
  if (typeof end !== "string") throw Error("missing dinner choice");
  f.end = end;
  delete f.stage;
  if (end === "list") {
    if (f.sons) endOuting(g);
    const real = sentRealName(g);
    if (g.losses && !real) f.hunt = true;
    if ((!real && !f.hunt) || f.pair || (real && g.losses)) f.report = true;
  } else {
    for (const p of guests) if (eligible(g, p.id)) f[`member:${p.id}`] = true;
    f.feast = true;
  }
  return [];
};
function supper(g: Game, f: SeaMemory["facts"]): Speech {
  const names = named(g).map((p) => p.name);
  const lines = [w.invite];
  if (names.length) lines.push(speak(king, w.mention(names.join(", "))));
  let wrapped = 0;
  for (const p of guests) {
    if (!f[`member:${p.id}`]) continue;
    if (p.id !== "elf") wrapped += p.id === "sons" ? r.sons : 1;
    const line =
      p.id === "sons"
        ? [W.dad, W.bandages, W.mine, W.money].join("\n")
        : p.id === "quill"
          ? w.forms
          : W[p.id];
    lines.push(speak({ name: p.name }, line));
    if ("extra" in p) lines.push(p.extra);
  }
  return {
    speaker: w.supper,
    lines: [...lines, w.after, speak(countess, w.tally(wrapped, !!f["member:elf"])), w.abuse],
  };
}
function survivor(g: Game) {
  const f = facts(g);
  return guests.find((p) => p.id === f?.pending);
}
export const aboard: NonNullable<SeaClaims["aboard"]> = (g) => {
  const f = facts(g);
  if (!f) return;
  if (f.feast) return supper(g, f);
  if (f.report)
    return {
      speaker: w.callers,
      lines: [
        w.boat,
        ...(g.losses && !f.hunt ? [speak(countess, w.compliment)] : []),
        ...(f.pair ? [w.guess] : []),
        ...(!named(g).length && !f.hunt ? [w.doors] : []),
      ],
    };
  const p = survivor(g);
  if (p && !f[`heard:${p.id}`]) return { speaker: p.who, lines: [p.line] };
};
export const standIn: NonNullable<SeaClaims["standIn"]> = (g, person) => {
  const f = facts(g);
  if (f?.end !== "list") return;
  const p = guests.find(
    (p) =>
      (p.island === person.island || (person.island === "Scuttle" && p.id === "plongar")) &&
      f[p.id],
  );
  if (!p) return;
  return {
    island: person.island,
    name: p.who,
    description: p.scene,
    opening: p.scene,
    portrait: "",
    greeting: p.again,
    line: p.again,
  };
};
export const arrival: NonNullable<SeaClaims["onAnchor"]> = (g, id) => {
  const f = facts(g);
  if (f?.end !== "list") return;
  const p = guests.find((p) => p.island === at(g, id) && f[p.id]);
  if (!p) return;
  if (!f[`heard:${p.id}`]) f.pending = p.id;
};
export const activities: NonNullable<SeaClaims["activities"]> = (g, _tools, here) => {
  const f = facts(g);
  if (here?.name === CURFEW && (g.ship.hold.longBox || g.claims.things.includes(r.box)) && !f?.box)
    return [
      {
        island: CURFEW,
        card: {
          text: r.box,
          choices: [
            {
              says: w.thanks,
              after: W.box,
              act: (g, id, tools) => {
                if (g.ship.hold.longBox) g.ship.hold.longBox--;
                else g.claims.things = g.claims.things.filter((t) => t !== r.box);
                mark({ box: true })(g, id, tools);
                return [{ type: "claim-log", text: things.delivered }];
              },
            },
          ],
        },
      },
    ];
  if (f?.end === "list" && !f[`used:${g.region}`])
    return [
      {
        island: GLARE,
        card: {
          speaker: join,
          text: w.friends,
          deferAfterClaim: true,
          where: "anywhere",
          choices: [
            { says: w.night, after: w.night, act: callWeather("midnight") },
            { says: w.day, after: w.day, act: callWeather("noon") },
          ],
        },
      },
    ];
  return [];
};
export function valid(g: Game) {
  const f = facts(g);
  if (!f) return true;
  const end = g.claims.conflicts.find((c) => at(g, c.island) === GLARE)?.result ?? undefined;
  return (
    end === f.end &&
    (f.post === undefined || (typeof f.post === "number" && f.started === true)) &&
    (f.bar === undefined || f.bar === 0 || f.bar === 1) &&
    (!f.feast || end === "wrap" || end === "nip") &&
    (!f.report || end === "list") &&
    (f.pending === undefined ||
      (end === "list" && !!survivor(g) && f[String(f.pending)] === true)) &&
    (f.boat === undefined ||
      (hunted(g) &&
        !!g.battle?.fighters.some((b) => b.boat === f.boat) &&
        g.boats.some((b) => b.id === f.boat && b.name === w.callers))) &&
    (f.weather === undefined
      ? f.until === undefined
      : end === "list" &&
        (f.weather === "noon" || f.weather === "midnight") &&
        typeof f.until === "number") &&
    (!(end || f.stage) || (f.started === true && f.post === post.length)) &&
    !(end && f.stage) &&
    (!f.pair || eligible(g, "pair")) &&
    Number.isInteger(sent(g)) &&
    sent(g) >= 0 &&
    sent(g) <= post.length &&
    (!f.stage || ["names", "choice", "card", "confirm"].includes(String(f.stage))) &&
    (!f.hunt || (end === "list" && g.losses > 0 && !guests.some((p) => f[p.id]))) &&
    guests.every(
      (p) =>
        (!f[p.id] || eligible(g, p.id)) &&
        (!f[`member:${p.id}`] || end === "wrap" || end === "nip"),
    )
  );
}
