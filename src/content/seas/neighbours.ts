import { gone } from "../../sim/seas/guests";
import * as sim from "../../sim/seas/neighbours";
import type { Answer, SeaClaims, Step } from "../claiming";
import { spoken } from "../dialogue";
import { SEA_LEVELS } from "../levels";
import { asks, locals, pictures, words as w } from "./neighbours-words";
import { links } from "./sea-links";

export const SEA = "The Neighbours";
export const peoples = ["dwarf", "elf", "orc", "goblin"] as const;
export const visitors = [
  "The dwarves here think you're an elf, because you ducked in the doorway.",
  "The elves here think you're an orc, because you brought your own towel.",
  "The orcs here think you're a goblin, because you waved.",
  "The goblins here think you're a dwarf, because you were humming.",
] as const;
export const guests = [locals[1], locals[4], locals[6], locals[7]];
export const sharePerk = {
  name: "Good Neighbour",
  does: "Hire all four peoples anywhere. Mixed crews gather faster.",
};
export const rules = {
  distance: 4,
  level: SEA_LEVELS[4],
  between: { x: -124, y: 380 },
  year: 365,
  markup: 0.05,
  familiar: 3,
  letterDays: 6,
  reminderDays: 2,
  patrolDays: 1,
  argumentRounds: 3,
  lace: 140,
  rail: 1.3,
  gather: 1.1,
  range: 350,
  rockRadius: 45,
  rockDamage: 8,
  rockDelay: 0.02,
  rocks: [
    [-1220, -40],
    [1250, 45],
    [45, -1440],
    [-40, 1460],
  ] as const,
};
export const map = {
  inks: ["#ddb77b", "#b8cb8a", "#bbbad4", "#91c5c3"] as const,
  seam: "#582f24",
  edge: "#ffecc0",
  pin: "#b52e24",
  scribble: "#712638",
  rock: "#342d31",
  tooth: 80,
  offset: 25,
  corner: 410,
  grain: 0.17,
  quayZoom: 0.28,
  benchDays: 3,
  bench: "#61311e",
  swaddle: "#f3dea2",
  toy: "#af3521",
  face: "M-12 0a12 12 0 1 0 24 0a12 12 0 1 0 -24 0M-7 -6L-2 -3M7 -6L2 -3M-6 5Q0 1 6 5M-2 4v6q2 3 4 0v-6",
  crag: "M-1 .6L-.6 -.6L-.2 -.1L.1 -.9L.65 0L1 .6ZM-1 .9H1",
};
export const labels = {
  nick: "Four Doors",
  wall: "On Magda's wall somebody has written FREE FRUNKLE",
  blame:
    "FREE FRUNKLE, on Magda's wall? One of the other lot wrote that. I know it. Now, what did you want?",
  what: "What are you?",
  ladder: "Who had the ladder?",
  loan: "Borrow the ladder",
  ladderItem: "The ladder? Go on, then, take it. Only bring it *back*.",
  crew: "The crew",
  crowd: "The crowd",
  official: "The harbour official",
  leave: "Leave it",
  denial: "No. I don't believe you. Don't tell me again.",
  judge: "The judge",
  visit: "Ask about the ladder",
  shop: "Lace and the ladder",
  net: "Boarding net · Lace. It keeps boarders off. Nobody has ever cut through it.",
  buy: `Buy the lace net · ${rules.lace} coin · Needs level ${rules.level}`,
  fitted:
    "There, it's all along your rail. Anybody who climbs aboard is going to get very tangled in some very nice ferns.",
  noCoin: "Not enough coin.",
  fight: "Magda Mostly",
  sign: "Sign for the job",
  watch: "The crew of four",
  settle: "Settle the argument",
  patrols: ["Dwarf patrol", "Elf patrol", "Orc patrol", "Goblin patrol"],
  bought: "You bought my island.",
  forced: "You took my island by force.",
  apology: "Pay for the damage · 50 coin",
  amends: "That covers it.",
  letter: "A letter",
  later: "Leave it for now",
  answers: ["Take turns.", "Ask Magda."],
  holiday:
    "It's a year since the brawl. The bunting's up, and everybody's down on the quay with their sleeves rolled up.",
  patrol: (people: string, other: string) =>
    `This is the ${people} patrol! You've got ${other === "elf" || other === "orc" ? "an" : "a"} ${other} in your crew, and we can't stand them. So what are *you?*`,
  insist: "I'm human.",
  agree: (people: string) => `I'm ${people === "orc" || people === "elf" ? "an" : "a"} ${people}.`,
  attack: "Fight",
  rock: "We've hit rocks, along one of the tears in the chart. Somebody here knew about them, and didn't fucking say.",
  rumour:
    "They've heard about you here, Captain. Somebody's told them that you hoard towels. They'll charge us extra until they know you better.",
  guest: spoken,
  patrolName: "Patrol",
  firstMorning: "The first morning",
};
export const doors = ["North", "East", "South", "West"];
export function door(index: number, used = 0): Step {
  const choices = doors.map((says, i) => ({
    says,
    ...(!(used & (1 << i))
      ? index === 3
        ? { after: w.gone, remember: 0 }
        : { next: index === 1 ? 3 : index === 0 ? 2 : 5 }
      : {
          after:
            "Two of the parents meet in the hall, and leave in a huff without the babies. A minute later all four are back, and you have to start again.",
          next: 1,
        }),
  }));
  return {
    text: `The ${peoples[index]} parent is in the hall. Every parent needs a door that nobody else has used. Used so far: ${doors.filter((_, i) => used & (1 << i)).join(", ") || "none"}.`,
    choices: choices as [Answer, ...Answer[]],
  };
}
const fair = (text: string, next: number): Step => ({
  text,
  speaker: { name: labels.judge, portrait: "", description: labels.judge },
  choices: [
    { says: "Keep a straight face", next },
    {
      says: "Laugh",
      after: "Is something funny? I shall have to start again from the first question.",
      next: 1,
    },
  ],
});
const afterList =
  (card: Step): NonNullable<Step["instead"]> =>
  (g) =>
    gone(g, "elf") ? card : undefined;
const [magda, orla, bodkin, saelind, thistledown, gorm, uzgash, nib, pock] = locals;

export const neighbours: SeaClaims = {
  sea: SEA,
  chart: sim.chart,
  colours: { plate: "#432c21", words: "#fff0c3" },
  plate: {
    wash: "#f8ce79",
    ink: "#573823",
    motifs: [
      "M-8 5L-2 -6L2 0L6 -4L12 5ZM-5 0L-2 1L0 -2",
      "M0 6V-8M-6 2L0 -8L6 2ZM-4 5H4",
      "M-6 6V-4H-3V-1H2V-4H5V6ZM-1 6V2H1V6",
      "M-5 -6V6M5 -6V6M-5 -4H5M-5 0H5M-5 4H5",
    ],
  },
  contacts: locals.map((c, i) => ({
    ...c,
    opening: i
      ? [c.scene, visitors[Math.floor((i - 1) / 2)]].join(". ")
      : [c.scene, labels.wall].join(". "),
  })),
  first: {
    speaker: labels.official,
    lines: [w.official],
    answers: [
      { label: "Let them decide", reply: [w.write] },
      { label: labels.insist, reply: [w.human, w.write] },
    ],
  },
  problems: [
    {
      island: orla.island,
      steps: [
        { text: asks.Orla, choices: [{ says: "Take the jars to Chop", next: 1 }] },
        {
          where: { island: thistledown.island },
          text: "You're in Thistledown's pantry, and nobody's about. There's a slice of toast on a plate, with a card that says 'for the ghost'.",
          choices: [
            { says: "Put them back unseen", after: w.ghost, log: w.pantry },
            { says: "Tell Thistledown", after: labels.denial },
          ],
        },
      ],
    },
    {
      island: bodkin.island,
      steps: [
        {
          instead: afterList({
            text: "A tall plum hat, with two holes for the ears. It was ordered from the tower at Evermore, and it's paid for.",
            choices: [{ says: "Take the hat to Evermore", next: 1 }],
          }),
          text: asks.Bodkin,
          choices: [{ says: "Take the hat to Evermore", next: 1 }],
        },
        {
          instead: afterList({
            where: { island: saelind.island },
            text: "A tall plum hat, with two holes for the ears. The lady who ordered it has gone.",
            choices: [
              { says: "Hand it over", next: 2 },
              { says: "Ask about the ear holes", next: 2 },
            ],
          }),
          where: { island: saelind.island },
          text: "Lady Saelind opens the door herself, sees the hatbox, and looks up and down the stairs.",
          choices: [
            { says: "Hand it over", after: w.hat, next: 2 },
            { says: "Ask about the ear holes", after: w.hat, next: 2 },
          ],
        },
        {
          instead: afterList({
            text: "The plum hat's delivered. Who was it for?",
            choices: [{ says: "Say nothing" }, { says: "Lady Saelind" }],
          }),
          text: "You're back! You took them the hat? And did you see who opened the door? No, don't tell me. Well? *Did* you?",
          choices: [
            { says: "Say nothing", after: w.silence },
            { says: "Lady Saelind", after: labels.denial },
          ],
        },
      ],
    },
    {
      island: saelind.island,
      steps: [
        {
          instead: afterList({
            text: links.torn,
            choices: [{ says: "Ask all four peoples about the ladder", next: 1 }],
          }),
          text: asks["Lady Saelind"],
          choices: [{ says: "Ask all four peoples about the ladder", next: 1 }],
        },
        {
          instead: afterList({
            text: "The page that's missing is number one. What was it?",
            choices: [{ says: links.ladder }],
          }),
          text: "You have asked all four peoples? Then tell me. What was number one?",
          choices: [{ says: "Tell her about the ladder", after: w.ladder }],
        },
      ],
    },
    {
      island: thistledown.island,
      steps: [
        { text: asks.Thistledown, choices: [{ says: "Ask Uzgash at Doily", next: 1 }] },
        {
          where: { island: uzgash.island },
          text: "Uzgash is outdoors, putting lace on a rock. Half the island can hear you.",
          choices: [{ says: "Do you like the sausages?", after: w.sausage, next: 2 }],
        },
        {
          text: "Thistledown's waiting outside the shop with a pot of paint and a blank sign.",
          choices: [{ says: "Tell Thistledown", after: w.bath }],
        },
      ],
    },
    {
      island: gorm.island,
      steps: [
        { text: asks.Gorm, choices: [{ says: "See the parents out", next: 1 }] },
        { ...door(0), instead: sim.doorHere },
        { ...door(1), instead: sim.doorHere },
        {
          text: w.parent,
          speaker: { name: "A parent", description: "East door", portrait: "" },
          choices: [
            { says: w.house, next: 4 },
            { says: "Say nothing", next: 4 },
          ],
        },
        { ...door(2), instead: sim.doorHere },
        { ...door(3), instead: sim.doorHere },
      ],
    },
    {
      island: uzgash.island,
      steps: [
        { text: asks.Uzgash, choices: [{ says: "Enter the lace as my own", next: 1 }] },
        fair("This is beautiful lace. Did you make it yourself?", 2),
        fair("All of it? Even the edging?", 3),
        {
          text: w.judge,
          speaker: { name: labels.judge, portrait: "", description: labels.judge },
          choices: [
            { says: "Take first prize", who: uzgash, after: w.prize },
            { says: "Give Uzgash the rosette", who: uzgash, after: w.prize },
          ],
        },
      ],
    },
    {
      island: nib.island,
      steps: [
        { text: asks.Nib, choices: [{ says: "Go to the bench", next: 1 }] },
        {
          text: w.bench,
          choices: [{ says: "When's the ferry?", after: w.united, unseen: true, log: w.late }],
        },
      ],
    },
    {
      island: pock.island,
      steps: [
        { text: asks.Pock, choices: [{ says: "Blindfold him", next: 1 }] },
        {
          text: "Uzgash the orc stands in front of Pock, freshly washed, and holds still.",
          choices: [{ says: "Sniff", after: w.elfTest, next: 2 }],
        },
        {
          text: "Next comes Thistledown the elf, straight from the shop.",
          choices: [{ says: "Sniff", after: w.orcTest, next: 3 }],
        },
        {
          text: "Last of all, somebody holds Pock's own sleeve up to his nose.",
          choices: [{ says: "Sniff", after: w.dwarfTest, log: w.blind }],
        },
      ],
    },
  ],
  conflict: {
    island: magda.island,
    prepare: sim.offerJob,
    text: w.eight,
    turns: [w.eight, w.offer],
    scene: labels.wall,
    choices: [
      { says: "Take Magda's job", as: "job", after: w.take, picture: pictures.bell },
      { says: "Make them share", as: "share", after: w.fight, defer: "challenge" },
    ],
  },
  button: {
    at: "conflict",
    says: "YOU'RE ALL THE SAME",
    result: "works",
    after: w.brawl,
    picture: pictures.brawl,
    log: w.morning,
  },
  perks: {
    job: {
      name: "Common Enemy",
      does: "The islands stay loyal. Strangers charge more until they know you.",
    },
    share: sharePerk,
  },
  memories: Object.fromEntries(
    locals.map((c) => [
      c.name,
      {
        greetings: { job: c.job, share: c.share },
        force: [labels.forced],
        bought: labels.bought,
        amends: { label: labels.apology, costs: { coin: 50 }, lines: [labels.amends] },
      },
    ]),
  ),
  canOffer: sim.canOffer,
  onAnswer: sim.onAnswer,
  valid: sim.valid,
  visit: sim.visit,
  landing: sim.landing,
  onTalk: sim.onTalk,
  onTick: sim.onTick,
  onBattle: sim.onBattle,
  onSail: sim.onSail,
  firstAtAnchor: true,
  onAnchor: sim.onAnchor,
  message: sim.message,
  replyToMessage: sim.replyToMessage,
  loyal: sim.loyal,
  wary: sim.wary,
  markup: sim.markup,
  effects: sim.effects,
  recruit: sim.recruit,
};
