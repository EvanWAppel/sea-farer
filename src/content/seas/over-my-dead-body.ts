import * as water from "../../sim/seas/join";
import * as story from "../../sim/seas/over-my-dead-body";
import { ARCADIA } from "../arcadia";
import type { SeaClaims, Step } from "../claiming";
import {
  CURFEW,
  countess,
  GLARE,
  join,
  king,
  painter,
  rules as r,
  SEA,
  W,
  words as w,
} from "./over-my-dead-body-words";

export const features = [
  ["Her nose?", "Fine", "Straight", "Long"],
  ["Her mouth?", "Lovely", "Small", "Thin"],
  ["Her eyes?", "Bright", "Dark", "Beady"],
] as const;
function describe(index: 0 | 1 | 2): Step {
  const [text, kind, plain, rude] = features[index];
  return {
    where: { island: GLARE },
    speaker: painter,
    text,
    turns: index ? [text] : [`${king.name} · ${W.lend}`, text],
    choices: [
      { says: "Kind", after: kind, next: index + 2 },
      { says: "Plain", after: plain, next: index + 2 },
      { says: "Rude", after: rude, next: index + 2 },
    ],
  };
}
function mail(why: string, answers: string[], straight: string) {
  return {
    why: {
      speaker: painter.name,
      lines: [why],
      answers: answers.map((label) => ({ label, reply: [] })),
    },
    letter: {
      lines: ["What was it like, over the line?"],
      answers: [straight, "We stayed for dinner.", "It was nice."].map((label) => ({
        label,
        reply: [],
      })),
    },
    replies: [["I read it out twice."], ["What did you have?"], ["I'm glad."]],
  };
}
const membership = mail(W.whyCard, [W.miss, W.harm, W.me], "We made everybody a member.");
const card = {
  name: "Card-Carrying",
  does: "An honorary card. A nip helps you see at night. A wrap keeps out scrap-sickness.",
};
const second = (list: string, member: string) => ({
  list: { lines: [list] },
  nip: { lines: [member] },
  wrap: { lines: [member] },
});
export const overMyDeadBody: SeaClaims = {
  sea: SEA,
  former: "Thursday Water",
  home: ARCADIA,
  chart(world) {
    const here = world.regions.find((s) => s.name === SEA);
    if (!here) return;
    for (const i of world.islands.filter((i) => i.region === here.id)) {
      i.name = i.x < here.x ? CURFEW : GLARE;
      i.nick = i.x < here.x ? "The Crag" : "The Jars";
    }
  },
  colours: { plate: r.ink, words: r.gold },
  plate: { wash: r.paper, ink: r.ink, opacity: 0, motifs: [] },
  contacts: [
    {
      ...countess,
      island: CURFEW,
      description: w.chair,
      scene: w.hall,
      greeting: W.greetO,
      opening: w.hall,
    },
    {
      ...king,
      island: GLARE,
      description: "King Hetsut, a mummy, on a couch in the burial chamber, seen from the side.",
      scene: w.tomb,
      greeting: W.greetH,
      opening: w.tomb,
    },
  ],
  welcome: story.welcome,
  visit: story.visit,
  onTalk: story.finishTalk,
  aboard: story.aboard,
  onAnchor: story.arrival,
  standIn: story.standIn,
  problems: [
    {
      island: CURFEW,
      keepAsking: true,
      steps: [
        { text: W.face, scene: w.crimp, choices: [{ says: "Ask Meret to paint her", next: 1 }] },
        describe(0),
        describe(1),
        describe(2),
        {
          text: "Meret's painting. From the side, with both eyes showing.",
          choices: [{ says: "Show her the painting", after: W.painting }],
        },
      ],
    },
  ],
  memories: {
    [countess.name]: {
      second: second(W.out, W.sticks),
      force: [w.fallen],
      grudge: "Do mind the chair.",
      amends: { label: "Pay for the chair", costs: { coin: 50 }, lines: ["You may stand."] },
      bought: "You bought the castle. What about my painting?",
    },
    [king.name]: { second: second(W.wall, W.company) },
  },
  conflict: {
    island: GLARE,
    speaker: join,
    text: w.table,
    prepare: story.dinner,
    choices: [
      { as: "list", says: w.confirm },
      { as: "nip", says: w.nip },
      { as: "wrap", says: w.wrap },
    ],
  },
  button: {
    at: "conflict",
    result: "kills",
    says: W.button,
    after: w.check,
    unseen: true,
    log: W.log,
  },
  onAnswer: story.answer,
  perks: {
    list: {
      name: w.friends,
      does: "Once in each sea, call for midnight to hide or noon to see further and dazzle gunners.",
    },
    nip: card,
    wrap: card,
  },
  people: {
    list: mail(W.whyList, [W.lonely, W.dying, W.them], "We let them take the list."),
    nip: membership,
    wrap: membership,
  },
  wares: {
    [GLARE]: [
      {
        item: "curse",
        name: "Carve a curse over the hold",
        about:
          "Bad luck for a week for anyone who steals from this ship. Even a deckhand after a biscuit.",
        level: 7,
        coin: 400,
        fitted: water.carved,
        fit: (g, tools) => water.carve(g, tools.remember(g, overMyDeadBody)),
      },
    ],
  },
  gifts: [r.box],
  activities: story.activities,
  beforeLanding: "remember",
  onTick: water.pass,
  onBattle: water.battle,
  effects: water.effects,
  valid: story.valid,
};
