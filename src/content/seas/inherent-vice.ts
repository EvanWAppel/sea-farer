import { business, chart, finish, valid, welcome } from "../../sim/seas/inherent-vice";
import {
  accounts,
  alongside,
  enquiries,
  insight,
  markup,
  talked,
} from "../../sim/seas/inherent-vice-perks";
import { fit, fitted, water } from "../../sim/seas/inherent-vice-water";
import type { SeaClaims } from "../claiming";
import {
  ALIBI,
  confessions,
  MOTIVE,
  places as p,
  people,
  rules,
  SEA,
  words as w,
} from "./inherent-vice-words";

const { Lucky, Magnus } = people;
export const verdicts = [
  { says: "Tell him", as: "closed", after: w.tell, unseen: true },
  { says: "Keep her secret", as: "open", after: w.keep, unseen: true },
] as const;

export const inherentVice: SeaClaims = {
  sea: SEA,
  former: "Gulf of Second Opinions",
  chart,
  colours: { plate: "#f5cf63", words: "#36210e" },
  plate: {
    wash: "#ffb337",
    ink: "#84491c",
    opacity: 0.36,
    motifs: [
      "M-30 32Q-19 8 7 -11 Q-7 -25 -24 -7 Q-12 -12 7 -11 Q-6 -31 12 -34 Q5 -25 7 -11 Q21 -29 34 -14 Q22 -18 7 -11 Q32 -13 27 5 Q18 -8 7 -11 Q22 3 7 15 Q13 6 7 -11 Q-6 9 -17 8 Q-12 1 7 -11 Q-14 7 -26 33Z",
    ],
  },
  contacts: [
    { ...Lucky, island: ALIBI, scene: p.town },
    { ...Magnus, island: MOTIVE, scene: p.street },
  ],
  firstAtAnchor: true,
  beforeClaim: "always",
  first: {
    speaker: p.passer,
    lines: [w.cross],
    answers: [
      { label: p.no, reply: [w.name] },
      { label: p.yes, reply: [] },
    ],
  },
  valid,
  welcome,
  business,
  onSail: water,
  wares: {
    [MOTIVE]: [
      {
        item: "false-front",
        level: rules.level,
        name: p.front,
        about: p.about,
        coin: rules.price,
        fitted,
        fit,
      },
    ],
  },
  problems: [
    {
      island: MOTIVE,
      steps: [
        {
          scene: p.street,
          speaker: Magnus,
          text: p.shoot,
          turns: [Magnus.greeting, p.shoot],
          choices: [{ says: "Watch the street", next: 1, after: w.extras, unseen: true }],
        },
        { text: p.shopping, choices: [{ says: "The last door on the left", next: 2 }] },
        {
          text: w.walt,
          turns: [`${p.door} ${w.walt}`],
          speaker: confessions[4],
          choices: [
            {
              says: "Build a room",
              costs: { goods: { timber: rules.timber } },
              after: w.room,
              log: p.shot,
            },
          ],
        },
      ],
    },
  ],
  conflict: {
    island: ALIBI,
    where: { island: ALIBI },
    invitation: p.invitation,
    text: w.landing,
    choices: verdicts,
  },
  button: { at: "conflict", says: "I DID IT", result: "works", after: w.arrest },
  onAnswer: finish,
  activities: enquiries,
  onAnchor: insight,
  markup,
  onTick: accounts,
  aboard: alongside,
  onTalk: talked,
  perks: {
    closed: {
      name: "Case Closed",
      does: "Once in each sea, ask for a buyer, a part or a contact's business. Nine coins, billed later.",
    },
    open: {
      name: "Open Question",
      does: "Dot joins the crew for three coins a day. Better terms with contacts. Lucky comes looking.",
    },
  },
};
