import * as water from "../../sim/seas/join";
import * as story from "../../sim/seas/over-my-dead-body";
import { ARCADIA } from "../arcadia";
import type { SeaClaims, Step } from "../claiming";
import { spoken } from "../dialogue";
import {
  CURFEW,
  countess,
  features,
  GLARE,
  join,
  king,
  painter,
  pictures,
  rules as r,
  reasons,
  SEA,
  W,
  words as w,
} from "./over-my-dead-body-words";

function describe(index: 0 | 1 | 2): Step {
  const [text, kind, plain, rude] = features[index];
  return {
    where: { island: GLARE },
    speaker: painter,
    text,
    turns: index ? [text] : [spoken(king.name, W.lend), text],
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
      lines: [
        "Somebody told me that you had dinner at a table with midnight at one end and noon at the other. What was it like, over the line?",
      ],
      answers: [straight, "We stayed for dinner.", "It was nice."].map((label) => ({
        label,
        reply: [],
      })),
    },
    replies: [
      [
        "I read your letter out to everybody, and then they asked me to read it again. We're still not sure that we've understood it.",
      ],
      [
        "But what did you *have*? You never say what you had. George wants to know if there was a pudding.",
      ],
      ["I'm so glad that it was nice. I've told everybody that it was nice."],
    ],
  };
}
const membership = mail(W.whyCard, reasons.member, "We made everybody a member.");
const card = {
  name: "Card-Carrying",
  does: "You're an honorary member. A nip means that you see further at night, and squint at noon. A wrap means that you can't catch scrap-sickness, but the ship is slow to get going in the rain.",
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
      scene: w.hall,
      greeting: W.greetO,
      opening: w.hall,
    },
    {
      ...king,
      island: GLARE,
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
          text: "Is that me, under the cloth? Sixty times I've watched somebody turn one of those round, and sixty times it's been the fucking chair. Go on, then. Turn it round.",
          choices: [{ says: "Show her the painting", after: W.painting }],
        },
      ],
    },
  ],
  memories: {
    [countess.name]: {
      second: second(W.out, W.sticks),
      force: [
        "You came in here with guns, and you knocked me off my chair. I had a drink in my hand, and I didn't spill a fucking drop, and I want that remembered.",
      ],
      grudge: "Mind the chair. It's the one that you knocked me off.",
      amends: {
        label: "Pay for the chair",
        costs: { coin: 50 },
        lines: ["Fifty coins. Well, it's had new legs out of that. You may stand next to it."],
      },
      bought:
        "You've bought the castle, and the leaks come with it. But you didn't buy me, and I still want my painting.",
    },
    [king.name]: { second: second(W.wall, W.company) },
  },
  conflict: {
    island: GLARE,
    speaker: join,
    text: w.table,
    prepare: story.dinner,
    choices: [
      { as: "list", says: w.confirm, picture: pictures.list },
      { as: "nip", says: w.nip, picture: pictures.nip },
      { as: "wrap", says: w.wrap, picture: pictures.wrap },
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
      does: "Once in each sea, call for midnight or noon round your own ship, for a few hours. Midnight hides her from pirates. Noon lets you see much further, and dazzles anybody shooting at you.",
    },
    nip: card,
    wrap: card,
  },
  people: {
    list: mail(W.whyList, reasons.list, "We let them take the list."),
    nip: membership,
    wrap: membership,
  },
  wares: {
    [GLARE]: [
      {
        item: "curse",
        name: "Carve a curse over the hold",
        about:
          "Anybody who steals from this ship gets a week of bad luck. It can't tell a thief from a deckhand looking for a biscuit.",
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
