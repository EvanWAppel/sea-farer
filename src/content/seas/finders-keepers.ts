import * as local from "../../sim/seas/finders-keepers";
import {
  activities,
  away,
  fit,
  hasGyro,
  onLoss,
  passWater,
  valid,
} from "../../sim/seas/finders-water";
import { ARCADIA } from "../arcadia";
import type { Answer, SeaClaims } from "../claiming";
import type { Contact } from "../contacts";
import {
  BACK,
  BLINK,
  lines as L,
  PAD,
  PORT,
  people,
  quay,
  SALE,
  SEA,
  terms as T,
  W,
} from "./finders-words";

export const shores: [string, string, keyof typeof people, string, string][] = [
  [
    PORT,
    "Provisional Kettle",
    "The Receiver",
    "An island with engines, going past",
    "Iron chair. One mitten.",
  ],
  ["Hold This", "Clerk's Comfort", "Bartle", "A front door, with no house", "Spike"],
  [BLINK, "Auditor's Turnip", "Frank", "Two doors in a field, and two guards", "Three doors"],
  [PAD, "Former Comfort", "Maud", "An empty landing pad, very well swept", "CERTAIN DEATH"],
  [SALE, "Further Mutton", "Mr. Bidwell", "An auction that started some years ago", "Goggles"],
  [
    "Dry",
    "Little Mutton",
    "Hester",
    "A field of dust, and a bucket put out just in case",
    "Hammer",
  ],
  ["Ow", "Old Doubt", "Gristle", "A fortress made of spikes, with spikes on", "Umbrella"],
  [
    "Pile-Up",
    "Uncle's Reckoning",
    "Roz",
    "Forty barges jammed nose to nose, until they became an island",
    "Pram",
  ],
  [BACK, "", "Mrs. Tuppence", "A quay, with a pram on it", "Horn"],
];
const contacts: Contact[] = shores.map(([island, , name, scene]) => ({
  island,
  name: island === BLINK ? W.unknown : name,
  scene,
  description: scene,
  portrait: "",
  greeting: island === BLINK ? L.left : people[name].greeting,
}));
const ask = (says: string, after: string): Answer => ({ says, after, act: () => [] });
export const findersKeepers: SeaClaims = {
  sea: SEA,
  home: ARCADIA,
  former: "The Long Pause",
  chart: local.chart,
  contacts,
  colours: { plate: "#732d18", words: "#fff2cb" },
  plate: {
    wash: "#b95c29",
    ink: "#482310",
    opacity: 0.48,
    motifs: ["M0 0H80M0 0V80M4 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0M30 2l3 -4m2 4 3 -4m2 4 3 -4"],
  },
  firstAtAnchor: true,
  beforeClaim: "always",
  first: (g) => ({
    lines: g.captains.some((c) => !c.islander && c.order?.kind === "escort")
      ? [...quay.slice(0, 3), W.wheel, ...quay.slice(3)]
      : quay,
  }),
  landing: local.landing,
  welcome: local.welcome,
  onTalk: local.talk,
  onAnchor: local.anchor,
  onClaim: local.claim,
  onAnswer: local.answer,
  protectedClaims: true,
  away,
  onLoss,
  beforeLanding: "remember",
  onTick: passWater,
  activities,
  valid,
  effects(g, e) {
    const f = g.seas[SEA]?.facts;
    if (f?.paper) e.speed *= T.paper;
    if (Number(f?.slow) > g.tick) e.speed *= T.slow;
  },
  markup: (g) => (g.seas[SEA]?.facts.end === "found" ? -T.discount : 0),
  gifts: [W.mitten, W.wet],
  wares: {
    [PAD]: [
      {
        name: W.gyro,
        about: L.sale,
        item: "gyrocopter",
        coin: T.price,
        level: T.level,
        fitted: hasGyro,
        fit,
      },
    ],
    [SALE]: [
      {
        name: W.gyro,
        about: W.buy,
        item: "gyrocopter",
        coin: T.resale,
        level: T.level,
        available: (g) => !!g.seas[SEA]?.facts.auction,
        fitted: hasGyro,
        fit,
      },
    ],
  },
  problems: [
    {
      island: "Hold This",
      steps: [
        { text: L.bartle, choices: [{ says: "Hold the door", next: 1 }] },
        {
          text: L.door,
          turns: [L.door, L.hour, W.hold],
          choices: [
            { says: W.refuse, next: 1 },
            { says: W.wait, after: L.bath },
          ],
        },
      ],
    },
    {
      island: BLINK,
      steps: [{ text: W.sign, choices: [{ says: W.askLeft }], instead: local.blink }],
    },
    {
      island: PAD,
      steps: [
        { text: L.maud, choices: [{ says: "Offer the deck", next: 1 }] },
        { where: { sea: SEA }, text: L.rail, choices: [{ says: "Land on deck", after: L.legs }] },
      ],
    },
    {
      island: SALE,
      steps: [
        {
          text: L.bidwell,
          turns: [L.bidwell, L.gone],
          choices: [
            { says: "Going, going, fucked off!", after: [L.shout, L.hammer, L.mind].join(" ") },
          ],
        },
      ],
    },
    {
      island: "Dry",
      steps: [
        { text: L.hester, choices: [{ says: "Go to the auction", next: 1 }] },
        {
          where: { island: SALE },
          text: L.bids,
          choices: [
            {
              says: "Bid for Lot 12",
              costs: { coin: T.cloud },
              give: ["Lot 12"],
              next: 2,
              after: L.rope,
            },
          ],
        },
        {
          text: L.rope,
          choices: [{ says: "Give Hester the cloud", take: ["Lot 12"], after: L.square }],
        },
      ],
    },
    {
      island: "Ow",
      steps: [
        {
          text: L.gristle,
          turns: [L.gristle, L.corks],
          choices: [
            { says: "Cork the spikes", costs: { goods: { provisions: T.corks } }, after: L.hug },
          ],
        },
      ],
    },
    {
      island: "Pile-Up",
      steps: [
        {
          text: L.roz,
          turns: [L.roz, L.race],
          choices: [{ says: "Declare a race", after: `${L.gears} ${L.won}` }],
        },
      ],
    },
    {
      island: BACK,
      steps: [
        {
          text: L.mother,
          choices: [{ says: "Take the mitten and ask around", after: `${L.knit} ${L.tie}` }],
        },
      ],
    },
  ],
  business(_g, island, problem) {
    if (island !== PAD) return problem;
    const questions = [ask("Ask about storms", L.storms), ask("Ask about the ship", L.ship)];
    return problem
      ? { ...problem, choices: [...problem.choices, ...questions] }
      : {
          text: L.sale,
          choices: [questions[0] as Answer, questions[1] as Answer],
          deferAfterClaim: true,
        };
  },
  canOffer: local.offer,
  conflict: {
    island: PORT,
    invitation: L.declare,
    text: L.declare,
    prepare: local.chase,
    choices: [
      { says: W.tell, as: "found" },
      { says: W.silent, as: "keep" },
    ],
  },
  button: { at: "conflict", says: W.button, result: "refused", after: L.swap, log: W.receipt },
  perks: { found: { name: W.lost, does: W.foundDoes }, keep: { name: W.keep, does: W.keepDoes } },
};
