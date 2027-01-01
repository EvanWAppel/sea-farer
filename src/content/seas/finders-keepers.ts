import * as local from "../../sim/seas/finders-keepers";
import {
  activities,
  away,
  fit as fitGyro,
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
  outcomes,
  PAD,
  PORT,
  people,
  portraits,
  quay,
  SALE,
  SEA,
  shores,
  terms as T,
  W,
} from "./finders-words";
import { links } from "./sea-links";

export { shores };

const contacts: Contact[] = shores.map(([island, , name, scene]) => ({
  island,
  name: island === BLINK ? W.unknown : name,
  scene,
  ...portraits[island],
  greeting: island === BLINK ? L.left : people[name].greeting,
}));
const ask = (says: string, after: string): Answer => ({ says, after, act: () => [] });
export const findersKeepers: SeaClaims = {
  sea: SEA,
  home: ARCADIA,
  former: "The Long Pause",
  chartOrder: 173,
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
  away,
  onCargoLoss: onLoss,
  onLoss(g) {
    if (g.seas[SEA]) onLoss(g);
  },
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
        fit: (g, t) => fitGyro(g, t, findersKeepers),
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
        fit: (g, t) => fitGyro(g, t, findersKeepers),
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
      steps: [
        {
          text: W.sign,
          choices: [{ says: W.askLeft }],
          instead: (g, id, t) => local.blink(g, id, t, findersKeepers),
        },
      ],
    },
    {
      island: PAD,
      steps: [
        { text: L.maud, choices: [{ says: "Offer her the deck, while you're moving", next: 1 }] },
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
            { says: "Going, going, fucked off!", after: [L.shout, L.hammer, L.mind].join("\n") },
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
          choices: [{ says: "Declare a race", after: [L.gears, L.won].join("\n") }],
        },
      ],
    },
    {
      island: BACK,
      steps: [
        {
          text: L.mother,
          choices: [{ says: "Take the mitten and ask around", after: [L.knit, L.tie].join("\n") }],
        },
      ],
    },
  ],
  business(g, island, problem) {
    if (
      island === PORT &&
      g.seas[SEA]?.facts.end === "found" &&
      g.claims.things.includes(links.note)
    )
      return { text: links.note, choices: [{ says: links.deliver, act: local.deliverNote }] };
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
    occupied: (g) => g.seas[SEA]?.facts.phase === "label",
    choices: [
      { says: W.tell, as: "found", picture: outcomes.bun },
      { says: W.silent, as: "keep", picture: outcomes.books },
    ],
  },
  button: { at: "conflict", says: W.button, result: "refused", after: L.swap, log: W.receipt },
  perks: { found: { name: W.lost, does: W.foundDoes }, keep: { name: W.keep, does: W.keepDoes } },
};
