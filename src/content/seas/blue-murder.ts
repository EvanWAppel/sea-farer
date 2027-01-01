import { painted } from "../../sim/seas/blue-effects";
import * as sim from "../../sim/seas/blue-murder";
import type { SeaClaims } from "../claiming";
import { spoken } from "../dialogue";
import { SEA_LEVELS } from "../levels";
import {
  asks,
  charge,
  ebba,
  labels as l,
  locals,
  nap,
  oswin,
  pictures,
  pilgrim,
  rules as r,
  SEA,
  words as w,
} from "./blue-murder-words";
import { W as resort } from "./mai-tai-words";

export const ink = {
  hide: "#dfb277",
  paint: "#123e89",
  thumb: "#173866",
  rock: "#fff1cd",
  crab: "#922f1b",
  spiral: "M0 0c9 -8 15 8 3 12C-14 17 -23 -8 -5 -17C18 -28 36 2 21 20",
  print:
    "M-12 10C-22 -29 19 -23 12 14M-9 13C-19 -23 16 -21 9 15M-6 15C-16 -18 11 -19 6 13M-2 12C-11 -13 7 -14 3 8",
  chalk: "M0 -16a5 5 0 1 0 .1 0M-7 23L-5 4 -8 -5 -16 4 -21 -8M-8 -5H8L17 3 21 -13M7 23L5 4 8 -5",
  shell: "M-5 1Q0 -6 5 1Q0 6 -5 1M-4 0L-7 -3M4 0L7 -3M-4 1L-7 3M4 1L7 3",
  cottage: "M-6 5V-1L0 -6 6 -1V5ZM-1 5V1H1V5",
  cloud: "M-9 0Q-11 -6 -6 -6Q-2 -13 4 -7Q10 -8 10 0Z",
  zoom: 0.28,
};
export const perks = {
  holiday: {
    name: "Day Off",
    does: "Rested crews mend faster. Your islands shut every seventh day.",
  },
  beaten: {
    name: "Seeing Blue",
    does: "Your crews board harder and fight on in a damaged ship. No retreat.",
  },
};
export const blueMurder: SeaClaims = {
  sea: SEA,
  chart: sim.chart,
  contacts: locals.map((c) => ({
    ...c,
    wary: `A step back.\n${c.greeting}`,
    warm: `A step closer.\n${c.greeting}`,
  })),
  colours: { plate: ink.paint, words: ink.rock },
  plate: { wash: ink.hide, ink: ink.paint, opacity: 0.66, motifs: [ink.spiral, ink.print] },
  speakers: [ebba],
  first: { speaker: l.army, face: locals[0], lines: charge },
  beforeClaim: "always",
  contact: sim.contact,
  welcome: sim.welcome,
  landing: sim.landing,
  onTalk: sim.onTalk,
  problems: [
    {
      island: "Leftover",
      steps: [
        {
          text: asks.Leftover,
          choices: [
            { says: "Show him how to sit on the bench", after: [w.bench, w.queue].join("\n") },
          ],
        },
      ],
    },
    {
      island: "Thrice",
      steps: [
        { text: asks.Thrice, choices: [{ says: "Compare the diaries" }], instead: sim.compare },
      ],
    },
    {
      island: "Froth",
      steps: [
        { text: asks.Froth, choices: [{ says: "Get Oswin to lie down", next: 1 }] },
        {
          text: w.oswin,
          speaker: oswin,
          choices: [
            {
              says: "Ask Cuthwin to sing",
              who: nap,
              after: [w.sleep, spoken("Edda", w.shh)].join("\n"),
            },
          ],
        },
      ],
    },
    {
      island: "Soak",
      steps: [
        {
          text: asks.Soak,
          choices: [
            {
              says: "Put up ENGAGED",
              who: pilgrim,
              after: w.pilgrim,
              give: [l.sign],
              log: w.sign,
            },
          ],
        },
      ],
    },
    {
      island: "Upstanding",
      steps: [{ text: asks.Upstanding, choices: [{ says: "Take the shears", after: w.shears }] }],
    },
    {
      island: "Wicker",
      steps: [
        { text: asks.Wicker, choices: [{ says: w.picnic, next: 1 }] },
        {
          text: w.lid,
          choices: [
            { says: "Cut a lid and have lunch", after: w.mustard, picture: pictures.picnic },
          ],
        },
      ],
    },
    {
      island: "Refrain",
      steps: [
        {
          text: asks.Refrain,
          choices: [{ says: "Teach him throat singing" }],
          instead: sim.lesson,
        },
      ],
    },
  ],
  conflict: {
    island: "Highwater",
    invitation: l.invitation,
    text: w.seven,
    prepare: sim.prepare,
    choices: [
      { says: l.fight, as: "beaten", after: w.fight, act: sim.fight },
      { says: l.explain, as: "holiday", act: sim.explainHoliday },
    ],
  },
  button: {
    at: "conflict",
    says: "YOU AND WHOSE ARMY?",
    unseen: true,
    after: [w.out, w.crabs].join("\n"),
    picture: pictures.crabs,
    log: w.crabs,
    result: "works",
  },
  wares: {
    Froth: [
      {
        level: SEA_LEVELS[r.distance],
        name: "Blue war paint",
        item: "blue-paint",
        coin: r.price,
        about: "Small enemies lose their nerve sooner. Never washes off.",
        fitted: painted,
        fit(g, { remember }) {
          remember(g, blueMurder).facts[`paint:${g.called}`] = true;
          return [{ type: "claim-log", text: l.blue }];
        },
      },
    ],
  },
  perks,
  activities: sim.activities,
  onAnchor: sim.onAnchor,
  onTick: sim.onTick,
  onSail: sim.onSail,
  safePassage: (g, who) => who === resort.admiral && g.seas[SEA]?.facts.guest === g.losses,
  message: sim.message,
  replyToMessage: sim.replyToMessage,
  onBattle: sim.onBattle,
  effects: sim.effects,
  valid: sim.valid,
};
